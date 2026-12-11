"""FastAPI backend for Numerical Analysis of Linear Systems Using LU Decomposition."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from solver.examples import get_examples
from solver.lu_decomposition import (
    LUValidationError,
    SingularMatrixError,
    solve_lu_doolittle,
)
from solver.numerical_analysis import analyze_numerical_accuracy
from solver.visualizer import generate_visualizations


BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

app = FastAPI(
    title="Numerical Analysis of Linear Systems Using LU Decomposition",
    description="Interactive academic solver using Doolittle LU Decomposition with Partial Pivoting.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


class SolveRequest(BaseModel):
    A: list[list[float]] = Field(..., description="Square coefficient matrix A (2x2 to 5x5).")
    B: list[float] = Field(..., description="Constant vector B.")
    expected_solution: list[float] | None = Field(
        default=None,
        description="Optional exact/expected solution vector for numerical error comparison.",
    )
    include_plots: bool = Field(
        default=True,
        description="Whether to generate Matplotlib visualization charts.",
    )


@app.get("/", include_in_schema=False)
def serve_home() -> FileResponse:
    """Serve the single-page academic dashboard."""
    index_path = STATIC_DIR / "index.html"
    if not index_path.exists():
        raise HTTPException(status_code=404, detail="Frontend index.html not found.")
    return FileResponse(str(index_path))


@app.get("/favicon.ico", include_in_schema=False)
def serve_favicon() -> Response:
    """Serve an inline SVG favicon to avoid browser 404 console errors."""
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        '<rect width="64" height="64" rx="14" fill="#1d4ed8"/>'
        '<text x="32" y="42" text-anchor="middle" font-family="monospace" '
        'font-weight="bold" font-size="26" fill="#ffffff">LU</text></svg>'
    )
    return Response(content=svg, media_type="image/svg+xml")


@app.get("/api/health")
def health_check() -> dict[str, str]:
    """Health check endpoint."""
    return {"status": "ok", "solver": "Doolittle LU with Partial Pivoting"}


@app.get("/api/examples")
def list_examples() -> dict[str, Any]:
    """Return all predefined academic examples."""
    return {"examples": get_examples()}


@app.post("/api/solve")
def solve_linear_system(payload: SolveRequest) -> dict[str, Any]:
    """Solve AX = B using Doolittle LU Decomposition and return steps, analysis, and plots."""
    try:
        lu_result = solve_lu_doolittle(payload.A, payload.B)
        analysis = analyze_numerical_accuracy(
            lu_result,
            expected_solution=payload.expected_solution,
        )
        visualizations = (
            generate_visualizations(lu_result, analysis)
            if payload.include_plots
            else {}
        )
    except SingularMatrixError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except LUValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return {
        "status": "success",
        "solution": lu_result,
        "analysis": analysis,
        "visualizations": visualizations,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app:app", host="127.0.0.1", port=8000, reload=True)
