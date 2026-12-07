"""Matplotlib visualizations for matrices A, L, U, P and numerical error analysis."""

from __future__ import annotations

import base64
import io
import os
import tempfile
from typing import Any

import numpy as np

# Ensure Matplotlib has a writable config/cache directory in serverless/sandbox environments
os.environ.setdefault("MPLCONFIGDIR", os.path.join(tempfile.gettempdir(), "matplotlib"))

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402


plt.rcParams.update(
    {
        "font.family": "DejaVu Sans",
        "axes.edgecolor": "#cbd5e1",
        "axes.linewidth": 0.9,
        "figure.facecolor": "#ffffff",
        "axes.facecolor": "#f8fafc",
    }
)


def _fig_to_data_uri(fig: plt.Figure) -> str:
    """Render a Matplotlib figure to a base64 PNG data URI and release resources."""
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=150, bbox_inches="tight", facecolor=fig.get_facecolor())
    plt.close(fig)
    buf.seek(0)
    encoded = base64.b64encode(buf.read()).decode("ascii")
    return f"data:image/png;base64,{encoded}"


def _format_cell(val: float) -> str:
    if abs(val) < 1e-12:
        return "0"
    if abs(val - round(val)) < 1e-7 and abs(val) < 1e4:
        return str(int(round(val)))
    if abs(val) >= 1e4 or (0 < abs(val) < 1e-2):
        return f"{val:.1e}"
    return f"{val:.2f}".rstrip("0").rstrip(".")


def _plot_matrix_heatmaps(lu_result: dict[str, Any]) -> str:
    """Create side-by-side annotated heatmaps for A, L, U (and P if pivoting used)."""
    A = np.array(lu_result["A"], dtype=np.float64)
    L = np.array(lu_result["L"], dtype=np.float64)
    U = np.array(lu_result["U"], dtype=np.float64)
    P = np.array(lu_result["P"], dtype=np.float64)
    pivoting_used = bool(lu_result["pivoting_used"])
    n = A.shape[0]

    panels: list[tuple[str, np.ndarray, str]] = [
        ("Original Matrix A", A, "RdBu_r"),
        ("Lower Triangular L", L, "RdBu_r"),
        ("Upper Triangular U", U, "RdBu_r"),
    ]
    if pivoting_used:
        panels.append(("Permutation Matrix P", P, "YlGnBu"))

    fig, axes = plt.subplots(1, len(panels), figsize=(4.1 * len(panels), 4.0))
    if len(panels) == 1:
        axes = [axes]

    font_size = 10 if n <= 3 else (8.5 if n == 4 else 7.5)

    for ax, (title, mat, cmap_name) in zip(axes, panels):
        if cmap_name == "YlGnBu":
            im = ax.imshow(mat, cmap=cmap_name, vmin=0, vmax=1)
        else:
            vmax = max(float(np.max(np.abs(mat))), 1e-9)
            im = ax.imshow(mat, cmap=cmap_name, vmin=-vmax, vmax=vmax)

        ax.set_title(title, fontsize=11, fontweight="bold", color="#0f172a", pad=10)
        ax.set_xticks(range(n))
        ax.set_yticks(range(n))
        ax.set_xticklabels([f"c{j + 1}" for j in range(n)], fontsize=8.5, color="#475569")
        ax.set_yticklabels([f"r{i + 1}" for i in range(n)], fontsize=8.5, color="#475569")

        # Subtle cell gridlines
        ax.set_xticks(np.arange(-0.5, n, 1), minor=True)
        ax.set_yticks(np.arange(-0.5, n, 1), minor=True)
        ax.grid(which="minor", color="#ffffff", linestyle="-", linewidth=1.2)
        ax.tick_params(which="minor", bottom=False, left=False)

        norm = im.norm
        cmap = im.cmap
        for i in range(n):
            for j in range(n):
                val = mat[i, j]
                rgba = cmap(norm(val))
                luminance = 0.299 * rgba[0] + 0.587 * rgba[1] + 0.114 * rgba[2]
                txt_color = "#ffffff" if luminance < 0.52 else "#0f172a"
                ax.text(
                    j,
                    i,
                    _format_cell(float(val)),
                    ha="center",
                    va="center",
                    fontsize=font_size,
                    fontweight="bold",
                    color=txt_color,
                )

    fig.suptitle(
        "Matrix Decomposition Structure & Value Heatmaps",
        fontsize=13,
        fontweight="bold",
        color="#1e293b",
        y=1.03,
    )
    plt.tight_layout()
    return _fig_to_data_uri(fig)


def _plot_element_comparison(lu_result: dict[str, Any]) -> str:
    """Plot comparison of A vs reconstructed P^T L U and L/U entry magnitudes."""
    A = np.array(lu_result["A"], dtype=np.float64)
    L = np.array(lu_result["L"], dtype=np.float64)
    U = np.array(lu_result["U"], dtype=np.float64)
    P = np.array(lu_result["P"], dtype=np.float64)
    n = A.shape[0]

    reconstructed_A = P.T @ L @ U
    a_flat = A.flatten()
    rec_flat = reconstructed_A.flatten()
    labels = [f"({i + 1},{j + 1})" for i in range(n) for j in range(n)]
    idx = np.arange(len(labels))

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.5, 4.3))

    # Panel 1: A vs P^T L U element-by-element
    width = 0.38
    ax1.bar(idx - width / 2, a_flat, width, label="Original $A_{ij}$", color="#1d4ed8", alpha=0.88)
    ax1.bar(
        idx + width / 2,
        rec_flat,
        width,
        label="Reconstructed $(P^T L U)_{ij}$",
        color="#0d9488",
        alpha=0.82,
    )
    ax1.axhline(0, color="#64748b", linewidth=0.8)
    ax1.set_title("Element-wise Verification: $A$ vs $P^T L U$", fontsize=11, fontweight="bold", color="#0f172a")
    ax1.set_ylabel("Coefficient Value", fontsize=9.5, color="#334155")
    ax1.set_xticks(idx)
    ax1.set_xticklabels(labels, rotation=45 if n >= 4 else 0, ha="right" if n >= 4 else "center", fontsize=7.5)
    ax1.legend(frameon=True, facecolor="#ffffff", edgecolor="#e2e8f0", fontsize=8.5)
    ax1.grid(axis="y", linestyle="--", alpha=0.45, color="#94a3b8")

    # Panel 2: Diagonal pivots U_ii vs off-diagonal max magnitude per row in A, L, U
    rows = np.arange(1, n + 1)
    bar_w = 0.25
    a_row_norm = np.linalg.norm(A, axis=1)
    l_row_norm = np.linalg.norm(L, axis=1)
    u_row_norm = np.linalg.norm(U, axis=1)

    ax2.bar(rows - bar_w, a_row_norm, bar_w, label=r"$\|A_{i,:}\|_2$", color="#3b82f6")
    ax2.bar(rows, l_row_norm, bar_w, label=r"$\|L_{i,:}\|_2$", color="#f59e0b")
    ax2.bar(rows + bar_w, u_row_norm, bar_w, label=r"$\|U_{i,:}\|_2$", color="#10b981")
    ax2.set_title("Row-wise Euclidean Norms Across A, L, and U", fontsize=11, fontweight="bold", color="#0f172a")
    ax2.set_xlabel("Row Index", fontsize=9.5, color="#334155")
    ax2.set_ylabel("Row $L_2$ Norm", fontsize=9.5, color="#334155")
    ax2.set_xticks(rows)
    ax2.set_xticklabels([f"Row {r}" for r in rows], fontsize=8.5)
    ax2.legend(frameon=True, facecolor="#ffffff", edgecolor="#e2e8f0", fontsize=8.5)
    ax2.grid(axis="y", linestyle="--", alpha=0.45, color="#94a3b8")

    plt.tight_layout()
    return _fig_to_data_uri(fig)


def _plot_error_analysis(lu_result: dict[str, Any], analysis: dict[str, Any]) -> str:
    """Plot log-scale component-wise errors and overall numerical error norms."""
    n = int(lu_result["dimension"])
    comp_res = np.maximum(np.array(analysis["component_residual_abs"], dtype=np.float64), 1e-17)

    comp_source = (
        analysis["expected_comparison"]
        if analysis["expected_comparison"] is not None
        else analysis["numpy_reference"]
    )
    comp_abs_err = np.maximum(np.array(comp_source["component_absolute_error"], dtype=np.float64), 1e-17)

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.5, 4.3))

    idx = np.arange(1, n + 1)
    width = 0.35
    ax1.bar(idx - width / 2, comp_res, width, label=r"Residual $|(AX - B)_i|$", color="#6366f1")
    ax1.bar(
        idx + width / 2,
        comp_abs_err,
        width,
        label=f"Abs Error vs {analysis['primary_comparison_source'].split('(')[0].strip()}",
        color="#ec4899",
    )
    ax1.set_yscale("log")
    ax1.set_ylim(1e-17, max(1e-10, float(max(comp_res.max(), comp_abs_err.max())) * 50))
    ax1.axhline(2.22e-16, color="#64748b", linestyle=":", linewidth=1.1, label=r"Machine $\epsilon \approx 2.22\times 10^{-16}$")
    ax1.set_title("Component-wise Residual & Solution Error (Log Scale)", fontsize=10.5, fontweight="bold", color="#0f172a")
    ax1.set_xticks(idx)
    ax1.set_xticklabels([f"$x_{i}$ / eq {i}" for i in idx], fontsize=8.5)
    ax1.set_ylabel("Error Magnitude (log scale)", fontsize=9.5, color="#334155")
    ax1.legend(frameon=True, facecolor="#ffffff", edgecolor="#e2e8f0", fontsize=8)
    ax1.grid(axis="y", which="both", linestyle="--", alpha=0.35, color="#94a3b8")

    metric_names = [
        r"$\|AX - B\|_2$",
        r"$\|PA - LU\|_F$",
        "Abs Error\n" + r"($L_2$)",
        "Rel Error\n" + r"($L_2$)",
    ]
    metric_vals = np.maximum(
        np.array(
            [
                analysis["residual_l2"],
                analysis["factorization_error_fro"],
                analysis["absolute_error_l2"],
                analysis["relative_error_l2"],
            ],
            dtype=np.float64,
        ),
        1e-17,
    )
    colors = ["#4f46e5", "#0d9488", "#db2777", "#d97706"]
    bars = ax2.bar(metric_names, metric_vals, color=colors, width=0.52)
    ax2.set_yscale("log")
    ax2.set_ylim(1e-17, max(1e-10, float(metric_vals.max()) * 80))
    ax2.axhline(2.22e-16, color="#64748b", linestyle=":", linewidth=1.1)
    ax2.set_title("Global Error Norms Summary (Log Scale)", fontsize=10.5, fontweight="bold", color="#0f172a")
    ax2.set_ylabel("Norm Value (log scale)", fontsize=9.5, color="#334155")
    ax2.grid(axis="y", which="both", linestyle="--", alpha=0.35, color="#94a3b8")

    for bar, raw_val in zip(
        bars,
        [
            analysis["residual_l2"],
            analysis["factorization_error_fro"],
            analysis["absolute_error_l2"],
            analysis["relative_error_l2"],
        ],
    ):
        y_pos = max(raw_val, 1e-17) * 1.45
        label = "0.00e+00" if raw_val < 1e-17 else f"{raw_val:.2e}"
        ax2.text(
            bar.get_x() + bar.get_width() / 2,
            y_pos,
            label,
            ha="center",
            va="bottom",
            fontsize=8,
            fontweight="bold",
            color="#1e293b",
        )

    plt.tight_layout()
    return _fig_to_data_uri(fig)


def _plot_matrices_3d(lu_result: dict[str, Any]) -> str:
    """Create side-by-side 3D bar plots for Original A, Lower L, and Upper U."""
    A = np.array(lu_result["A"], dtype=np.float64)
    L = np.array(lu_result["L"], dtype=np.float64)
    U = np.array(lu_result["U"], dtype=np.float64)
    n = A.shape[0]

    fig = plt.figure(figsize=(12.6, 4.4))
    specs = [
        ("3D Matrix A", A, "#2563eb", "#ef4444"),
        ("3D Lower Triangular L", L, "#0d9488", "#f59e0b"),
        ("3D Upper Triangular U", U, "#4f46e5", "#ec4899"),
    ]

    xpos, ypos = np.meshgrid(np.arange(n), np.arange(n), indexing="ij")
    xpos = xpos.ravel()
    ypos = ypos.ravel()

    for idx, (title, mat, pos_color, neg_color) in enumerate(specs, start=1):
        ax = fig.add_subplot(1, 3, idx, projection="3d")
        vals = mat.ravel()
        dz = np.abs(vals)
        z0 = np.zeros_like(dz)
        colors = [pos_color if v >= 0 else neg_color for v in vals]

        # Plot heights using signed displacement from z=0 so negative entries extend downward cleanly
        ax.bar3d(
            xpos - 0.32,
            ypos - 0.32,
            np.minimum(vals, 0.0),
            0.64,
            0.64,
            np.maximum(dz, 1e-6),
            color=colors,
            alpha=0.88,
            edgecolor="#0f172a",
            linewidth=0.35,
            shade=True,
        )
        ax.set_title(title, fontsize=10.5, fontweight="bold", color="#0f172a", pad=8)
        ax.set_xticks(range(n))
        ax.set_yticks(range(n))
        ax.set_xticklabels([f"c{j + 1}" for j in range(n)], fontsize=7.5)
        ax.set_yticklabels([f"r{i + 1}" for i in range(n)], fontsize=7.5)
        ax.tick_params(axis="z", labelsize=7.5)
        ax.view_init(elev=26, azim=-48)

    fig.suptitle(
        "3D Magnitude & Sign Elevation of A, L, and U (Blue/Teal = Positive, Red/Amber = Negative)",
        fontsize=11.5,
        fontweight="bold",
        color="#1e293b",
        y=1.01,
    )
    plt.tight_layout()
    return _fig_to_data_uri(fig)


def generate_visualizations(
    lu_result: dict[str, Any],
    analysis: dict[str, Any],
) -> dict[str, str]:
    """Generate all Matplotlib charts for the solved linear system."""
    return {
        "matrices_heatmap": _plot_matrix_heatmaps(lu_result),
        "elements_comparison": _plot_element_comparison(lu_result),
        "error_analysis": _plot_error_analysis(lu_result, analysis),
        "matrices_3d": _plot_matrices_3d(lu_result),
    }
