/**
 * Interactive 3D & Animated Mathematical Canvas Engine for MatrixVision – Numerical Computing Lab
 * Zero external dependencies — supports desktop mouse, wheel, and mobile touch/pinch.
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

    const x1 = pt.x * cosY - pt.z * sinY;
    const z1 = pt.x * sinY + pt.z * cosY;

    const y2 = pt.y * cosX - z1 * sinX;
    const z2 = pt.y * sinX + z1 * cosX;

    const denom = Math.max(0.4, cam.distance + z2);
    const scale = (Math.min(width, height) * cam.zoom) / denom;

    return {
      x: width * 0.5 + x1 * scale,
      y: height * 0.54 - y2 * scale,
      depth: z2,
      scale,
    };
  }

  function setupHiDPICanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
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
    const activePointers = new Map();
    let lastPinchDist = null;
    cam.hoverYaw = 0;
    cam.hoverPitch = 0;
    cam.targetHoverYaw = 0;
    cam.targetHoverPitch = 0;

    canvas.addEventListener("pointerdown", (e) => {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      canvas.setPointerCapture?.(e.pointerId);
      if (onInteract) onInteract();
      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    });

    canvas.addEventListener("pointermove", (e) => {
      if (activePointers.size === 0) {
        if (e.pointerType !== "touch") {
          const rect = canvas.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            const nx = (e.clientX - rect.left) / rect.width - 0.5;
            const ny = (e.clientY - rect.top) / rect.height - 0.5;
            cam.targetHoverYaw = nx * Math.PI * 0.9;
            cam.targetHoverPitch = ny * 0.75;
          }
        }
        return;
      }

      if (!activePointers.has(e.pointerId)) return;
      const prev = activePointers.get(e.pointerId);
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 1) {
        cam.yaw += dx * 0.0085;
        cam.pitch = clamp(cam.pitch + dy * 0.0075, -1.25, 1.25);
      } else if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist !== null) {
          cam.zoom = clamp(cam.zoom + (dist - lastPinchDist) * 0.006, 0.75, 2.9);
        }
        lastPinchDist = dist;
      }
    });

    const releasePointer = (e) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) lastPinchDist = null;
    };
    canvas.addEventListener("pointerup", releasePointer);
    canvas.addEventListener("pointercancel", releasePointer);
    canvas.addEventListener("pointerleave", () => {
      cam.targetHoverYaw = 0;
      cam.targetHoverPitch = 0;
    });

    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        cam.zoom = clamp(cam.zoom - e.deltaY * 0.0012, 0.75, 2.9);
      },
      { passive: false }
    );
  }

  function getRenderCamera(cam) {
    return {
      yaw: cam.yaw + (cam.hoverYaw || 0),
      pitch: clamp(cam.pitch + (cam.hoverPitch || 0), -1.25, 1.25),
      distance: cam.distance,
      zoom: cam.zoom,
    };
  }

  function drawCuboid(ctx, cam, w, h, cx, cz, halfW, yBottom, yTop, palette) {
    const y0 = Math.min(yBottom, yTop);
    const y1 = Math.max(yBottom, yTop);

    const verts = [
      { x: cx - halfW, y: y0, z: cz - halfW },
      { x: cx + halfW, y: y0, z: cz - halfW },
      { x: cx + halfW, y: y0, z: cz + halfW },
      { x: cx - halfW, y: y0, z: cz + halfW },
      { x: cx - halfW, y: y1, z: cz - halfW },
      { x: cx + halfW, y: y1, z: cz - halfW },
      { x: cx + halfW, y: y1, z: cz + halfW },
      { x: cx - halfW, y: y1, z: cz + halfW },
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
   * 0. Animated Mathematical Matrix Background for Hero Section
   */
  function initMatrixBackdrop(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const glyphs = [
      "[ 4   1 ]",
      "[ 0  2.5 ]",
      "PA = LU",
      "LY = PB",
      "UX = Y",
      "det(A)",
      "l_21 = 0.5",
      "[ 1  0  0 ]",
      "||AX - B||",
      "u_kk != 0",
    ];

    const tokens = Array.from({ length: 18 }, (_, i) => ({
      text: glyphs[i % glyphs.length],
      x: (i * 0.137) % 1,
      y: (i * 0.213) % 1,
      speed: 0.015 + (i % 5) * 0.006,
      alpha: 0.12 + (i % 4) * 0.06,
      size: 12 + (i % 3) * 2,
    }));

    let last = performance.now();

    function draw(now) {
      const surface = setupHiDPICanvas(canvas);
      if (!surface) {
        if (!reducedMotion) requestAnimationFrame(draw);
        return;
      }
      const dt = Math.min(0.05, (now - last) * 0.001);
      last = now;

      const { ctx, width, height } = surface;
      ctx.clearRect(0, 0, width, height);

      // Subtle architectural grid
      ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
      ctx.lineWidth = 1;
      const step = 44;
      for (let x = 0; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Drifting mathematical expressions
      for (const tok of tokens) {
        if (!reducedMotion) {
          tok.y -= tok.speed * dt;
          if (tok.y < -0.08) tok.y = 1.08;
        }
        ctx.fillStyle = `rgba(125, 211, 252, ${tok.alpha})`;
        ctx.font = `600 ${tok.size}px "JetBrains Mono", monospace`;
        ctx.fillText(tok.text, tok.x * width, tok.y * height);
      }

      if (!reducedMotion) requestAnimationFrame(draw);
    }

    requestAnimationFrame(draw);
  }

  /**
   * 1. Home Hero 3D Animated PA = LU Lattice & Morphing Matrix Scene
   */
  function initHero3D(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const cam = { yaw: -0.65, pitch: 0.48, distance: 7.4, zoom: 1.88 };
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

    const start = performance.now();

    function frame(now) {
      const surface = setupHiDPICanvas(canvas);
      if (!surface) {
        requestAnimationFrame(frame);
        return;
      }
      const t = (now - start) * 0.001;
      const { ctx, width, height } = surface;

      ctx.clearRect(0, 0, width, height);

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

      ctx.strokeStyle = "rgba(56, 189, 248, 0.24)";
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
              top: "rgba(100, 116, 139, 0.35)",
              bottom: "rgba(71, 85, 105, 0.3)",
              front: "rgba(100, 116, 139, 0.25)",
              back: "rgba(71, 85, 105, 0.22)",
              right: "rgba(100, 116, 139, 0.24)",
              left: "rgba(71, 85, 105, 0.24)",
              stroke: "rgba(148, 163, 184, 0.35)",
            }
          : isPos
          ? {
              top: "rgba(56, 189, 248, 0.94)",
              bottom: "rgba(14, 116, 144, 0.9)",
              front: "rgba(37, 99, 235, 0.88)",
              back: "rgba(30, 64, 175, 0.86)",
              right: "rgba(6, 182, 212, 0.86)",
              left: "rgba(29, 78, 216, 0.88)",
              stroke: "rgba(224, 242, 254, 0.45)",
            }
          : {
              top: "rgba(251, 113, 133, 0.94)",
              bottom: "rgba(159, 18, 57, 0.9)",
              front: "rgba(244, 63, 94, 0.86)",
              back: "rgba(190, 18, 60, 0.86)",
              right: "rgba(249, 115, 22, 0.86)",
              left: "rgba(225, 29, 72, 0.88)",
              stroke: "rgba(255, 228, 230, 0.45)",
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

      ctx.fillStyle = "rgba(4, 9, 22, 0.78)";
      if (typeof ctx.roundRect === "function") {
        ctx.beginPath();
        ctx.roundRect(12, 12, 238, 30, 8);
        ctx.fill();
      } else {
        ctx.fillRect(12, 12, 238, 30);
      }
      ctx.fillStyle = "#bae6fd";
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
      this.mode = "playback";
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
        this._setHud(`Original Matrix A (${n}x${n})`);
      } else if (mode === "L") {
        this.targetMat = this.solution.L;
        this._setHud(`Lower Triangular Matrix L (${n}x${n})`);
      } else if (mode === "U") {
        this.targetMat = this.solution.U;
        this._setHud(`Upper Triangular Matrix U (${n}x${n})`);
      } else if (mode === "P") {
        this.targetMat = this.solution.P;
        this._setHud(`Permutation Matrix P (${n}x${n})`);
      } else {
        this._applyPlaybackStep(0);
      }
    }

    togglePlay() {
      this.playing = !this.playing;
      return this.playing;
    }

    zoomBy(delta) {
      this.cam.zoom = clamp(this.cam.zoom + delta, 0.75, 2.9);
    }

    resetCamera() {
      this.cam.yaw = -0.68;
      this.cam.pitch = 0.5;
      this.cam.distance = 8.2;
      this.cam.zoom = 1.95;
      this.cam.hoverYaw = 0;
      this.cam.hoverPitch = 0;
      this.cam.targetHoverYaw = 0;
      this.cam.targetHoverPitch = 0;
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
      this._setHud(`Step ${step.step_number}/${steps.length}: ${step.title}`);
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
        this.cam.hoverYaw = lerp(this.cam.hoverYaw || 0, this.cam.targetHoverYaw || 0, 0.12);
        this.cam.hoverPitch = lerp(this.cam.hoverPitch || 0, this.cam.targetHoverPitch || 0, 0.12);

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
      const viewCam = getRenderCamera(this.cam);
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

      ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
      ctx.lineWidth = 1;
      for (let k = 0; k <= n; k++) {
        const pos = -halfSpan + (k * (2 * halfSpan)) / n;
        const p1 = project3D({ x: pos, y: 0, z: -halfSpan }, viewCam, width, height);
        const p2 = project3D({ x: pos, y: 0, z: halfSpan }, viewCam, width, height);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        const p3 = project3D({ x: -halfSpan, y: 0, z: pos }, viewCam, width, height);
        const p4 = project3D({ x: halfSpan, y: 0, z: pos }, viewCam, width, height);
        ctx.beginPath();
        ctx.moveTo(p3.x, p3.y);
        ctx.lineTo(p4.x, p4.y);
        ctx.stroke();
      }

      const cells = [];
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const val = mat[i][j];
          const cx = (j - (n - 1) / 2) * spacing;
          const cz = (i - (n - 1) / 2) * spacing;
          const normH = (val / maxAbs) * 2.1;
          const p = project3D({ x: cx, y: normH * 0.5, z: cz }, viewCam, width, height);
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
              top: "rgba(100, 116, 139, 0.45)",
              bottom: "rgba(71, 85, 105, 0.38)",
              front: "rgba(100, 116, 139, 0.32)",
              back: "rgba(71, 85, 105, 0.3)",
              right: "rgba(100, 116, 139, 0.35)",
              left: "rgba(71, 85, 105, 0.35)",
              stroke: "rgba(148, 163, 184, 0.35)",
            }
          : isPos
          ? {
              top: "rgba(56, 189, 248, 0.95)",
              bottom: "rgba(14, 116, 144, 0.9)",
              front: "rgba(37, 99, 235, 0.9)",
              back: "rgba(30, 64, 175, 0.88)",
              right: "rgba(6, 182, 212, 0.88)",
              left: "rgba(29, 78, 216, 0.9)",
              stroke: "rgba(224, 242, 254, 0.42)",
            }
          : {
              top: "rgba(251, 113, 133, 0.95)",
              bottom: "rgba(159, 18, 57, 0.9)",
              front: "rgba(244, 63, 94, 0.9)",
              back: "rgba(190, 18, 60, 0.88)",
              right: "rgba(249, 115, 22, 0.88)",
              left: "rgba(225, 29, 72, 0.9)",
              stroke: "rgba(255, 228, 230, 0.42)",
            };

        drawCuboid(
          ctx,
          viewCam,
          width,
          height,
          c.cx,
          c.cz,
          barHalf,
          isPos ? 0 : -heightH,
          isPos ? heightH : 0,
          palette
        );

        if (n <= 4 || Math.abs(c.val) > 1e-3) {
          const topPt = project3D(
            { x: c.cx, y: isPos ? heightH + 0.16 : -heightH - 0.16, z: c.cz },
            viewCam,
            width,
            height
          );
          ctx.fillStyle = "#e2e8f0";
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
            ? `3D Intersection at X* = (${xStr}${n === 2 ? ", 0" : ""})`
            : `3D Subspace Slice (x1, x2, x3) at (${xStr})`;
      }
    }

    zoomBy(delta) {
      this.cam.zoom = clamp(this.cam.zoom + delta, 0.75, 2.9);
    }

    resetCamera() {
      this.cam.yaw = -0.72;
      this.cam.pitch = 0.42;
      this.cam.distance = 7.5;
      this.cam.zoom = 1.95;
      this.cam.hoverYaw = 0;
      this.cam.hoverPitch = 0;
      this.cam.targetHoverYaw = 0;
      this.cam.targetHoverPitch = 0;
      this.autoRotate = true;
      this.revealStart = performance.now();
    }

    _buildPlaneQuad(a, b, c, animScale) {
      const normLen = Math.hypot(a, b, c);
      if (normLen < 1e-12) return null;
      const nx = a / normLen;
      const ny = b / normLen;
      const nz = c / normLen;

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
        this.cam.hoverYaw = lerp(this.cam.hoverYaw || 0, this.cam.targetHoverYaw || 0, 0.12);
        this.cam.hoverPitch = lerp(this.cam.hoverPitch || 0, this.cam.targetHoverPitch || 0, 0.12);
        this._render(now);
      }
      requestAnimationFrame(this._loop);
    }

    _render(now) {
      const surface = setupHiDPICanvas(this.canvas);
      if (!surface) return;
      const { ctx, width, height } = surface;
      const viewCam = getRenderCamera(this.cam);
      ctx.clearRect(0, 0, width, height);

      const elapsed = (now - this.revealStart) * 0.001;
      const A = this.solution.A;
      const n = this.solution.dimension;
      const count = Math.min(3, n);

      const planeColors = [
        { fill: "rgba(59, 130, 246, 0.28)", stroke: "rgba(96, 165, 250, 0.9)" },
        { fill: "rgba(6, 182, 212, 0.26)", stroke: "rgba(56, 189, 248, 0.9)" },
        { fill: "rgba(245, 158, 11, 0.26)", stroke: "rgba(251, 191, 36, 0.9)" },
      ];

      const axisLen = 2.05;
      const axes = [
        { pt: { x: axisLen, y: 0, z: 0 }, label: "x1", color: "#60a5fa" },
        { pt: { x: 0, y: 0, z: axisLen }, label: "x2", color: "#38bdf8" },
        { pt: { x: 0, y: axisLen, z: 0 }, label: n === 2 ? "z" : "x3", color: "#fbbf24" },
      ];

      const origin = project3D({ x: 0, y: 0, z: 0 }, viewCam, width, height);
      for (const ax of axes) {
        const neg = project3D({ x: -ax.pt.x, y: -ax.pt.y, z: -ax.pt.z }, viewCam, width, height);
        const pos = project3D(ax.pt, viewCam, width, height);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.38)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(neg.x, neg.y);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();

        ctx.fillStyle = ax.color;
        ctx.font = "700 12px 'JetBrains Mono', monospace";
        ctx.fillText(ax.label, pos.x + 5, pos.y + 4);
      }

      const quads = [];
      for (let i = 0; i < count; i++) {
        const animT = clamp((elapsed - i * 0.28) * 1.4, 0.05, 1);
        const eased = 1 - Math.pow(1 - animT, 3);
        const a = A[i][0];
        const b = A[i][1];
        const c = n >= 3 ? A[i][2] : 0;
        const pts = this._buildPlaneQuad(a, b, c, eased);
        if (!pts) continue;
        const projPts = pts.map((p) => project3D(p, viewCam, width, height));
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

      const pulse = 7 + Math.sin(elapsed * 4.2) * 2.5;
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, pulse + 6, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(origin.x, origin.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = "#38bdf8";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();

      const solPreview = this.solution.X
        .slice(0, 3)
        .map((v) => Number(v.toFixed(2)))
        .join(", ");
      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 11px 'JetBrains Mono', monospace";
      ctx.fillText(`X* = (${solPreview})`, origin.x + 12, origin.y - 10);
    }
  }

  function init3DCardTilt() {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const selectors = ".feature-card, .example-card, .kpi-card";
    document.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const card = e.target.closest?.(selectors);
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      const rx = (-py * 4.5).toFixed(2);
      const ry = (px * 4.5).toFixed(2);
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
    initMatrixBackdrop,
    initHero3D,
    LU3DMatrixStage,
    LU3DPlanesStage,
    init3DCardTilt,
  };
})();
