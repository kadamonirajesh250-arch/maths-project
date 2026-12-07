"""Numerical error, residual, conditioning, and accuracy analysis for LU solutions."""

from __future__ import annotations

from typing import Any
import numpy as np

from .lu_decomposition import LUValidationError


def _classify_conditioning(cond: float) -> str:
    """Return an academic conditioning classification based on 2-norm condition number."""
    if cond < 1e2:
        return "Well-Conditioned"
    if cond < 1e5:
        return "Moderately Conditioned"
    if cond < 1e9:
        return "Ill-Conditioned"
    return "Severely Ill-Conditioned"


def _compute_error_metrics(
    computed: np.ndarray,
    reference: np.ndarray,
) -> dict[str, Any]:
    """Compute component-wise and norm-wise absolute/relative errors against a reference vector."""
    diff = computed - reference
    abs_errors = np.abs(diff)
    ref_abs = np.abs(reference)

    rel_errors = np.where(
        ref_abs > 1e-15,
        abs_errors / ref_abs,
        np.where(abs_errors <= 1e-15, 0.0, abs_errors),
    )

    abs_l2 = float(np.linalg.norm(diff, ord=2))
    abs_linf = float(np.linalg.norm(diff, ord=np.inf))
    ref_l2 = float(np.linalg.norm(reference, ord=2))
    ref_linf = float(np.linalg.norm(reference, ord=np.inf))

    rel_l2 = abs_l2 / ref_l2 if ref_l2 > 1e-15 else abs_l2
    rel_linf = abs_linf / ref_linf if ref_linf > 1e-15 else abs_linf

    bounded_rel = max(rel_l2, 1e-16)
    sig_digits = float(min(16.0, max(0.0, -np.log10(bounded_rel))))

    return {
        "reference": reference.tolist(),
        "component_absolute_error": abs_errors.tolist(),
        "component_relative_error": rel_errors.tolist(),
        "absolute_error_l2": abs_l2,
        "absolute_error_linf": abs_linf,
        "relative_error_l2": float(rel_l2),
        "relative_error_linf": float(rel_linf),
        "estimated_significant_digits": round(sig_digits, 2),
    }


def analyze_numerical_accuracy(
    lu_result: dict[str, Any],
    expected_solution: list[float] | np.ndarray | None = None,
) -> dict[str, Any]:
    """
    Evaluate numerical accuracy of an LU solution:
    - Residual error r = A X - B
    - Factorization error E = P A - L U
    - Comparison with independent solver (numpy.linalg.solve)
    - Comparison with user-provided expected solution (if supplied)
    """
    A = np.array(lu_result["A"], dtype=np.float64)
    B = np.array(lu_result["B"], dtype=np.float64)
    L = np.array(lu_result["L"], dtype=np.float64)
    U = np.array(lu_result["U"], dtype=np.float64)
    P = np.array(lu_result["P"], dtype=np.float64)
    X = np.array(lu_result["X"], dtype=np.float64)
    n = A.shape[0]

    # Residual error: r = A*X - B
    residual_vec = A @ X - B
    residual_abs = np.abs(residual_vec)
    residual_l2 = float(np.linalg.norm(residual_vec, ord=2))
    residual_linf = float(np.linalg.norm(residual_vec, ord=np.inf))
    b_l2 = float(np.linalg.norm(B, ord=2))
    relative_residual = residual_l2 / b_l2 if b_l2 > 1e-15 else residual_l2

    # Factorization error: PA - LU
    factor_diff = (P @ A) - (L @ U)
    factor_fro = float(np.linalg.norm(factor_diff, ord="fro"))
    factor_linf = float(np.linalg.norm(factor_diff, ord=np.inf))

    # Independent NumPy reference solver
    numpy_ref = np.linalg.solve(A, B)
    numpy_comparison = _compute_error_metrics(X, numpy_ref)

    # Optional user-provided expected solution
    expected_comparison: dict[str, Any] | None = None
    if expected_solution is not None:
        if len(expected_solution) != n:
            raise LUValidationError(
                f"Expected solution vector must have {n} entries to match matrix A."
            )
        try:
            exp_arr = np.array(expected_solution, dtype=np.float64)
        except (TypeError, ValueError) as exc:
            raise LUValidationError("Expected solution entries must be valid numbers.") from exc
        if not np.all(np.isfinite(exp_arr)):
            raise LUValidationError("Expected solution contains NaN or infinite values.")
        expected_comparison = _compute_error_metrics(X, exp_arr)

    cond = float(lu_result["condition_number"])
    active_comparison = expected_comparison if expected_comparison is not None else numpy_comparison

    return {
        "residual_vector": residual_vec.tolist(),
        "component_residual_abs": residual_abs.tolist(),
        "residual_l2": residual_l2,
        "residual_linf": residual_linf,
        "relative_residual": float(relative_residual),
        "factorization_error_fro": factor_fro,
        "factorization_error_linf": factor_linf,
        "condition_number": cond,
        "conditioning_label": _classify_conditioning(cond),
        "determinant": float(lu_result["determinant"]),
        "numpy_reference": numpy_comparison,
        "expected_comparison": expected_comparison,
        "primary_comparison_source": (
            "User Expected Solution" if expected_comparison is not None else "Independent Solver (NumPy)"
        ),
        "absolute_error_l2": active_comparison["absolute_error_l2"],
        "relative_error_l2": active_comparison["relative_error_l2"],
        "estimated_significant_digits": active_comparison["estimated_significant_digits"],
    }
