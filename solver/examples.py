"""Predefined academic example problems across 2x2 to 5x5 systems."""

from __future__ import annotations

from typing import Any


EXAMPLES: list[dict[str, Any]] = [
    {
        "id": "ex-2x2-basic",
        "title": "2x2 Diagonally Dominant System",
        "size": 2,
        "difficulty": "Beginner",
        "category": "Introductory Algebra",
        "pivoting_expected": False,
        "description": (
            "A well-conditioned 2x2 linear system ideal for tracing Doolittle LU "
            "decomposition, forward substitution, and backward substitution by hand."
        ),
        "A": [
            [4.0, 1.0],
            [2.0, 3.0],
        ],
        "B": [9.0, 7.0],
        "expected_solution": [2.0, 1.0],
    },
    {
        "id": "ex-3x3-standard",
        "title": "3x3 Textbook Benchmark System",
        "size": 3,
        "difficulty": "Intermediate",
        "category": "Numerical Methods Benchmark",
        "pivoting_expected": False,
        "description": (
            "A classic diagonally dominant 3x3 system from numerical analysis "
            "literature testing decimal multipliers without row swaps."
        ),
        "A": [
            [3.0, -0.1, -0.2],
            [0.1, 7.0, -0.3],
            [0.3, -0.2, 10.0],
        ],
        "B": [7.85, -19.3, 71.4],
        "expected_solution": [3.0, -2.5, 7.0],
    },
    {
        "id": "ex-3x3-zero-pivot",
        "title": "3x3 Zero-Pivot Partial Pivoting Case",
        "size": 3,
        "difficulty": "Intermediate",
        "category": "Partial Pivoting (PA = LU)",
        "pivoting_expected": True,
        "description": (
            "Contains a zero at A[1,1], causing naive Doolittle LU without pivoting "
            "to divide by zero. Demonstrates permutation matrix P and PA = LU."
        ),
        "A": [
            [0.0, 2.0, 3.0],
            [4.0, 6.0, 7.0],
            [2.0, -3.0, 6.0],
        ],
        "B": [13.0, 37.0, 14.0],
        "expected_solution": [1.0, 2.0, 3.0],
    },
    {
        "id": "ex-4x4-circuit",
        "title": "4x4 Electrical Circuit Nodal Analysis",
        "size": 4,
        "difficulty": "Intermediate",
        "category": "Electrical Engineering",
        "pivoting_expected": False,
        "description": (
            "Kirchhoff's Current Law (KCL) conductance matrix for a 4-node DC resistive "
            "network solving for node voltages V1, V2, V3, and V4."
        ),
        "A": [
            [5.0, -2.0, -1.0, 0.0],
            [-2.0, 6.0, -2.0, -1.0],
            [-1.0, -2.0, 6.0, -2.0],
            [0.0, -1.0, -2.0, 5.0],
        ],
        "B": [34.0, 6.0, -2.0, -4.0],
        "expected_solution": [10.0, 6.0, 4.0, 2.0],
    },
    {
        "id": "ex-4x4-truss",
        "title": "4x4 Structural Equilibrium with Pivoting",
        "size": 4,
        "difficulty": "Advanced",
        "category": "Structural Engineering",
        "pivoting_expected": True,
        "description": (
            "Static force equilibrium equations for a 4-member truss structure where "
            "partial pivoting stabilizes elimination across rows."
        ),
        "A": [
            [1.0, 2.0, -1.0, 3.0],
            [4.0, 1.0, 2.0, -1.0],
            [-2.0, 5.0, 1.0, 2.0],
            [3.0, -2.0, 6.0, 1.0],
        ],
        "B": [9.0, 9.0, 2.0, 30.0],
        "expected_solution": [2.0, -1.0, 3.0, 4.0],
    },
    {
        "id": "ex-5x5-hilbert",
        "title": "5x5 Scaled Hilbert Ill-Conditioned System",
        "size": 5,
        "difficulty": "Challenging",
        "category": "Conditioning & Stability",
        "pivoting_expected": True,
        "description": (
            "Integer-scaled 5x5 Hilbert matrix (2520 * H_5) with high condition number "
            "(~4.77e5), illustrating floating-point sensitivity and residual error analysis."
        ),
        "A": [
            [2520.0, 1260.0, 840.0, 630.0, 504.0],
            [1260.0, 840.0, 630.0, 504.0, 420.0],
            [840.0, 630.0, 504.0, 420.0, 360.0],
            [630.0, 504.0, 420.0, 360.0, 315.0],
            [504.0, 420.0, 360.0, 315.0, 280.0],
        ],
        "B": [5754.0, 3654.0, 2754.0, 2229.0, 1879.0],
        "expected_solution": [1.0, 1.0, 1.0, 1.0, 1.0],
    },
]


def get_examples() -> list[dict[str, Any]]:
    """Return all predefined academic linear system examples."""
    return EXAMPLES


def get_example_by_id(example_id: str) -> dict[str, Any] | None:
    """Lookup a single example by its identifier."""
    for item in EXAMPLES:
        if item["id"] == example_id:
            return item
    return None
