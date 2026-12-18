/**
 * Frontend controller for MatrixVision – Numerical Computing Lab
 * Manages navigation, calculator inputs, 8-stage step explanations, 3D scenes, and examples.
 */

const CLOUD_API_ORIGIN = "https://maths-project-three.vercel.app";

const state = {
  size: 3,
  examples: [],
  matrix3dStage: null,
  planes3dStage: null,
  hasSolution: false,
};

const DEFAULT_PRESETS = {
  2: {
    A: [
      [4, 1],
      [2, 3],
    ],
    B: [9, 7],
    expected: [2, 1],
  },
  3: {
    A: [
      [3, -0.1, -0.2],
      [0.1, 7, -0.3],
      [0.3, -0.2, 10],
    ],
    B: [7.85, -19.3, 71.4],
    expected: [3, -2.5, 7],
  },
  4: {
    A: [
      [5, -2, -1, 0],
      [-2, 6, -2, -1],
      [-1, -2, 6, -2],
      [0, -1, -2, 5],
    ],
    B: [34, 6, -2, -4],
    expected: [10, 6, 4, 2],
  },
  5: {
    A: [
      [6, 1, 0, 0, 0],
      [1, 6, 1, 0, 0],
      [0, 1, 6, 1, 0],
      [0, 0, 1, 6, 1],
      [0, 0, 0, 1, 6],
    ],
    B: [7, 8, 8, 8, 7],
    expected: [1, 1, 1, 1, 1],
  },
};

async function apiFetch(path, options = {}) {
  const isFileProtocol = window.location.protocol === "file:";
  const isLocalHost =
    window.location.hostname === "127.0.0.1" ||
    window.location.hostname === "localhost";

  if (isFileProtocol) {
    return fetch(`${CLOUD_API_ORIGIN}${path}`, options);
  }

  try {
    return await fetch(path, options);
  } catch (err) {
    if (isLocalHost) {
      return fetch(`${CLOUD_API_ORIGIN}${path}`, options);
    }
    throw err;
  }
}

async function readJsonSafe(response) {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch (_) {
    return { detail: text || `Server returned status ${response.status}` };
  }
}

function fmtNum(val, decimals = 6) {
  if (Math.abs(val) < 1e-12) return "0";
  if (Math.abs(val - Math.round(val)) < 1e-9 && Math.abs(val) < 1e9) {
    return String(Math.round(val));
  }
  if (Math.abs(val) >= 1e5 || (Math.abs(val) > 0 && Math.abs(val) < 1e-4)) {
    return val.toExponential(3);
  }
  return Number(val.toFixed(decimals)).toString();
}

function fmtSci(val) {
  if (val === 0 || Math.abs(val) < 1e-18) return "0.00e+00";
  return val.toExponential(3);
}

function renderMathInContainer(el) {
  if (!el) return;
  if (typeof window.renderMathInElement === "function") {
    try {
      window.renderMathInElement(el, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "\\[", right: "\\]", display: true },
          { left: "\\(", right: "\\)", display: false },
          { left: "$", right: "$", display: false },
        ],
        throwOnError: false,
      });
    } catch (_) {
      // Raw LaTeX stays readable if KaTeX fails
    }
  }
}

function setActiveSection(sectionId) {
  document.querySelectorAll(".page-section").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `section-${sectionId}`);
  });
  document.querySelectorAll(".nav-item[data-section]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.section === sectionId);
  });

  const drawer = document.getElementById("mobileDrawer");
  const menuBtn = document.getElementById("mobileMenuBtn");
  drawer?.classList.remove("open");
  drawer?.setAttribute("aria-hidden", "true");
  menuBtn?.setAttribute("aria-expanded", "false");

  renderMathInContainer(document.getElementById(`section-${sectionId}`));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function buildMatrixInputs(size, preset = null) {
  state.size = size;
  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.classList.toggle("active", Number(btn.dataset.size) === size);
  });

  const container = document.getElementById("matrixGridContainer");
  const table = document.createElement("table");
  table.className = "matrix-equation-table";

  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  for (let j = 0; j < size; j++) {
    const th = document.createElement("th");
    th.textContent = `x${j + 1}`;
    headRow.appendChild(th);
  }
  const sepTh = document.createElement("th");
  sepTh.textContent = "";
  headRow.appendChild(sepTh);
  const bTh = document.createElement("th");
  bTh.textContent = "B";
  headRow.appendChild(bTh);
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  for (let i = 0; i < size; i++) {
    const tr = document.createElement("tr");
    for (let j = 0; j < size; j++) {
      const td = document.createElement("td");
      const input = document.createElement("input");
      input.type = "number";
      input.step = "any";
      input.className = "matrix-cell-input a-cell";
      input.dataset.row = String(i);
      input.dataset.col = String(j);
      input.ariaLabel = `A row ${i + 1} column ${j + 1}`;
      if (preset && preset.A && preset.A[i] && preset.A[i][j] !== undefined) {
        input.value = String(preset.A[i][j]);
      } else {
        input.value = i === j ? "2" : "0";
      }
      td.appendChild(input);
      tr.appendChild(td);
    }

    const eqTd = document.createElement("td");
    eqTd.className = "eq-separator";
    eqTd.textContent = "=";
    tr.appendChild(eqTd);

    const bTd = document.createElement("td");
    const bInput = document.createElement("input");
    bInput.type = "number";
    bInput.step = "any";
    bInput.className = "matrix-cell-input rhs-input b-cell";
    bInput.dataset.row = String(i);
    bInput.ariaLabel = `B row ${i + 1}`;
    if (preset && preset.B && preset.B[i] !== undefined) {
      bInput.value = String(preset.B[i]);
    } else {
      bInput.value = "1";
    }
    bTd.appendChild(bInput);
    tr.appendChild(bTd);
    tbody.appendChild(tr);
  }

  table.appendChild(tbody);
  container.innerHTML = "";
  container.appendChild(table);

  buildExpectedInputs(size, preset?.expected || preset?.expected_solution || null);
}

function buildExpectedInputs(size, values = null) {
  const container = document.getElementById("expectedInputContainer");
  container.innerHTML = `<span class="toolbar-label">Expected X:</span>`;
  for (let i = 0; i < size; i++) {
    const input = document.createElement("input");
    input.type = "number";
    input.step = "any";
    input.placeholder = `x${i + 1}`;
    input.className = "matrix-cell-input expected-cell";
    input.dataset.index = String(i);
    if (values && values[i] !== undefined) {
      input.value = String(values[i]);
    }
    container.appendChild(input);
  }
}

function readMatrixInputs() {
  const n = state.size;
  const A = Array.from({ length: n }, () => Array(n).fill(0));
  const B = Array(n).fill(0);
  let hasError = false;

  document.querySelectorAll(".matrix-cell-input").forEach((el) => {
    el.classList.remove("invalid-cell");
  });

  document.querySelectorAll(".a-cell").forEach((input) => {
    const r = Number(input.dataset.row);
    const c = Number(input.dataset.col);
    const raw = input.value.trim();
    const num = Number(raw);
    if (raw === "" || !Number.isFinite(num)) {
      input.classList.add("invalid-cell");
      hasError = true;
    } else {
      A[r][c] = num;
    }
  });

  document.querySelectorAll(".b-cell").forEach((input) => {
    const r = Number(input.dataset.row);
    const raw = input.value.trim();
    const num = Number(raw);
    if (raw === "" || !Number.isFinite(num)) {
      input.classList.add("invalid-cell");
      hasError = true;
    } else {
      B[r] = num;
    }
  });

  let expected_solution = null;
  const useExpected = document.getElementById("useExpectedToggle").checked;
  if (useExpected) {
    expected_solution = Array(n).fill(0);
    document.querySelectorAll(".expected-cell").forEach((input) => {
      const idx = Number(input.dataset.index);
      const raw = input.value.trim();
      const num = Number(raw);
      if (raw === "" || !Number.isFinite(num)) {
        input.classList.add("invalid-cell");
        hasError = true;
      } else {
        expected_solution[idx] = num;
      }
    });
  }

  if (hasError) {
    throw new Error("Please enter valid finite real numbers in all highlighted matrix and vector cells.");
  }

  return { A, B, expected_solution };
}

function showError(message) {
  const alertBox = document.getElementById("calcErrorAlert");
  alertBox.textContent = message;
  alertBox.classList.remove("hidden");
}

function clearError() {
  const alertBox = document.getElementById("calcErrorAlert");
  alertBox.textContent = "";
  alertBox.classList.add("hidden");
}

function setLoading(isLoading) {
  document.getElementById("calcLoader").classList.toggle("hidden", !isLoading);
  document.getElementById("calculateBtn").disabled = isLoading;
}

function generateRandomWellConditioned() {
  clearError();
  const n = state.size;
  const xTrue = Array.from({ length: n }, () => Math.floor(Math.random() * 9) - 4 || 2);
  const A = Array.from({ length: n }, () => Array(n).fill(0));
  const B = Array(n).fill(0);

  for (let i = 0; i < n; i++) {
    let offDiagSum = 0;
    for (let j = 0; j < n; j++) {
      if (i !== j) {
        const val = Math.floor(Math.random() * 7) - 3;
        A[i][j] = val;
        offDiagSum += Math.abs(val);
      }
    }
    const sign = Math.random() > 0.25 ? 1 : -1;
    A[i][i] = sign * (offDiagSum + Math.floor(Math.random() * 4) + 2);
    B[i] = A[i].reduce((acc, coeff, colIdx) => acc + coeff * xTrue[colIdx], 0);
  }

  buildMatrixInputs(n, { A, B, expected: xTrue });
  document.getElementById("useExpectedToggle").checked = true;
  document.getElementById("expectedInputContainer").classList.remove("hidden");
}

function resetDefaultInputs() {
  clearError();
  const preset = DEFAULT_PRESETS[state.size] || DEFAULT_PRESETS[3];
  buildMatrixInputs(state.size, preset);
  document.getElementById("useExpectedToggle").checked = false;
  document.getElementById("expectedInputContainer").classList.add("hidden");
}

function clearInputs() {
  clearError();
  document.querySelectorAll(".matrix-cell-input").forEach((input) => {
    input.classList.remove("invalid-cell");
    input.value = "";
  });
  document.getElementById("calcResultsContainer").classList.add("hidden");
  document.getElementById("calcResultsEmpty").classList.remove("hidden");
}

function renderCalculatorResults(solution, analysis) {
  document.getElementById("calcResultsEmpty").classList.add("hidden");
  document.getElementById("calcResultsContainer").classList.remove("hidden");

  // Solution chips
  document.getElementById("finalSolutionBadges").innerHTML = solution.X
    .map((val, i) => `<span class="solution-chip">x<sub>${i + 1}</sub> = ${fmtNum(val, 6)}</span>`)
    .join("");

  // Pivoting status
  document.getElementById("pivotingStatusValue").textContent = solution.pivoting_used
    ? `Partial Pivoting (${solution.swap_count} swap${solution.swap_count > 1 ? "s" : ""})`
    : "No Row Swaps Needed";
  document.getElementById("pivotingStatusSub").textContent = solution.pivoting_used
    ? "Satisfies PA = LU"
    : "Satisfies A = LU (P = I)";

  // Determinant & Condition Number
  document.getElementById("determinantValue").textContent = fmtNum(solution.determinant, 6);
  document.getElementById("conditionNumberValue").textContent =
    solution.condition_number > 1e4
      ? solution.condition_number.toExponential(2)
      : fmtNum(solution.condition_number, 3);

  const condBadge = document.getElementById("conditionLabelBadge");
  condBadge.textContent = analysis.conditioning_label;
  condBadge.className = "status-badge";
  if (analysis.conditioning_label === "Well-Conditioned") condBadge.classList.add("good");
  else if (analysis.conditioning_label === "Moderately Conditioned") condBadge.classList.add("warn");
  else condBadge.classList.add("bad");

  // Identity & Matrices
  document.getElementById("identityFormulaBadge").textContent = solution.pivoting_used
    ? "PA = LU (Row Pivoting)"
    : "A = LU (No Pivoting)";
  document.getElementById("identityEquationBlock").innerHTML = `$$${solution.latex.factorization_identity}$$`;

  const matrices = [
    { label: "Original Matrix A", tex: `A = ${solution.latex.A}` },
    { label: "Lower Triangular L", tex: `L = ${solution.latex.L}` },
    { label: "Upper Triangular U", tex: `U = ${solution.latex.U}` },
  ];
  if (solution.pivoting_used) {
    matrices.push({ label: "Permutation Matrix P", tex: `P = ${solution.latex.P}` });
  }
  matrices.push({ label: "Permuted RHS (PB)", tex: `PB = ${solution.latex.PB}` });
  matrices.push({ label: "Intermediate Vector Y", tex: `Y = ${solution.latex.Y}` });

  document.getElementById("matricesDisplayGrid").innerHTML = matrices
    .map(
      (m) => `
      <div class="matrix-box">
        <div class="matrix-box-title">${m.label}</div>
        <div>$$${m.tex}$$</div>
      </div>`
    )
    .join("");

  // Verification Metrics & Table
  document.getElementById("comparisonSourceBadge").textContent = `Ref: ${analysis.primary_comparison_source}`;
  document.getElementById("refColHeader").textContent =
    analysis.expected_comparison ? "Expected Solution" : "NumPy Reference";

  document.getElementById("analysisMetricsGrid").innerHTML = [
    { label: "Residual ||AX - B||_2", val: fmtSci(analysis.residual_l2) },
    { label: "Factorization ||PA - LU||_F", val: fmtSci(analysis.factorization_error_fro) },
    { label: "Absolute Error (L2)", val: fmtSci(analysis.absolute_error_l2) },
    { label: "Relative Error (L2)", val: fmtSci(analysis.relative_error_l2) },
    { label: "Est. Precision", val: `${analysis.estimated_significant_digits} digits` },
  ]
    .map((m) => `<div class="mini-stat"><span>${m.label}</span><strong>${m.val}</strong></div>`)
    .join("");

  const activeComp = analysis.expected_comparison || analysis.numpy_reference;
  document.querySelector("#errorComparisonTable tbody").innerHTML = solution.X
    .map((xVal, idx) => {
      const refVal = activeComp.reference[idx];
      const absErr = activeComp.component_absolute_error[idx];
      const relErr = activeComp.component_relative_error[idx];
      const resVal = analysis.component_residual_abs[idx];
      return `
        <tr>
          <td>x<sub>${idx + 1}</sub></td>
          <td>${fmtNum(xVal, 8)}</td>
          <td>${fmtNum(refVal, 8)}</td>
          <td>${fmtSci(absErr)}</td>
          <td>${fmtSci(relErr)}</td>
          <td>${fmtSci(resVal)}</td>
        </tr>`;
    })
    .join("");

  renderMathInContainer(document.getElementById("calcResultsContainer"));
}

function renderStepByStepPage(solution, analysis) {
  document.getElementById("stepsEmptyState").classList.add("hidden");
  document.getElementById("stepsContentContainer").classList.remove("hidden");

  // Stage 1: Original Matrix A & System
  document.getElementById("stepOriginalMatrixBlock").innerHTML =
    `$$A = ${solution.latex.A}, \\quad B = ${solution.latex.B}${
      solution.pivoting_used ? `, \\quad P = ${solution.latex.P}` : ""
    }$$`;

  // Stage 2: LU Decomposition Process
  document.getElementById("decompositionStepsList").innerHTML = solution.decomposition_steps
    .map(
      (step) => `
      <div class="step-card ${step.stage}">
        <div class="step-card-header">
          <span class="step-badge">Step ${step.step_number}</span>
          <strong>${step.title}</strong>
        </div>
        <p class="body-muted">${step.description}</p>
        <div class="step-math-scroll">$$${step.latex}$$</div>
      </div>`
    )
    .join("");

  // Stage 3 & 4: Final L and U matrices
  document.getElementById("stepLMatrixBlock").innerHTML = `$$L = ${solution.latex.L}$$`;
  document.getElementById("stepUMatrixBlock").innerHTML = `$$U = ${solution.latex.U}$$`;

  // Stage 5: Forward Substitution
  document.getElementById("forwardEquationHeader").innerHTML = `$$${solution.latex.forward_equation}$$`;
  document.getElementById("forwardStepsList").innerHTML = solution.forward_steps
    .map(
      (s) => `
      <div class="sub-step-card">
        <div class="sub-step-var">Solving ${s.variable}</div>
        <div class="sub-step-math">$$${s.formula_latex}$$</div>
        <div class="sub-step-math">$$${s.substitution_latex}$$</div>
      </div>`
    )
    .join("");

  // Stage 6: Backward Substitution
  document.getElementById("backwardEquationHeader").innerHTML = `$$${solution.latex.backward_equation}$$`;
  document.getElementById("backwardStepsList").innerHTML = solution.backward_steps
    .map(
      (s) => `
      <div class="sub-step-card">
        <div class="sub-step-var">Solving ${s.variable}</div>
        <div class="sub-step-math">$$${s.formula_latex}$$</div>
        <div class="sub-step-math">$$${s.substitution_latex}$$</div>
      </div>`
    )
    .join("");

  // Stage 7 & 8: Final Solution & Verification
  document.getElementById("stepFinalSolutionBlock").innerHTML = `$$X = ${solution.latex.X}$$`;
  document.getElementById("stepFinalChips").innerHTML = solution.X
    .map((val, i) => `<span class="solution-chip">x<sub>${i + 1}</sub> = ${fmtNum(val, 6)}</span>`)
    .join("");

  document.getElementById("stepVerificationIdentity").innerHTML =
    `$$${solution.latex.factorization_identity}$$`;
  document.getElementById("stepVerificationMetrics").innerHTML = [
    { label: "Residual ||AX - B||_2", val: fmtSci(analysis.residual_l2) },
    { label: "Factorization ||PA - LU||_F", val: fmtSci(analysis.factorization_error_fro) },
    { label: "det(A)", val: fmtNum(solution.determinant, 6) },
    { label: "Conditioning", val: analysis.conditioning_label },
  ]
    .map((m) => `<div class="mini-stat"><span>${m.label}</span><strong>${m.val}</strong></div>`)
    .join("");

  renderMathInContainer(document.getElementById("stepsContentContainer"));
}

function renderVisualizationPage(solution, visualizations = null) {
  document.getElementById("vizEmptyState").classList.add("hidden");
  document.getElementById("vizContentContainer").classList.remove("hidden");

  if (state.matrix3dStage) state.matrix3dStage.setData(solution);
  if (state.planes3dStage) state.planes3dStage.setData(solution);

  if (visualizations && visualizations.matrices_heatmap) {
    document.getElementById("matplotlibGallery").classList.remove("hidden");
    document.getElementById("imgPlot3d").src = visualizations.matrices_3d;
    document.getElementById("imgPlotHeatmap").src = visualizations.matrices_heatmap;
    document.getElementById("imgPlotElements").src = visualizations.elements_comparison;
    document.getElementById("imgPlotErrors").src = visualizations.error_analysis;

    document.getElementById("dlPlot3d").href = visualizations.matrices_3d;
    document.getElementById("dlPlotHeatmap").href = visualizations.matrices_heatmap;
    document.getElementById("dlPlotElements").href = visualizations.elements_comparison;
    document.getElementById("dlPlotErrors").href = visualizations.error_analysis;
  } else {
    document.getElementById("matplotlibGallery").classList.add("hidden");
  }
}

function renderAllResults(payload) {
  const { solution, analysis, visualizations } = payload;
  state.hasSolution = true;
  renderCalculatorResults(solution, analysis);
  renderStepByStepPage(solution, analysis);
  renderVisualizationPage(solution, visualizations);
}

async function solveCurrentSystem({ includePlots = false, navigateTo = null, fallbackToDefault = false } = {}) {
  clearError();
  let inputs;
  try {
    inputs = readMatrixInputs();
  } catch (err) {
    if (fallbackToDefault) {
      resetDefaultInputs();
      inputs = readMatrixInputs();
    } else {
      showError(err.message);
      if (navigateTo) setActiveSection("calculator");
      return false;
    }
  }

  setLoading(true);
  try {
    const response = await apiFetch("/api/solve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        A: inputs.A,
        B: inputs.B,
        expected_solution: inputs.expected_solution,
        include_plots: includePlots,
      }),
    });

    const data = await readJsonSafe(response);
    if (!response.ok) {
      throw new Error(data.detail || `Unable to solve the linear system (HTTP ${response.status}).`);
    }
    renderAllResults(data);
    checkApiHealth();
    if (navigateTo) setActiveSection(navigateTo);
    return true;
  } catch (err) {
    const rawMsg = err?.message || "";
    const friendlyMsg =
      rawMsg === "Failed to fetch" || err instanceof TypeError
        ? "Unable to reach the solver backend. Please check your internet connection or restart the local server."
        : rawMsg || "Network or calculation error occurred.";
    showError(friendlyMsg);
    document.getElementById("calcResultsContainer").classList.add("hidden");
    document.getElementById("calcResultsEmpty").classList.remove("hidden");
    return false;
  } finally {
    setLoading(false);
  }
}

async function generateMatplotlibReport() {
  const loader = document.getElementById("matplotlibLoader");
  const btn = document.getElementById("vizPlotReportBtn");
  loader.classList.remove("hidden");
  btn.disabled = true;
  try {
    await solveCurrentSystem({ includePlots: true });
  } finally {
    loader.classList.add("hidden");
    btn.disabled = false;
  }
}

function formatMatrixPreview(A, B) {
  return A.map((row, idx) => {
    const coeffs = row.map((v) => String(v).padStart(5)).join(" ");
    return `[ ${coeffs}  | ${String(B[idx]).padStart(5)} ]`;
  }).join("\n");
}

function loadExampleIntoCalculator(example, { autoSolve = false, targetSection = "calculator" } = {}) {
  buildMatrixInputs(example.size, {
    A: example.A,
    B: example.B,
    expected: example.expected_solution,
  });
  document.getElementById("useExpectedToggle").checked = true;
  document.getElementById("expectedInputContainer").classList.remove("hidden");
  if (autoSolve) {
    solveCurrentSystem({ includePlots: false, navigateTo: targetSection });
  } else {
    setActiveSection(targetSection);
  }
}

async function fetchExamples() {
  try {
    const res = await apiFetch("/api/examples");
    if (!res.ok) throw new Error("Failed to load examples");
    const data = await readJsonSafe(res);
    state.examples = data.examples || [];

    const select = document.getElementById("quickExampleSelect");
    const grid = document.getElementById("examplesGrid");
    grid.innerHTML = "";

    state.examples.forEach((ex) => {
      const opt = document.createElement("option");
      opt.value = ex.id;
      opt.textContent = `${ex.title} (${ex.size}x${ex.size})`;
      select.appendChild(opt);

      const card = document.createElement("article");
      card.className = "glass-card example-card";
      card.innerHTML = `
        <div>
          <div class="example-meta">
            <span class="pill-blue">${ex.size}&times;${ex.size} &bull; ${ex.difficulty}</span>
            <span class="status-badge ${ex.pivoting_expected ? "warn" : "good"}">
              ${ex.pivoting_expected ? "Pivoting Required" : "No Pivoting"}
            </span>
          </div>
          <h3>${ex.title}</h3>
          <p class="body-muted">${ex.description}</p>
          <pre class="example-preview">${formatMatrixPreview(ex.A, ex.B)}</pre>
          <p class="body-muted"><strong>Expected X:</strong> <code>[${ex.expected_solution.join(", ")}]</code></p>
        </div>
        <div class="example-actions">
          <button class="btn btn-glass btn-sm load-ex-btn" type="button">Load Example</button>
          <button class="btn btn-primary btn-sm solve-ex-btn" type="button">View Solution</button>
        </div>
      `;
      card.querySelector(".load-ex-btn").addEventListener("click", () => {
        loadExampleIntoCalculator(ex, { autoSolve: false, targetSection: "calculator" });
      });
      card.querySelector(".solve-ex-btn").addEventListener("click", () => {
        loadExampleIntoCalculator(ex, { autoSolve: true, targetSection: "steps" });
      });
      grid.appendChild(card);
    });
  } catch (err) {
    console.error(err);
  }
}

async function checkApiHealth() {
  const dot = document.getElementById("apiStatusDot");
  const txt = document.getElementById("apiStatusText");
  dot.classList.remove("online", "offline");
  try {
    const res = await apiFetch("/api/health");
    if (res.ok) {
      dot.classList.add("online");
      txt.textContent = "Solver Online";
    } else {
      throw new Error("Offline");
    }
  } catch (_) {
    dot.classList.add("offline");
    txt.textContent = "Solver Offline";
  }
}

function setupStepFilterTabs() {
  const tabs = document.querySelectorAll(".filter-tab[data-step-tab]");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.stepTab;
      tabs.forEach((t) => t.classList.toggle("active", t === tab));
      document.querySelectorAll("[data-stage-group]").forEach((el) => {
        const grp = el.dataset.stageGroup;
        el.classList.toggle("hidden", target !== "all" && target !== grp);
      });
    });
  });
}

function setup3DControls() {
  if (!window.LU3D) return;
  window.LU3D.initMatrixBackdrop("bgMatrixCanvas");
  window.LU3D.initHero3D("hero3dCanvas");
  window.LU3D.init3DCardTilt();

  state.matrix3dStage = new window.LU3D.LU3DMatrixStage("calc3dMatrixCanvas", "calc3dMatrixHud");
  state.planes3dStage = new window.LU3D.LU3DPlanesStage("calc3dPlanesCanvas", "calc3dPlanesHud");

  const modeBtns = document.querySelectorAll(".filter-tab[data-3d-mode]");
  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      modeBtns.forEach((b) => b.classList.toggle("active", b === btn));
      state.matrix3dStage?.setMode(btn.dataset["3dMode"]);
    });
  });

  const playBtn = document.getElementById("toggle3dPlayBtn");
  playBtn?.addEventListener("click", () => {
    if (!state.matrix3dStage) return;
    const isPlaying = state.matrix3dStage.togglePlay();
    playBtn.textContent = isPlaying ? "Pause" : "Play";
  });

  document.getElementById("zoomIn3dBtn")?.addEventListener("click", () => {
    state.matrix3dStage?.zoomBy(0.24);
    state.planes3dStage?.zoomBy(0.24);
  });

  document.getElementById("zoomOut3dBtn")?.addEventListener("click", () => {
    state.matrix3dStage?.zoomBy(-0.24);
    state.planes3dStage?.zoomBy(-0.24);
  });

  document.getElementById("reset3dCamBtn")?.addEventListener("click", () => {
    state.matrix3dStage?.resetCamera();
    state.planes3dStage?.resetCamera();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  // Primary & Mobile Navigation
  document.querySelectorAll(".nav-item[data-section]").forEach((btn) => {
    btn.addEventListener("click", () => setActiveSection(btn.dataset.section));
  });
  document.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => setActiveSection(btn.dataset.nav));
  });

  // Mobile Menu Drawer Toggle
  const menuBtn = document.getElementById("mobileMenuBtn");
  const drawer = document.getElementById("mobileDrawer");
  menuBtn?.addEventListener("click", () => {
    const isOpen = drawer.classList.toggle("open");
    drawer.setAttribute("aria-hidden", String(!isOpen));
    menuBtn.setAttribute("aria-expanded", String(isOpen));
  });

  // Matrix Dimension Buttons
  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      clearError();
      const newSize = Number(btn.dataset.size);
      buildMatrixInputs(newSize, DEFAULT_PRESETS[newSize] || null);
    });
  });

  // Expected Solution Toggle
  document.getElementById("useExpectedToggle").addEventListener("change", (e) => {
    document.getElementById("expectedInputContainer").classList.toggle("hidden", !e.target.checked);
  });

  // Quick Example Dropdown
  document.getElementById("quickExampleSelect").addEventListener("change", (e) => {
    const selected = state.examples.find((item) => item.id === e.target.value);
    if (selected) {
      loadExampleIntoCalculator(selected, { autoSolve: true, targetSection: "calculator" });
    }
  });

  // Calculator Buttons
  document.getElementById("calculateBtn").addEventListener("click", () => solveCurrentSystem());
  document.getElementById("randomBtn").addEventListener("click", generateRandomWellConditioned);
  document.getElementById("resetBtn").addEventListener("click", resetDefaultInputs);
  document.getElementById("clearBtn").addEventListener("click", clearInputs);

  // Quick-Solve Buttons on Steps & 3D Pages
  document.getElementById("stepsQuickSolveBtn")?.addEventListener("click", () => solveCurrentSystem({ fallbackToDefault: true }));
  document.getElementById("stepsEmptySolveBtn")?.addEventListener("click", () => solveCurrentSystem({ fallbackToDefault: true }));
  document.getElementById("vizQuickSolveBtn")?.addEventListener("click", () => solveCurrentSystem({ fallbackToDefault: true }));
  document.getElementById("vizEmptySolveBtn")?.addEventListener("click", () => solveCurrentSystem({ fallbackToDefault: true }));
  document.getElementById("vizPlotReportBtn")?.addEventListener("click", generateMatplotlibReport);

  setupStepFilterTabs();
  setup3DControls();
  buildMatrixInputs(3, DEFAULT_PRESETS[3]);
  checkApiHealth();
  fetchExamples();

  window.addEventListener("load", () => {
    renderMathInContainer(document.body);
  });
});
