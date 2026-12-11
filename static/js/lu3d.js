/**
 * Pure-JS Interactive 3D Mathematical Animation Engine for LU Decomposition
 * Zero external dependencies — works seamlessly offline, on localhost, and on Vercel.
 */

(function () {
  "use strict";

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function project3D(pt, cam, width, height) {
    const cosY = Math.cos(cam.yaw);
    const sinY = Math.sin(cam.yaw);
    const cosX = Math.cos(cam.pitch);
    const sinX = Math.sin(cam.pitch);

    // Rotate around Y (azimuth)
    const x1 = pt.x * cosY - pt.z * sinY;
    const z1 = pt.x * sinY + pt.z * cosY;

    // Rotate around X (elevation)
    const y2 = pt.y * cosX - z1 * sinX;
    const z2 = pt.y * sinX + z1 * cosX;

    const dist = cam.distance;
    const denom = Math.max(0.4, dist + z2);
    const scale = (Math.min(width, height) * cam.zoom) / denom;

    return {
      x: width * 0.5 + x1 * scale,
      y: height * 0.52 - y2 * scale,
      depth: z2,
      scale,
    };
  }

  function setupHiDPICanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    // Skip hidden canvases (display: none) to avoid runaway DPR resizing
    if (rect.width < 10 || rect.height < 10) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, width: w, height: h };
  }

  function attachOrbitControls(canvas, cam, onInteract) {
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    canvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
      if (onInteract) onInteract();
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      cam.yaw += dx * 0.0085;
      cam.pitch = clamp(cam.pitch + dy * 0.0075, -1.25, 1.25);
    });

    const stopDrag = () => {
      dragging = false;
    };
    canvas.addEventListener("pointerup", stopDrag);
    canvas.addEventListener("pointercancel", stopDrag);

    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        cam.zoom = clamp(cam.zoom - e.deltaY * 0.0012, 0.75, 2.8);
      },
      { passive: false }
    );
  }

  function drawCuboid(ctx, cam, w, h, cx, cz, halfW, yBottom, yTop, palette) {
    const y0 = Math.min(yBottom, yTop);
    const y1 = Math.max(yBottom, yTop);

    const verts = [
      { x: cx - halfW, y: y0, z: cz - halfW }, // 0: back-left-bottom
      { x: cx + halfW, y: y0, z: cz - halfW }, // 1: back-right-bottom
      { x: cx + halfW, y: y0, z: cz + halfW }, // 2: front-right-bottom
      { x: cx - halfW, y: y0, z: cz + halfW }, // 3: front-left-bottom
      { x: cx - halfW, y: y1, z: cz - halfW }, // 4: back-left-top
      { x: cx + halfW, y: y1, z: cz - halfW }, // 5: back-right-top
      { x: cx + halfW, y: y1, z: cz + halfW }, // 6: front-right-top
      { x: cx - halfW, y: y1, z: cz + halfW }, // 7: front-left-top
    ];

    const proj = verts.map((v) => project3D(v, cam, w, h));

    const faces = [
      { idx: [4, 5, 6, 7], color: palette.top },
      { idx: [0, 3, 2, 1], color: palette.bottom },
      { idx: [3, 2, 6, 7], color: palette.front },
      { idx: [0, 1, 5, 4], color: palette.back },
      { idx: [1, 2, 6, 5], color: palette.right },
      { idx: [0, 3, 7, 4], color: palette.left },
    ];

    // Sort faces back-to-front by average depth
    faces.sort((a, b) => {
      const da = a.idx.reduce((s, k) => s + proj[k].depth, 0) / 4;
      const db = b.idx.reduce((s, k) => s + proj[k].depth, 0) / 4;
      return db - da;
    });

    for (const face of faces) {
      ctx.beginPath();
      face.idx.forEach((vIdx, pos) => {
        const p = proj[vIdx];
        if (pos === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.fillStyle = face.color;
      ctx.fill();
      ctx.strokeStyle = palette.stroke;
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
  }

  /**
   * 1. Home Hero 3D Animated PA = LU Lattice & Morphing Matrix Scene
   */
  function initHero3D(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const cam = { yaw: -0.65, pitch: 0.48, distance: 7.4, zoom: 1.85 };
    let pointerOffset = { x: 0, y: 0 };

    canvas.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      pointerOffset.x = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 0.45;
      pointerOffset.y = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 0.3;
    });
    canvas.addEventListener("pointerleave", () => {
      pointerOffset.x = 0;
      pointerOffset.y = 0;
    });

    const matA = [
      [1.8, 0.8, 0.5],
      [0.9, 2.1, -0.7],
      [0.4, -0.9, 2.3],
    ];
    const matL = [
      [1.0, 0.0, 0.0],
      [0.5, 1.0, 0.0],
      [0.22, -0.58, 1.0],
    ];
    const matU = [
      [1.8, 0.8, 0.5],
      [0.0, 1.7, -0.95],
      [0.0, 0.0, 1.65],
    ];

    let start = performance.now();

    function frame(now) {
      const surface = setupHiDPICanvas(canvas);
      if (!surface) {
        requestAnimationFrame(frame);
        return;
      }
      const t = (now - start) * 0.001;
      const { ctx, width, height } = surface;

      ctx.clearRect(0, 0, width, height);

      // Cycle smoothly every 9 seconds: A -> L -> U
      const cycle = (t % 9) / 3;
      const stage = Math.floor(cycle);
      const frac = cycle - stage;
      const smoothFrac = frac * frac * (3 - 2 * frac);

      const mats = [matA, matL, matU];
      const labels = ["Matrix A", "Lower Triangular L", "Upper Triangular U"];
      const mFrom = mats[stage % 3];
      const mTo = mats[(stage + 1) % 3];
      const blend = frac > 0.68 ? (smoothFrac - 0.68) / 0.32 : 0;
      const activeLabel = blend > 0.5 ? labels[(stage + 1) % 3] : labels[stage % 3];

      const viewCam = {
        yaw: cam.yaw + t * 0.34 + pointerOffset.x,
        pitch: cam.pitch + Math.sin(t * 0.5) * 0.08 + pointerOffset.y,
        distance: cam.distance,
        zoom: cam.zoom,
      };

      // Base translucent grid
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = 1;
      for (let g = -1.8; g <= 1.81; g += 0.9) {
        const p1 = project3D({ x: g, y: 0, z: -1.8 }, viewCam, width, height);
        const p2 = project3D({ x: g, y: 0, z: 1.8 }, viewCam, width, height);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        const p3 = project3D({ x: -1.8, y: 0, z: g }, viewCam, width, height);
        const p4 = project3D({ x: 1.8, y: 0, z: g }, viewCam, width, height);
        ctx.beginPath();
        ctx.moveTo(p3.x, p3.y);
        ctx.lineTo(p4.x, p4.y);
        ctx.stroke();
      }

      // Draw 3x3 3D prisms sorted back-to-front
      const cells = [];
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          const val = lerp(mFrom[i][j], mTo[i][j], clamp(blend, 0, 1));
          const cx = (j - 1) * 1.15;
          const cz = (i - 1) * 1.15;
          const centerProj = project3D({ x: cx, y: val * 0.4, z: cz }, viewCam, width, height);
          cells.push({ i, j, val, cx, cz, depth: centerProj.depth });
        }
      }
      cells.sort((a, b) => b.depth - a.depth);

      for (const c of cells) {
        const hVal = Math.max(0.06, Math.abs(c.val) * 0.85);
        const isPos = c.val >= 0;
        const isZero = Math.abs(c.val) < 0.03;

        const palette = isZero
          ? {
              top: "rgba(148, 163, 184, 0.35)",
              bottom: "rgba(100, 116, 139, 0.3)",
              front: "rgba(148, 163, 184, 0.25)",
              back: "rgba(100, 116, 139, 0.2)",
              right: "rgba(148, 163, 184, 0.22)",
              left: "rgba(100, 116, 139, 0.22)",
              stroke: "rgba(226, 232, 240, 0.35)",
            }
          : isPos
          ? {
              top: "rgba(56, 189, 248, 0.92)",
              bottom: "rgba(14, 116, 144, 0.9)",
              front: "rgba(37, 99, 235, 0.85)",
              back: "rgba(30, 64, 175, 0.85)",
              right: "rgba(13, 148, 136, 0.86)",
              left: "rgba(29, 78, 216, 0.88)",
              stroke: "rgba(255, 255, 255, 0.5)",
            }
          : {
              top: "rgba(251, 191, 36, 0.92)",
              bottom: "rgba(180, 83, 9, 0.9)",
              front: "rgba(245, 158, 11, 0.86)",
              back: "rgba(217, 119, 6, 0.85)",
              right: "rgba(234, 88, 12, 0.86)",
              left: "rgba(245, 158, 11, 0.88)",
              stroke: "rgba(255, 255, 255, 0.5)",
            };

        drawCuboid(
          ctx,
          viewCam,
          width,
          height,
          c.cx,
          c.cz,
          0.38,
          isPos ? 0 : -hVal,
          isPos ? hVal : 0,
          palette
        );
      }

      // Stage label chip inside canvas
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      if (typeof ctx.roundRect === "function") {
        ctx.beginPath();
        ctx.roundRect(12, 12, 238, 30, 8);
        ctx.fill();
      } else {
        ctx.fillRect(12, 12, 238, 30);
      }
      ctx.fillStyle = "#e0f2fe";
      ctx.font = "600 12px Inter, sans-serif";
      ctx.fillText(`3D Live Morph: ${activeLabel}`, 22, 31);

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  /**
   * 2. Interactive 3D Matrix Extrusion & LU Decomposition Step Playback
   */
  class LU3DMatrixStage {
    constructor(canvasId, hudId) {
      this.canvas = document.getElementById(canvasId);
      this.hud = document.getElementById(hudId);
      if (!this.canvas) return;

      this.cam = { yaw: -0.68, pitch: 0.5, distance: 8.2, zoom: 1.95 };
      this.autoRotate = true;
      this.mode = "playback"; // 'A' | 'L' | 'U' | 'P' | 'playback'
      this.playing = true;
      this.solution = null;

      this.currentMat = null;
      this.targetMat = null;
      this.stepIndex = 0;
      this.lastStepSwitch = performance.now();

      attachOrbitControls(this.canvas, this.cam, () => {
        this.autoRotate = false;
      });

      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    setData(solution) {
      this.solution = solution;
      this.stepIndex = 0;
      this.lastStepSwitch = performance.now();
      this.setMode(this.mode);
    }

    setMode(mode) {
      this.mode = mode;
      if (!this.solution) return;

      const n = this.solution.dimension;
      if (!this.currentMat || this.currentMat.length !== n) {
        this.currentMat = this.solution.A.map((r) => [...r]);
      }

      if (mode === "A") {
        this.targetMat = this.solution.A;
        this._setHud(`Viewing Original Matrix A (${n}x${n})`);
      } else if (mode === "L") {
        this.targetMat = this.solution.L;
        this._setHud(`Viewing Lower Triangular Matrix L (${n}x${n})`);
      } else if (mode === "U") {
        this.targetMat = this.solution.U;
        this._setHud(`Viewing Upper Triangular Matrix U (${n}x${n})`);
      } else if (mode === "P") {
        this.targetMat = this.solution.P;
        this._setHud(`Viewing Permutation Matrix P (${n}x${n})`);
      } else {
        this._applyPlaybackStep(0);
      }
    }

    togglePlay() {
      this.playing = !this.playing;
      return this.playing;
    }

    resetCamera() {
      this.cam = { yaw: -0.68, pitch: 0.5, distance: 8.2, zoom: 1.95 };
      this.autoRotate = true;
    }

    _setHud(text) {
      if (this.hud) this.hud.textContent = text;
    }

    _applyPlaybackStep(idx) {
      if (!this.solution) return;
      const steps = this.solution.decomposition_steps || [];
      if (steps.length === 0) {
        this.targetMat = this.solution.U;
        return;
      }
      const step = steps[idx % steps.length];
      this.targetMat = step.matrix_u || this.solution.U;
      this._setHud(`3D Playback — Step ${step.step_number}/${steps.length}: ${step.title}`);
    }

    _loop(now) {
      if (!this.canvas) return;
      if (this.solution && this.targetMat) {
        if (this.mode === "playback" && this.playing) {
          const steps = this.solution.decomposition_steps || [];
          if (steps.length > 1 && now - this.lastStepSwitch > 2200) {
            this.stepIndex = (this.stepIndex + 1) % steps.length;
            this.lastStepSwitch = now;
            this._applyPlaybackStep(this.stepIndex);
          }
        }

        if (this.autoRotate) {
          this.cam.yaw += 0.0045;
        }

        // Smooth interpolation towards targetMat
        const n = this.solution.dimension;
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            this.currentMat[i][j] = lerp(this.currentMat[i][j], this.targetMat[i][j], 0.12);
          }
        }

        this._render();
      }
      requestAnimationFrame(this._loop);
    }

    _render() {
      const surface = setupHiDPICanvas(this.canvas);
      if (!surface) return;
      const { ctx, width, height } = surface;
      ctx.clearRect(0, 0, width, height);

      const n = this.solution.dimension;
      const mat = this.currentMat;
      let maxAbs = 1e-6;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          maxAbs = Math.max(maxAbs, Math.abs(mat[i][j]));
        }
      }

      const spacing = n <= 3 ? 1.15 : n === 4 ? 0.95 : 0.8;
      const halfSpan = ((n - 1) * spacing) / 2 + 0.65;

      // Ground z=0 grid
      ctx.strokeStyle = "rgba(100, 116, 139, 0.25)";
      ctx.lineWidth = 1;
      for (let k = 0; k <= n; k++) {
        const pos = -halfSpan + (k * (2 * halfSpan)) / n;
        const p1 = project3D({ x: pos, y: 0, z: -halfSpan }, this.cam, width, height);
        const p2 = project3D({ x: pos, y: 0, z: halfSpan }, this.cam, width, height);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        const p3 = project3D({ x: -halfSpan, y: 0, z: pos }, this.cam, width, height);
        const p4 = project3D({ x: halfSpan, y: 0, z: pos }, this.cam, width, height);
        ctx.beginPath();
        ctx.moveTo(p3.x, p3.y);
        ctx.lineTo(p4.x, p4.y);
        ctx.stroke();
      }

      // Sort bars back-to-front
      const cells = [];
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const val = mat[i][j];
          const cx = (j - (n - 1) / 2) * spacing;
          const cz = (i - (n - 1) / 2) * spacing;
          const normH = (val / maxAbs) * 2.1;
          const p = project3D({ x: cx, y: normH * 0.5, z: cz }, this.cam, width, height);
          cells.push({ i, j, val, normH, cx, cz, depth: p.depth });
        }
      }
      cells.sort((a, b) => b.depth - a.depth);

      const barHalf = spacing * 0.34;
      for (const c of cells) {
        const isZero = Math.abs(c.val) < 1e-6;
        const isPos = c.val >= 0;
        const heightH = isZero ? 0.04 : Math.max(0.06, Math.abs(c.normH));

        const palette = isZero
          ? {
              top: "rgba(203, 213, 225, 0.75)",
              bottom: "rgba(148, 163, 184, 0.65)",
              front: "rgba(203, 213, 225, 0.55)",
              back: "rgba(148, 163, 184, 0.55)",
              right: "rgba(148, 163, 184, 0.6)",
              left: "rgba(203, 213, 225, 0.6)",
              stroke: "rgba(100, 116, 139, 0.45)",
            }
          : isPos
          ? {
              top: "rgba(59, 130, 246, 0.95)",
              bottom: "rgba(30, 64, 175, 0.9)",
              front: "rgba(37, 99, 235, 0.88)",
              back: "rgba(29, 78, 216, 0.86)",
              right: "rgba(13, 148, 136, 0.86)",
              left: "rgba(30, 64, 175, 0.88)",
              stroke: "rgba(15, 23, 42, 0.38)",
            }
          : {
              top: "rgba(244, 63, 94, 0.94)",
              bottom: "rgba(159, 18, 57, 0.9)",
              front: "rgba(225, 29, 72, 0.88)",
              back: "rgba(190, 18, 60, 0.86)",
              right: "rgba(234, 88, 12, 0.86)",
              left: "rgba(190, 18, 60, 0.88)",
              stroke: "rgba(15, 23, 42, 0.38)",
            };

        drawCuboid(
          ctx,
          this.cam,
          width,
          height,
          c.cx,
          c.cz,
          barHalf,
          isPos ? 0 : -heightH,
          isPos ? heightH : 0,
          palette
        );

        // Draw crisp value label atop significant bars
        if (n <= 4 || Math.abs(c.val) > 1e-3) {
          const topPt = project3D(
            { x: c.cx, y: isPos ? heightH + 0.14 : -heightH - 0.14, z: c.cz },
            this.cam,
            width,
            height
          );
          ctx.fillStyle = "#0f172a";
          ctx.font = "600 10px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          const label = Math.abs(c.val) < 1e-6 ? "0" : Number(c.val.toFixed(2)).toString();
          ctx.fillText(label, topPt.x, topPt.y);
        }
      }
    }
  }

  /**
   * 3. Interactive 3D Linear System Planes & Solution Intersection Animator
   */
  class LU3DPlanesStage {
    constructor(canvasId, hudId) {
      this.canvas = document.getElementById(canvasId);
      this.hud = document.getElementById(hudId);
      if (!this.canvas) return;

      this.cam = { yaw: -0.72, pitch: 0.42, distance: 7.5, zoom: 1.95 };
      this.autoRotate = true;
      this.solution = null;
      this.revealStart = performance.now();

      attachOrbitControls(this.canvas, this.cam, () => {
        this.autoRotate = false;
      });

      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    setData(solution) {
      this.solution = solution;
      this.revealStart = performance.now();
      const n = solution.dimension;
      if (this.hud) {
        const xStr = solution.X.slice(0, 3).map((v) => Number(v.toFixed(3))).join(", ");
        this.hud.textContent =
          n <= 3
            ? `3D Intersection at X = (${xStr}${n === 2 ? ", 0" : ""})`
            : `3D Subspace Slice (x1, x2, x3) at (${xStr}) with x4..x${n} fixed`;
      }
    }

    resetCamera() {
      this.cam = { yaw: -0.72, pitch: 0.42, distance: 7.5, zoom: 1.95 };
      this.autoRotate = true;
      this.revealStart = performance.now();
    }

    _buildPlaneQuad(a, b, c, animScale) {
      // Plane equation in local coordinates centered at solution (0,0,0): a*u + b*v + c*w = 0
      // (since X is shifted to origin, a*dx1 + b*dx2 + c*dx3 = 0)
      const normLen = Math.hypot(a, b, c);
      if (normLen < 1e-12) return null;
      const nx = a / normLen;
      const ny = b / normLen;
      const nz = c / normLen;

      // Pick non-collinear helper vector to build orthonormal basis (u, v) on plane
      const ref = Math.abs(nx) < 0.8 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
      const ux = ny * ref.z - nz * ref.y;
      const uy = nz * ref.x - nx * ref.z;
      const uz = nx * ref.y - ny * ref.x;
      const uLen = Math.hypot(ux, uy, uz) || 1;
      const u = { x: ux / uLen, y: uy / uLen, z: uz / uLen };
      const v = {
        x: ny * u.z - nz * u.y,
        y: nz * u.x - nx * u.z,
        z: nx * u.y - ny * u.x,
      };

      const r = 1.65 * animScale;
      return [
        { x: (-u.x - v.x) * r, y: (-u.z - v.z) * r, z: (-u.y - v.y) * r },
        { x: (u.x - v.x) * r, y: (u.z - v.z) * r, z: (u.y - v.y) * r },
        { x: (u.x + v.x) * r, y: (u.z + v.z) * r, z: (u.y + v.y) * r },
        { x: (-u.x + v.x) * r, y: (-u.z + v.z) * r, z: (-u.y + v.y) * r },
      ];
    }

    _loop(now) {
      if (!this.canvas) return;
      if (this.solution) {
        if (this.autoRotate) {
          this.cam.yaw += 0.005;
        }
        this._render(now);
      }
      requestAnimationFrame(this._loop);
    }

    _render(now) {
      const surface = setupHiDPICanvas(this.canvas);
      if (!surface) return;
      const { ctx, width, height } = surface;
      ctx.clearRect(0, 0, width, height);

      const elapsed = (now - this.revealStart) * 0.001;
      const A = this.solution.A;
      const n = this.solution.dimension;
      const count = Math.min(3, n);

      const planeColors = [
        { fill: "rgba(37, 99, 235, 0.28)", stroke: "rgba(29, 78, 216, 0.85)" },
        { fill: "rgba(13, 148, 136, 0.28)", stroke: "rgba(15, 118, 110, 0.85)" },
        { fill: "rgba(217, 119, 6, 0.28)", stroke: "rgba(180, 83, 9, 0.85)" },
      ];

      // Draw centered axes around the solution point
      const axisLen = 2.05;
      const axes = [
        { pt: { x: axisLen, y: 0, z: 0 }, label: "x1", color: "#2563eb" },
        { pt: { x: 0, y: 0, z: axisLen }, label: "x2", color: "#0d9488" },
        { pt: { x: 0, y: axisLen, z: 0 }, label: n === 2 ? "z" : "x3", color: "#d97706" },
      ];

      const origin = project3D({ x: 0, y: 0, z: 0 }, this.cam, width, height);
      for (const ax of axes) {
        const neg = project3D({ x: -ax.pt.x, y: -ax.pt.y, z: -ax.pt.z }, this.cam, width, height);
        const pos = project3D(ax.pt, this.cam, width, height);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(neg.x, neg.y);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();

        ctx.fillStyle = ax.color;
        ctx.font = "700 12px 'JetBrains Mono', monospace";
        ctx.fillText(ax.label, pos.x + 4, pos.y + 4);
      }

      // Build and depth-sort planes
      const quads = [];
      for (let i = 0; i < count; i++) {
        const animT = clamp((elapsed - i * 0.28) * 1.4, 0.05, 1);
        const eased = 1 - Math.pow(1 - animT, 3);
        const a = A[i][0];
        const b = A[i][1];
        const c = n >= 3 ? A[i][2] : 0;
        const pts = this._buildPlaneQuad(a, b, c, eased);
        if (!pts) continue;
        const projPts = pts.map((p) => project3D(p, this.cam, width, height));
        const avgDepth = projPts.reduce((s, p) => s + p.depth, 0) / 4;
        quads.push({ i, projPts, avgDepth, style: planeColors[i] });
      }
      quads.sort((a, b) => b.avgDepth - a.avgDepth);

      for (const q of quads) {
        ctx.beginPath();
        q.projPts.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
        ctx.fillStyle = q.style.fill;
        ctx.fill();
        ctx.strokeStyle = q.style.stroke;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Pulsing 3D beacon at exact intersection solution X
      const pulse = 7 + Math.sin(elapsed * 4.2) * 2.5;
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, pulse + 5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(220, 38, 38, 0.22)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(origin.x, origin.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = "#dc2626";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();

      const solPreview = this.solution.X
        .slice(0, 3)
        .map((v) => Number(v.toFixed(2)))
        .join(", ");
      ctx.fillStyle = "#0f172a";
      ctx.font = "700 11px 'JetBrains Mono', monospace";
      ctx.fillText(`X* = (${solPreview})`, origin.x + 12, origin.y - 10);
    }
  }

  /**
   * 4. Subtle 3D CSS Perspective Card Tilt Across Project Cards
   */
  function init3DCardTilt() {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const selectors = ".stat-card, .example-card, .app-card, .metric-card, .quick-tile";
    document.addEventListener("pointermove", (e) => {
      const card = e.target.closest?.(selectors);
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      const rx = (-py * 6).toFixed(2);
      const ry = (px * 6).toFixed(2);
      card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-2px)`;
    });

    document.addEventListener(
      "pointerleave",
      (e) => {
        const card = e.target.closest?.(selectors);
        if (card) card.style.transform = "";
      },
      true
    );
  }

  window.LU3D = {
    initHero3D,
    LU3DMatrixStage,
    LU3DPlanesStage,
    init3DCardTilt,
  };
})();
