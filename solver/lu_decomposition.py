"""Doolittle LU Decomposition with Partial Pivoting and Step-by-Step Trace."""

from __future__ import annotations

from dataclasses import dataclass, asdict
from typing import Any
import numpy as np


class LUValidationError(ValueError):
    """Raised when input matrix A or vector B fails validation."""


class SingularMatrixError(ValueError):
    """Raised when matrix A is singular or numerically singular."""


def _fmt_num(val: float, decimals: int = 4) -> str:
    """Format a floating point number cleanly for display and LaTeX."""
    if abs(val) < 1e-12:
        val = 0.0
    if abs(val - round(val)) < 1e-9 and abs(val) < 1e9:
        return str(int(round(val)))
    if abs(val) >= 1e5 or (0 < abs(val) < 1e-4):
        return f"{val:.{decimals}e}"
    formatted = f"{val:.{decimals}f}".rstrip("0").rstrip(".")
    return "0" if formatted in {"-0", ""} else formatted


def matrix_to_latex(mat: np.ndarray, decimals: int = 4) -> str:
    """Convert a 2D NumPy array to a LaTeX bmatrix string."""
    rows = []
    for row in mat:
        rows.append(" & ".join(_fmt_num(float(v), decimals) for v in row))
    return r"\begin{bmatrix} " + r" \\ ".join(rows) + r" \end{bmatrix}"


def vector_to_latex(vec: np.ndarray, decimals: int = 4) -> str:
    """Convert a 1D NumPy array to a LaTeX column bmatrix string."""
    entries = r" \\ ".join(_fmt_num(float(v), decimals) for v in vec)
    return r"\begin{bmatrix} " + entries + r" \end{bmatrix}"


@dataclass
class DecompositionStep:
    step_number: int
    stage: str
    title: str
    description: str
    latex: str
    matrix_l: list[list[float]] | None = None
    matrix_u: list[list[float]] | None = None
    matrix_p: list[list[float]] | None = None


@dataclass
class SubstitutionStep:
    index: int
    variable: str
    formula_latex: str
    substitution_latex: str
    value: float


def validate_linear_system(
    a_raw: list[list[float]] | np.ndarray,
    b_raw: list[float] | np.ndarray,
    min_size: int = 2,
    max_size: int = 8,
) -> tuple[np.ndarray, np.ndarray]:
    """Validate and convert matrix A and vector B into float64 NumPy arrays."""
    if not isinstance(a_raw, (list, tuple, np.ndarray)) or len(a_raw) == 0:
        raise LUValidationError("Coefficient matrix A must be a non-empty 2D array.")

    n = len(a_raw)
    if n < min_size or n > max_size:
        raise LUValidationError(
            f"Matrix dimension must be between {min_size}x{min_size} and {max_size}x{max_size}. Received {n}."
        )

    for row_idx, row in enumerate(a_raw):
        if not isinstance(row, (list, tuple, np.ndarray)) or len(row) != n:
            raise LUValidationError(
                f"Matrix A must be square ({n}x{n}). Row {row_idx + 1} has invalid length."
            )

    if not isinstance(b_raw, (list, tuple, np.ndarray)) or len(b_raw) != n:
        raise LUValidationError(
            f"Constant vector B must have exactly {n} entries to match matrix A."
        )

    try:
        A = np.array(a_raw, dtype=np.float64)
        B = np.array(b_raw, dtype=np.float64)
    except (TypeError, ValueError) as exc:
        raise LUValidationError("All entries in matrix A and vector B must be valid real numbers.") from exc

    if not np.all(np.isfinite(A)):
        raise LUValidationError("Matrix A contains NaN or infinite values.")
    if not np.all(np.isfinite(B)):
        raise LUValidationError("Vector B contains NaN or infinite values.")

    return A, B


def solve_lu_doolittle(
    a_raw: list[list[float]] | np.ndarray,
    b_raw: list[float] | np.ndarray,
    pivot_tol: float = 1e-12,
) -> dict[str, Any]:
    """
    Solve AX = B using Doolittle LU Decomposition with Partial Pivoting (PA = LU).

    Returns matrices A, L, U, P, permuted RHS PB, intermediate Y, final X,
    determinant, condition number, and step-by-step mathematical traces.
    """
    A, B = validate_linear_system(a_raw, b_raw)
    n = A.shape[0]

    U_work = A.copy()
    L = np.eye(n, dtype=np.float64)
    P = np.eye(n, dtype=np.float64)
    swap_count = 0
    pivoting_used = False

    decomposition_steps: list[DecompositionStep] = []
    step_counter = 1

    decomposition_steps.append(
        DecompositionStep(
            step_number=step_counter,
            stage="initialization",
            title="Initialize Matrices",
            description=(
                f"Start Doolittle LU decomposition on the {n}x{n} matrix A with "
                "L = I (unit lower triangular), U = A (working matrix), and P = I."
            ),
            latex=(
                rf"A = {matrix_to_latex(A)}, \quad "
                rf"L^{(0)} = {matrix_to_latex(L)}, \quad "
                rf"P^{(0)} = {matrix_to_latex(P)}"
            ),
            matrix_l=L.tolist(),
            matrix_u=U_work.tolist(),
            matrix_p=P.tolist(),
        )
    )
    step_counter += 1

    for k in range(n):
        # Select pivot row in column k from rows k..n-1
        col_slice = np.abs(U_work[k:, k])
        rel_pivot = int(np.argmax(col_slice))
        pivot_row = k + rel_pivot
        pivot_val = abs(U_work[pivot_row, k])

        if pivot_val <= pivot_tol:
            raise SingularMatrixError(
                f"Matrix A is singular or numerically rank-deficient at column {k + 1} "
                f"(maximum available pivot magnitude = {pivot_val:.3e}). "
                "A unique solution does not exist."
            )

        if pivot_row != k:
            pivoting_used = True
            swap_count += 1
            U_work[[k, pivot_row], :] = U_work[[pivot_row, k], :]
            P[[k, pivot_row], :] = P[[pivot_row, k], :]
            if k > 0:
                L[[k, pivot_row], :k] = L[[pivot_row, k], :k]

            decomposition_steps.append(
                DecompositionStep(
                    step_number=step_counter,
                    stage="pivoting",
                    title=f"Partial Pivoting at Column {k + 1}",
                    description=(
                        f"Swap Row {k + 1} and Row {pivot_row + 1} so the largest-magnitude "
                        f"pivot ({_fmt_num(U_work[k, k])}) is placed at U[{k + 1},{k + 1}]."
                    ),
                    latex=(
                        rf"R_{{{k + 1}}} \leftrightarrow R_{{{pivot_row + 1}}} \implies "
                        rf"P = {matrix_to_latex(P)}, \quad "
                        rf"U_{{\text{{work}}}} = {matrix_to_latex(U_work)}"
                    ),
                    matrix_l=L.tolist(),
                    matrix_u=U_work.tolist(),
                    matrix_p=P.tolist(),
                )
            )
            step_counter += 1

        if k == n - 1:
            break

        multipliers_latex: list[str] = []
        row_ops_latex: list[str] = []
        pivot_diag = U_work[k, k]

        for i in range(k + 1, n):
            factor = U_work[i, k] / pivot_diag
            L[i, k] = factor
            multipliers_latex.append(
                rf"l_{{{i + 1},{k + 1}}} = \frac{{{_fmt_num(U_work[i, k])}}}{{{_fmt_num(pivot_diag)}}} = {_fmt_num(factor)}"
            )
            if abs(factor) > 0:
                row_ops_latex.append(
                    rf"R_{{{i + 1}}} \leftarrow R_{{{i + 1}}} - ({_fmt_num(factor)})R_{{{k + 1}}}"
                )
            U_work[i, k:] = U_work[i, k:] - factor * U_work[k, k:]
            U_work[i, k] = 0.0

        combined_latex = (
            r", \; ".join(multipliers_latex)
            + (r" \\ " + r", \; ".join(row_ops_latex) if row_ops_latex else "")
            + rf" \\ L = {matrix_to_latex(L)}, \quad U = {matrix_to_latex(U_work)}"
        )

        decomposition_steps.append(
            DecompositionStep(
                step_number=step_counter,
                stage="elimination",
                title=f"Elimination Stage k = {k + 1}",
                description=(
                    f"Compute Doolittle multipliers for column {k + 1} using pivot "
                    f"u_{{{k + 1},{k + 1}}} = {_fmt_num(pivot_diag)} and eliminate sub-diagonal entries."
                ),
                latex=combined_latex,
                matrix_l=L.tolist(),
                matrix_u=U_work.tolist(),
                matrix_p=P.tolist(),
            )
        )
        step_counter += 1

    U = U_work
    PB = P @ B

    # Forward substitution: L Y = P B
    Y = np.zeros(n, dtype=np.float64)
    forward_steps: list[SubstitutionStep] = []

    for i in range(n):
        known_sum = float(np.dot(L[i, :i], Y[:i])) if i > 0 else 0.0
        Y[i] = PB[i] - known_sum

        if i == 0:
            formula = rf"y_1 = (PB)_1"
            sub_expr = rf"y_1 = {_fmt_num(PB[0])} = {_fmt_num(Y[0])}"
        else:
            sum_terms = " + ".join(
                rf"({_fmt_num(L[i, j])})y_{{{j + 1}}}" for j in range(i)
            )
            num_terms = " + ".join(
                rf"({_fmt_num(L[i, j])})({_fmt_num(Y[j])})" for j in range(i)
            )
            formula = rf"y_{{{i + 1}}} = (PB)_{{{i + 1}}} - \left({sum_terms}\right)"
            sub_expr = (
                rf"y_{{{i + 1}}} = {_fmt_num(PB[i])} - \left({num_terms}\right) = {_fmt_num(Y[i])}"
            )

        forward_steps.append(
            SubstitutionStep(
                index=i + 1,
                variable=f"y_{i + 1}",
                formula_latex=formula,
                substitution_latex=sub_expr,
                value=float(Y[i]),
            )
        )

    # Backward substitution: U X = Y
    X = np.zeros(n, dtype=np.float64)
    backward_steps: list[SubstitutionStep] = []

    for i in range(n - 1, -1, -1):
        known_sum = float(np.dot(U[i, i + 1 :], X[i + 1 :])) if i < n - 1 else 0.0
        X[i] = (Y[i] - known_sum) / U[i, i]

        if i == n - 1:
            formula = rf"x_{{{i + 1}}} = \frac{{y_{{{i + 1}}}}}{{u_{{{i + 1},{i + 1}}}}}"
            sub_expr = (
                rf"x_{{{i + 1}}} = \frac{{{_fmt_num(Y[i])}}}{{{_fmt_num(U[i, i])}}} = {_fmt_num(X[i])}"
            )
        else:
            sum_terms = " + ".join(
                rf"({_fmt_num(U[i, j])})x_{{{j + 1}}}" for j in range(i + 1, n)
            )
            num_terms = " + ".join(
                rf"({_fmt_num(U[i, j])})({_fmt_num(X[j])})" for j in range(i + 1, n)
            )
            formula = (
                rf"x_{{{i + 1}}} = \frac{{y_{{{i + 1}}} - \left({sum_terms}\right)}}{{u_{{{i + 1},{i + 1}}}}}"
            )
            sub_expr = (
                rf"x_{{{i + 1}}} = \frac{{{_fmt_num(Y[i])} - \left({num_terms}\right)}}{{{_fmt_num(U[i, i])}}} = {_fmt_num(X[i])}"
            )

        backward_steps.append(
            SubstitutionStep(
                index=i + 1,
                variable=f"x_{i + 1}",
                formula_latex=formula,
                substitution_latex=sub_expr,
                value=float(X[i]),
            )
        )

    determinant = float(((-1) ** swap_count) * np.prod(np.diag(U)))
    condition_number = float(np.linalg.cond(A))

    return {
        "dimension": n,
        "A": A.tolist(),
        "B": B.tolist(),
        "L": L.tolist(),
        "U": U.tolist(),
        "P": P.tolist(),
        "PB": PB.tolist(),
        "Y": Y.tolist(),
        "X": X.tolist(),
        "pivoting_used": pivoting_used,
        "swap_count": swap_count,
        "determinant": determinant,
        "condition_number": condition_number,
        "latex": {
            "A": matrix_to_latex(A),
            "B": vector_to_latex(B),
            "L": matrix_to_latex(L),
            "U": matrix_to_latex(U),
            "P": matrix_to_latex(P),
            "PB": vector_to_latex(PB),
            "Y": vector_to_latex(Y),
            "X": vector_to_latex(X),
            "factorization_identity": (
                rf"PA = LU \implies {matrix_to_latex(P)}{matrix_to_latex(A)} = "
                rf"{matrix_to_latex(L)}{matrix_to_latex(U)}"
                if pivoting_used
                else rf"A = LU \implies {matrix_to_latex(A)} = "
                rf"{matrix_to_latex(L)}{matrix_to_latex(U)}"
            ),
            "forward_equation": rf"LY = PB \implies {matrix_to_latex(L)} Y = {vector_to_latex(PB)}",
            "backward_equation": rf"UX = Y \implies {matrix_to_latex(U)} X = {vector_to_latex(Y)}",
        },
        "decomposition_steps": [asdict(step) for step in decomposition_steps],
        "forward_steps": [asdict(step) for step in forward_steps],
        "backward_steps": [asdict(step) for step in backward_steps],
    }
