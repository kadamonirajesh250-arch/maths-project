"""Comprehensive unit, numerical accuracy, and API tests for the LU Decomposition solver."""

from __future__ import annotations

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app import app
from solver.examples import get_examples
from solver.lu_decomposition import (
    LUValidationError,
    SingularMatrixError,
    solve_lu_doolittle,
)
from solver.numerical_analysis import analyze_numerical_accuracy
from solver.visualizer import generate_visualizations


client = TestClient(app)


def _assert_lu_invariants(result: dict) -> None:
    """Verify unit lower triangular L, upper triangular U, permutation P, and PA = LU."""
    A = np.array(result["A"], dtype=np.float64)
    B = np.array(result["B"], dtype=np.float64)
    L = np.array(result["L"], dtype=np.float64)
    U = np.array(result["U"], dtype=np.float64)
    P = np.array(result["P"], dtype=np.float64)
    Y = np.array(result["Y"], dtype=np.float64)
    X = np.array(result["X"], dtype=np.float64)
    n = A.shape[0]

    # L must be unit lower triangular
    assert np.allclose(np.diag(L), np.ones(n), atol=1e-12)
    assert np.allclose(np.triu(L, k=1), np.zeros((n, n)), atol=1e-12)

    # U must be upper triangular
    assert np.allclose(np.tril(U, k=-1), np.zeros((n, n)), atol=1e-12)

    # P must be a valid permutation matrix (orthogonal with 0/1 entries)
    assert np.allclose(P @ P.T, np.eye(n), atol=1e-12)
    assert np.allclose(P.sum(axis=0), np.ones(n), atol=1e-12)
    assert np.allclose(P.sum(axis=1), np.ones(n), atol=1e-12)

    # PA = LU
    assert np.allclose(P @ A, L @ U, atol=1e-10)

    # LY = PB and UX = Y
    assert np.allclose(L @ Y, P @ B, atol=1e-10)
    assert np.allclose(U @ X, Y, atol=1e-10)

    # Solution matches numpy.linalg.solve
    ref = np.linalg.solve(A, B)
    assert np.allclose(X, ref, rtol=1e-8, atol=1e-8)

    # Determinant matches numpy.linalg.det
    assert np.isclose(result["determinant"], np.linalg.det(A), rtol=1e-8, atol=1e-8)


@pytest.mark.parametrize("example", get_examples(), ids=lambda e: e["id"])
def test_predefined_examples_match_numpy_and_expected(example: dict) -> None:
    """Every predefined example must satisfy PA=LU and match both expected_solution and NumPy."""
    result = solve_lu_doolittle(example["A"], example["B"])
    _assert_lu_invariants(result)

    assert result["pivoting_used"] is example["pivoting_expected"]
    X = np.array(result["X"], dtype=np.float64)
    expected = np.array(example["expected_solution"], dtype=np.float64)
    assert np.allclose(X, expected, rtol=1e-8, atol=1e-8)

    analysis = analyze_numerical_accuracy(result, expected_solution=example["expected_solution"])
    assert analysis["factorization_error_fro"] < 1e-10
    assert analysis["residual_l2"] < 1e-8
    assert analysis["expected_comparison"] is not None


@pytest.mark.parametrize("size", [2, 3, 4, 5])
def test_random_well_conditioned_systems(size: int) -> None:
    """Test Doolittle LU across random diagonally dominant systems for sizes 2x2..5x5."""
    rng = np.random.default_rng(42 + size)
    for _ in range(5):
        A = rng.uniform(-5.0, 5.0, size=(size, size))
        # Ensure diagonal dominance and non-singularity
        for i in range(size):
            A[i, i] = np.sum(np.abs(A[i, :])) + 2.0
        B = rng.uniform(-10.0, 10.0, size=size)

        result = solve_lu_doolittle(A, B)
        _assert_lu_invariants(result)


def test_partial_pivoting_zero_diagonal_entries() -> None:
    """Verify matrices with zero diagonal entries solve accurately via row swapping."""
    A = [
        [0.0, 0.0, 2.0],
        [0.0, 5.0, 1.0],
        [3.0, 1.0, -2.0],
    ]
    x_true = np.array([2.0, -1.0, 4.0])
    B = (np.array(A) @ x_true).tolist()

    result = solve_lu_doolittle(A, B)
    _assert_lu_invariants(result)
    assert result["pivoting_used"] is True
    assert result["swap_count"] >= 1
    assert np.allclose(result["X"], x_true, atol=1e-12)


def test_singular_matrix_raises_error() -> None:
    """Singular matrices must raise SingularMatrixError."""
    A_singular = [
        [1.0, 2.0, 3.0],
        [2.0, 4.0, 6.0],
        [1.0, -1.0, 0.0],
    ]
    B = [6.0, 12.0, 0.0]
    with pytest.raises(SingularMatrixError):
        solve_lu_doolittle(A_singular, B)


def test_invalid_inputs_raise_validation_error() -> None:
    """Non-square matrices, mismatched B, NaN, and bad dimensions must raise LUValidationError."""
    with pytest.raises(LUValidationError):
        solve_lu_doolittle([[1.0]], [1.0])

    with pytest.raises(LUValidationError):
        solve_lu_doolittle([[1.0, 2.0], [3.0]], [1.0, 2.0])

    with pytest.raises(LUValidationError):
        solve_lu_doolittle([[1.0, 2.0], [3.0, 4.0]], [1.0])

    with pytest.raises(LUValidationError):
        solve_lu_doolittle([[1.0, float("nan")], [0.0, 2.0]], [1.0, 2.0])


def test_visualizations_generate_base64_pngs() -> None:
    """Matplotlib visualizer should generate valid base64 PNG data URIs."""
    A = [[4.0, 1.0], [2.0, 3.0]]
    B = [9.0, 7.0]
    result = solve_lu_doolittle(A, B)
    analysis = analyze_numerical_accuracy(result, expected_solution=[2.0, 1.0])
    plots = generate_visualizations(result, analysis)

    for key in ("matrices_heatmap", "elements_comparison", "error_analysis", "matrices_3d"):
        assert key in plots
        assert plots[key].startswith("data:image/png;base64,")
        assert len(plots[key]) > 1000


def test_fastapi_endpoints() -> None:
    """Verify root page, static 3D assets, health, examples, and /api/solve endpoints."""
    home_res = client.get("/")
    assert home_res.status_code == 200
    assert "LU Decomposition Lab" in home_res.text
    for sec in ("section-home", "section-calculator", "section-steps", "section-visualization", "section-examples"):
        assert sec in home_res.text
    assert "section-about" not in home_res.text

    fav_res = client.get("/favicon.ico")
    assert fav_res.status_code == 200

    lu3d_res = client.get("/static/js/lu3d.js")
    assert lu3d_res.status_code == 200
    assert "LU3DMatrixStage" in lu3d_res.text

    health_res = client.get("/api/health")
    assert health_res.status_code == 200
    assert health_res.json()["status"] == "ok"

    ex_res = client.get("/api/examples")
    assert ex_res.status_code == 200
    examples = ex_res.json()["examples"]
    assert len(examples) >= 5

    solve_res = client.post(
        "/api/solve",
        json={
            "A": [[0, 2, 3], [4, 6, 7], [2, -3, 6]],
            "B": [13, 37, 14],
            "expected_solution": [1, 2, 3],
            "include_plots": True,
        },
    )
    assert solve_res.status_code == 200
    payload = solve_res.json()
    assert payload["status"] == "success"
    assert payload["solution"]["pivoting_used"] is True
    assert np.allclose(payload["solution"]["X"], [1.0, 2.0, 3.0], atol=1e-10)
    assert payload["visualizations"]["matrices_heatmap"].startswith("data:image/png;base64,")
    assert payload["visualizations"]["matrices_3d"].startswith("data:image/png;base64,")

    singular_res = client.post(
        "/api/solve",
        json={"A": [[1, 2], [2, 4]], "B": [3, 6], "include_plots": False},
    )
    assert singular_res.status_code == 422
