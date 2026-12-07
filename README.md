# Numerical Analysis of Linear Systems Using LU Decomposition

An interactive, full-stack academic web application for solving systems of linear equations ($AX = B$) using **Doolittle LU Decomposition with Partial Pivoting ($PA = LU$)**, complete with step-by-step mathematical derivations, numerical error analysis, Matplotlib visualizations, and verified engineering examples.

## Features

- **Home & Mathematical Theory**: Structured academic explanations of linear systems, Doolittle lower/upper triangular matrices ($L$ and $U$), partial pivoting ($PA = LU$), forward/backward substitution formulas, complexity, advantages, and limitations.
- **Interactive Numerical Calculator (2x2 to 5x5)**:
  - Dynamic coefficient matrix $A$, constant vector $B$, and optional expected solution $X_{\text{exact}}$.
  - Client-side and server-side validation for non-numeric, empty, NaN/Inf, and singular matrices.
  - Utility controls for random well-conditioned systems and predefined examples.
- **Step-by-Step Mathematical Solution**:
  - Intermediate matrices ($L$, $U$, $P$) at every pivoting and elimination stage.
  - Forward substitution ($LY = PB$) and backward substitution ($UX = Y$) rendered with KaTeX math notation.
- **Numerical Error & Stability Analysis**:
  - Residual vector and norms ($\|AX - B\|_2$, $\|AX - B\|_\infty$, relative residual).
  - Factorization fidelity ($\|PA - LU\|_F$).
  - Condition number $\kappa_2(A)$, determinant $\det(A)$, estimated significant digits, and comparison against `numpy.linalg.solve` or a user-supplied exact solution.
- **Matplotlib Visualizations**:
  - Side-by-side annotated heatmaps for $A$, $L$, $U$, and $P$.
  - Element-wise reconstruction verification ($A$ vs $P^T L U$) and row $L_2$ norms.
  - Log-scale component residual and global error norm plots (downloadable as PNG).
- **6 Verified Example Problems**: Spanning 2x2 introductory systems, zero-pivot partial pivoting, 4x4 electrical circuit nodal analysis, 4x4 structural equilibrium, and a 5x5 scaled Hilbert ill-conditioned system.

## Project Structure

```text
maths project/
├── app.py                      # FastAPI application & REST API routes
├── api/
│   └── index.py                # Vercel serverless entrypoint
├── solver/
│   ├── __init__.py
│   ├── lu_decomposition.py     # Doolittle LU with partial pivoting & step trace
│   ├── numerical_analysis.py   # Residual, factorization, & error metrics
│   ├── visualizer.py           # Matplotlib chart generator (base64 PNG)
│   └── examples.py             # 6 verified academic linear system examples
├── static/
│   ├── index.html              # Responsive academic dashboard SPA
│   ├── css/styles.css          # Academic styling & responsive sidebar layout
│   └── js/app.js               # Interactive matrix grid, API client & KaTeX
├── tests/
│   └── test_lu_solver.py       # Mathematical invariants, edge-case & API tests
├── requirements.txt            # Runtime dependencies
├── requirements-dev.txt        # Development & test dependencies
├── vercel.json                 # Vercel routing configuration
└── README.md
```

## Local Installation & Execution

### 1. Create Virtual Environment & Install Dependencies

Using `uv` (recommended):
```powershell
uv venv --python 3.12 .venv
uv pip install --python .venv\Scripts\python.exe -r requirements-dev.txt
```

Or using standard `python`:
```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt
```

### 2. Run the Web Application on Localhost

```powershell
.venv\Scripts\uvicorn.exe app:app --host 127.0.0.1 --port 8000 --reload
```

Open your browser to: **http://127.0.0.1:8000**

### 3. Run Automated Tests

```powershell
.venv\Scripts\pytest.exe -v
```

## Deploying to Vercel

This project includes `api/index.py`, `vercel.json`, and `requirements.txt` for Vercel Python serverless deployment:

1. Authenticate with Vercel:
   ```powershell
   vercel login
   ```
2. Deploy to production:
   ```powershell
   vercel --prod
   ```
   Or import the GitHub repository (`kadamonirajesh250-arch/maths-project`) directly in the Vercel Dashboard.

## API Endpoints

- `GET /` — Serves the interactive frontend dashboard.
- `GET /api/health` — Returns backend solver health status.
- `GET /api/examples` — Returns the 6 predefined academic benchmark examples.
- `POST /api/solve` — Accepts `{ "A": [[...]], "B": [...], "expected_solution": [...] | null, "include_plots": true }` and returns the LU decomposition, substitution steps, numerical analysis, and base64 Matplotlib plots.
