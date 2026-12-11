/**
 * Frontend controller for Numerical Analysis of Linear Systems Using LU Decomposition
 */

const CLOUD_API_ORIGIN = "https://maths-project-three.vercel.app";

const state = {
  size: 3,
  examples: [],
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
    // If local server stopped/restarted, transparently fall back to deployed Vercel API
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

const DEFAULT_3X3 = {
  A: [
    [3, -0.1, -0.2],
    [0.1, 7, -0.3],
    [0.3, -0.2, 10],
  ],
  B: [7.85, -19.3, 71.4],
  expected: [3, -2.5, 7],
};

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
      // Fallback leaves raw LaTeX cleanly visible
    }
  }
}

function setActiveSection(sectionId) {
  document.querySelectorAll(".page-section").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `section-${sectionId}`);
  });
  document.querySelectorAll(".nav-link").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.section === sectionId);
  });

  // Close mobile sidebar if open
  document.getElementById("sidebar")?.classList.remove("open");
  document.getElementById("sidebarBackdrop")?.classList.remove("open");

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
  container.innerHTML = `<span class="control-label">Expected X:</span>`;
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
  const loader = document.getElementById("calcLoader");
  const btn = document.getElementById("calculateBtn");
  loader.classList.toggle("hidden", !isLoading);
  btn.disabled = isLoading;
}

function generateRandomWellConditioned() {
  clearError();
  const n = state.size;
  // Generate diagonally dominant matrix A with exact integer solution X_true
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

function clearInputs() {
  clearError();
  document.querySelectorAll(".matrix-cell-input").forEach((input) => {
    input.classList.remove("invalid-cell");
    input.value = "";
  });
  document.getElementById("resultsContainer").classList.add("hidden");
}

function renderResults(payload) {
  const { solution, analysis } = payload;

  document.getElementById("resultsContainer").classList.remove("hidden");

  // Solution chips
  const chipsEl = document.getElementById("finalSolutionBadges");
  chipsEl.innerHTML = solution.X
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
  condBadge.className = "badge";
  if (analysis.conditioning_label === "Well-Conditioned") condBadge.classList.add("good");
  else if (analysis.conditioning_label === "Moderately Conditioned") condBadge.classList.add("warn");
  else condBadge.classList.add("bad");

  // Identity Verification
  document.getElementById("identityFormulaBadge").textContent = solution.pivoting_used
    ? "PA = LU (Row Pivoting Active)"
    : "A = LU (No Pivoting)";
  document.getElementById("identityEquationBlock").innerHTML = `$$${solution.latex.factorization_identity}$$`;

  const matrices = [
    { label: "Original Matrix A", tex: `A = ${solution.latex.A}` },
    { label: "Lower Triangular Matrix L", tex: `L = ${solution.latex.L}` },
    { label: "Upper Triangular Matrix U", tex: `U = ${solution.latex.U}` },
  ];
  if (solution.pivoting_used) {
    matrices.push({ label: "Permutation Matrix P", tex: `P = ${solution.latex.P}` });
  }
  matrices.push({ label: "Permuted RHS (PB)", tex: `PB = ${solution.latex.PB}` });
  matrices.push({ label: "Intermediate Vector Y", tex: `Y = ${solution.latex.Y}` });

  const matricesGrid = document.getElementById("matricesDisplayGrid");
  matricesGrid.innerHTML = matrices
    .map(
      (m) => `
      <div class="matrix-box">
        <div class="matrix-box-title">${m.label}</div>
        <div>$$${m.tex}$$</div>
      </div>`
    )
    .join("");

  // Step-by-step Decomposition
  const decompList = document.getElementById("decompositionStepsList");
  decompList.innerHTML = solution.decomposition_steps
    .map(
      (step) => `
      <div class="step-card ${step.stage}">
        <div class="step-card-header">
          <span class="step-badge">Step ${step.step_number}</span>
          <strong>${step.title}</strong>
        </div>
        <p class="muted">${step.description}</p>
        <div class="step-math-scroll">$$${step.latex}$$</div>
      </div>`
    )
    .join("");

  // Forward Substitution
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

  // Backward Substitution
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

  // Numerical Error Analysis
  document.getElementById("comparisonSourceBadge").textContent = `Ref: ${analysis.primary_comparison_source}`;
  document.getElementById("refColHeader").textContent =
    analysis.expected_comparison ? "Expected Solution" : "NumPy Reference";

  const metricsHtml = [
    { label: "Residual Norm ||AX - B||_2", val: fmtSci(analysis.residual_l2) },
    { label: "Factorization ||PA - LU||_F", val: fmtSci(analysis.factorization_error_fro) },
    { label: "Absolute Error (L2)", val: fmtSci(analysis.absolute_error_l2) },
    { label: "Relative Error (L2)", val: fmtSci(analysis.relative_error_l2) },
    { label: "Est. Significant Digits", val: `${analysis.estimated_significant_digits} digits` },
  ]
    .map((m) => `<div class="mini-stat"><span>${m.label}</span><strong>${m.val}</strong></div>`)
    .join("");
  document.getElementById("analysisMetricsGrid").innerHTML = metricsHtml;

  const activeComp = analysis.expected_comparison || analysis.numpy_reference;
  const tbody = document.querySelector("#errorComparisonTable tbody");
  tbody.innerHTML = solution.X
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

  // Update interactive 3D Matrix & Planes stages
  if (state.matrix3dStage) state.matrix3dStage.setData(solution);
  if (state.planes3dStage) state.planes3dStage.setData(solution);

  renderMathInContainer(document.getElementById("resultsContainer"));
}

async function solveCurrentSystem() {
  clearError();
  let inputs;
  try {
    inputs = readMatrixInputs();
  } catch (err) {
    showError(err.message);
    return;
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
        include_plots: false,
      }),
    });

    const data = await readJsonSafe(response);
    if (!response.ok) {
      throw new Error(data.detail || `Unable to solve the linear system (HTTP ${response.status}).`);
    }
    renderResults(data);
    checkApiHealth();
  } catch (err) {
    const rawMsg = err?.message || "";
    const friendlyMsg =
      rawMsg === "Failed to fetch" || err instanceof TypeError
        ? "Unable to reach the solver backend. Please verify your internet connection or restart the local server."
        : rawMsg || "Network or calculation error occurred.";
    showError(friendlyMsg);
    document.getElementById("resultsContainer").classList.add("hidden");
  } finally {
    setLoading(false);
  }
}

function formatMatrixPreview(A, B) {
  return A.map((row, idx) => {
    const coeffs = row.map((v) => String(v).padStart(5)).join(" ");
    return `[ ${coeffs}  | ${String(B[idx]).padStart(5)} ]`;
  }).join("\n");
}

function loadExampleIntoCalculator(example, autoSolve = true) {
  buildMatrixInputs(example.size, {
    A: example.A,
    B: example.B,
    expected: example.expected_solution,
  });
  document.getElementById("useExpectedToggle").checked = true;
  document.getElementById("expectedInputContainer").classList.remove("hidden");
  setActiveSection("calculator");
  if (autoSolve) {
    solveCurrentSystem();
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
      card.className = "example-card";
      card.innerHTML = `
        <div>
          <div class="example-meta">
            <span class="pill-tag">${ex.size}&times;${ex.size} &bull; ${ex.difficulty}</span>
            <span class="badge ${ex.pivoting_expected ? "warn" : "good"}">
              ${ex.pivoting_expected ? "Pivoting Required" : "No Pivoting"}
            </span>
          </div>
          <h3>${ex.title}</h3>
          <p class="muted">${ex.description}</p>
          <pre class="example-preview">${formatMatrixPreview(ex.A, ex.B)}</pre>
          <p class="muted"><strong>Expected X:</strong> [${ex.expected_solution.join(", ")}]</p>
        </div>
        <button class="btn btn-primary mt-sm" type="button">Load &amp; Solve in Calculator</button>
      `;
      card.querySelector("button").addEventListener("click", () => loadExampleIntoCalculator(ex, true));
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
      txt.textContent = "Solver API Online";
    } else {
      throw new Error("Offline");
    }
  } catch (_) {
    dot.classList.add("offline");
    txt.textContent = "Solver API Offline";
  }
}

function setupStepTabs() {
  const tabs = document.querySelectorAll(".step-tab[data-step-tab]");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.stepTab;
      tabs.forEach((t) => t.classList.toggle("active", t === tab));
      document.getElementById("stepGroupDecomp").classList.toggle("hidden", target !== "all" && target !== "decomp");
      document.getElementById("stepGroupForward").classList.toggle("hidden", target !== "all" && target !== "forward");
      document.getElementById("stepGroupBackward").classList.toggle("hidden", target !== "all" && target !== "backward");
    });
  });
}

function setup3DControls() {
  if (!window.LU3D) return;
  window.LU3D.initHero3D("hero3dCanvas");
  window.LU3D.init3DCardTilt();

  state.matrix3dStage = new window.LU3D.LU3DMatrixStage("calc3dMatrixCanvas", "calc3dMatrixHud");
  state.planes3dStage = new window.LU3D.LU3DPlanesStage("calc3dPlanesCanvas", "calc3dPlanesHud");

  const modeBtns = document.querySelectorAll(".step-tab[data-3d-mode]");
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

  document.getElementById("reset3dCamBtn")?.addEventListener("click", () => {
    state.matrix3dStage?.resetCamera();
    state.planes3dStage?.resetCamera();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  // Navigation listeners
  document.querySelectorAll(".nav-link").forEach((btn) => {
    btn.addEventListener("click", () => setActiveSection(btn.dataset.section));
  });
  document.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => setActiveSection(btn.dataset.nav));
  });

  // Mobile menu toggle
  document.getElementById("menuToggle")?.addEventListener("click", () => {
    document.getElementById("sidebar")?.classList.toggle("open");
    document.getElementById("sidebarBackdrop")?.classList.toggle("open");
  });
  document.getElementById("sidebarBackdrop")?.addEventListener("click", () => {
    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("sidebarBackdrop")?.classList.remove("open");
  });

  // Matrix size buttons
  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      clearError();
      const newSize = Number(btn.dataset.size);
      buildMatrixInputs(newSize, newSize === 3 ? DEFAULT_3X3 : null);
    });
  });

  // Expected solution toggle
  document.getElementById("useExpectedToggle").addEventListener("change", (e) => {
    document.getElementById("expectedInputContainer").classList.toggle("hidden", !e.target.checked);
  });

  // Quick example selector
  document.getElementById("quickExampleSelect").addEventListener("change", (e) => {
    const selected = state.examples.find((item) => item.id === e.target.value);
    if (selected) {
      loadExampleIntoCalculator(selected, true);
    }
  });

  // Action buttons
  document.getElementById("calculateBtn").addEventListener("click", solveCurrentSystem);
  document.getElementById("randomBtn").addEventListener("click", generateRandomWellConditioned);
  document.getElementById("clearBtn").addEventListener("click", clearInputs);

  setupStepTabs();
  setup3DControls();
  buildMatrixInputs(3, DEFAULT_3X3);
  checkApiHealth();
  fetchExamples();

  // Trigger KaTeX rendering once deferred scripts finish
  window.addEventListener("load", () => {
    renderMathInContainer(document.body);
  });
});
