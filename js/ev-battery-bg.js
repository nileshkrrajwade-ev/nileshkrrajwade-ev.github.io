/* ==========================================================================
   EV Hybrid Powertrain, Battery Node Grid & Charge/Discharge Cycle Animation
   ========================================================================== */
(function () {
  const bgCanvas = document.getElementById('ev-battery-canvas');
  const hudCanvas = document.getElementById('cycle-hud-canvas');

  // ------------------------------------------------------------------------
  // 1. FULL-PAGE AMBIENT EV / ELECTRO-THERMAL NETWORK CANVAS
  // ------------------------------------------------------------------------
  if (bgCanvas) {
    const ctx = bgCanvas.getContext('2d');
    let width = 0;
    let height = 0;
    let nodes = [];
    let pulses = [];
    const mouse = { x: -9999, y: -9999 };

    function resizeBg() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      bgCanvas.width = width * dpr;
      bgCanvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initNodes();
    }

    function initNodes() {
      nodes = [];
      pulses = [];
      const cols = Math.max(5, Math.floor(width / 210));
      const rows = Math.max(4, Math.floor(height / 180));
      const cellW = width / cols;
      const cellH = height / rows;

      for (let r = 0; r <= rows; r++) {
        for (let c = 0; c <= cols; c++) {
          const jitterX = (Math.sin(r * 7.3 + c * 3.1) * 0.25) * cellW;
          const jitterY = (Math.cos(c * 5.7 + r * 2.9) * 0.25) * cellH;
          nodes.push({
            x: c * cellW + jitterX,
            y: r * cellH + jitterY,
            type: (r + c) % 5 === 0 ? 'cell' : 'bus',
            phase: (r * 0.7 + c * 1.1) % (Math.PI * 2)
          });
        }
      }

      for (let i = 0; i < 18; i++) {
        const a = Math.floor(Math.random() * nodes.length);
        const b = Math.min(nodes.length - 1, a + (Math.random() > 0.5 ? 1 : cols + 1));
        pulses.push({
          from: a,
          to: b,
          t: Math.random(),
          speed: 0.004 + Math.random() * 0.005,
          charging: i % 3 === 0
        });
      }
    }

    window.addEventListener('mousemove', (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    });

    window.addEventListener('resize', resizeBg);
    resizeBg();

    let tick = 0;
    function drawBg() {
      tick += 0.02;
      ctx.clearRect(0, 0, width, height);

      // Subtle engineering grid
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.035)';
      ctx.lineWidth = 1;
      const step = 64;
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

      // Connect nearby nodes (HV bus & thermal conduction links)
      for (let i = 0; i < nodes.length; i++) {
        const n1 = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const n2 = nodes[j];
          const dx = n2.x - n1.x;
          const dy = n2.y - n1.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 245) {
            const alpha = (1 - dist / 245) * 0.14;
            ctx.strokeStyle = `rgba(0, 229, 255, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(n1.x, n1.y);
            ctx.lineTo(n2.x, n2.y);
            ctx.stroke();
          }
        }
      }

      // Draw battery cell icons & bus junctions
      for (const node of nodes) {
        const distMouse = Math.hypot(node.x - mouse.x, node.y - mouse.y);
        const boost = distMouse < 180 ? (1 - distMouse / 180) * 0.5 : 0;
        const glow = 0.25 + 0.15 * Math.sin(tick + node.phase) + boost;

        if (node.type === 'cell') {
          ctx.strokeStyle = `rgba(0, 229, 255, ${glow.toFixed(2)})`;
          ctx.strokeRect(node.x - 6, node.y - 9, 12, 18);
          ctx.fillStyle = `rgba(52, 211, 153, ${(glow * 0.7).toFixed(2)})`;
          ctx.fillRect(node.x - 3, node.y - 12, 6, 3);
        } else {
          ctx.fillStyle = `rgba(0, 229, 255, ${glow.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(node.x, node.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Flowing charge / discharge energy pulses
      for (const p of pulses) {
        p.t += p.speed;
        if (p.t >= 1) {
          p.t = 0;
          p.from = p.to;
          const next = p.from + (Math.random() > 0.5 ? 1 : -1);
          p.to = Math.max(0, Math.min(nodes.length - 1, next));
        }
        const a = nodes[p.from];
        const b = nodes[p.to];
        if (!a || !b) continue;
        const px = a.x + (b.x - a.x) * p.t;
        const py = a.y + (b.y - a.y) * p.t;

        ctx.fillStyle = p.charging ? 'rgba(52, 211, 153, 0.75)' : 'rgba(0, 229, 255, 0.75)';
        ctx.beginPath();
        ctx.arc(px, py, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }

      requestAnimationFrame(drawBg);
    }

    requestAnimationFrame(drawBg);
  }

  // ------------------------------------------------------------------------
  // 2. HERO LIVE CHARGE / DISCHARGE CYCLE & THERMAL TELEMETRY HUD
  // ------------------------------------------------------------------------
  if (hudCanvas) {
    const hctx = hudCanvas.getContext('2d');
    const modeEl = document.getElementById('hud-mode');
    const socEl = document.getElementById('hud-soc');
    const voltEl = document.getElementById('hud-volt');
    const crateEl = document.getElementById('hud-crate');
    const tempEl = document.getElementById('hud-temp');
    const regenLine = document.getElementById('regen-flow-line');
    const driveLine = document.getElementById('drive-flow-line');

    const historyV = [];
    const historyT = [];
    const maxPts = 96;
    let phase = 0;

    function resizeHud() {
      const rect = hudCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      hudCanvas.width = Math.max(240, rect.width) * dpr;
      hudCanvas.height = Math.max(100, rect.height) * dpr;
      hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    window.addEventListener('resize', resizeHud);
    resizeHud();

    function sampleCycle(t) {
      // Normalized cycle [0, 1):
      // 0.00 - 0.38: CC-CV Charge
      // 0.38 - 0.46: OCV Rest / Relaxation
      // 0.46 - 0.84: 2C / 3C Dynamic Discharge
      // 0.84 - 1.00: Regenerative Braking Pulse
      const p = t % 1;
      let soc = 0.5;
      let crate = 0;
      let mode = 'CC-CV CHARGE';
      let isCharge = true;

      if (p < 0.38) {
        const u = p / 0.38;
        soc = 0.18 + 0.77 * Math.pow(u, 0.85);
        crate = u < 0.75 ? 1.0 : 1.0 - (u - 0.75) * 3.2;
        mode = u < 0.75 ? 'CC CHARGE (1.0C)' : 'CV TAPER';
        isCharge = true;
      } else if (p < 0.46) {
        soc = 0.95;
        crate = 0.0;
        mode = 'OCV RELAXATION';
        isCharge = true;
      } else if (p < 0.84) {
        const u = (p - 0.46) / 0.38;
        soc = 0.95 - 0.80 * u;
        crate = -(1.5 + 1.2 * Math.sin(u * Math.PI * 3) * 0.5 + 0.5);
        mode = '2C-3C DISCHARGE';
        isCharge = false;
      } else {
        const u = (p - 0.84) / 0.16;
        soc = 0.15 + 0.03 * u;
        crate = 1.8 * Math.sin(u * Math.PI);
        mode = 'REGEN BRAKING';
        isCharge = true;
      }

      // 2-RC polarization + OCV curve approximation (3.0V - 4.2V per cell)
      const ocv = 3.18 + 0.92 * soc + 0.08 * Math.sin(soc * Math.PI);
      const rTotal = 0.042;
      const vt = Math.max(2.95, Math.min(4.22, ocv + crate * rTotal));
      // Thermal rise driven by I^2*R Joule heating + convective cooling
      const temp = 25.4 + 14.2 * Math.pow(Math.abs(crate) / 2.6, 1.35) + (isCharge ? 1.2 : 4.5) * (1 - soc * 0.4);

      return { soc, crate, vt, temp, mode, isCharge };
    }

    function drawHud() {
      phase += 0.0022;
      const sample = sampleCycle(phase);

      historyV.push(sample.vt);
      historyT.push(sample.temp);
      if (historyV.length > maxPts) historyV.shift();
      if (historyT.length > maxPts) historyT.shift();

      if (modeEl) modeEl.textContent = sample.mode;
      if (socEl) socEl.textContent = `${Math.round(sample.soc * 100)}%`;
      if (voltEl) voltEl.textContent = `${sample.vt.toFixed(2)} V`;
      if (crateEl) {
        const sign = sample.crate > 0.05 ? '+' : '';
        crateEl.textContent = `${sign}${sample.crate.toFixed(1)} C`;
      }
      if (tempEl) tempEl.textContent = `${sample.temp.toFixed(1)} °C`;

      if (regenLine && driveLine) {
        regenLine.style.opacity = sample.isCharge ? '0.95' : '0.2';
        driveLine.style.opacity = sample.isCharge ? '0.25' : '0.95';
      }

      const w = hudCanvas.clientWidth || 320;
      const h = hudCanvas.clientHeight || 118;
      hctx.clearRect(0, 0, w, h);

      // Horizontal voltage gridlines
      hctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
      hctx.lineWidth = 1;
      for (let i = 1; i <= 3; i++) {
        const y = (h / 4) * i;
        hctx.beginPath();
        hctx.moveTo(0, y);
        hctx.lineTo(w, y);
        hctx.stroke();
      }

      // Plot Terminal Voltage curve (Cyan)
      if (historyV.length > 1) {
        hctx.strokeStyle = '#00e5ff';
        hctx.lineWidth = 2;
        hctx.beginPath();
        historyV.forEach((v, idx) => {
          const x = (idx / (maxPts - 1)) * w;
          const norm = (v - 2.9) / (4.3 - 2.9);
          const y = h - Math.max(0.08, Math.min(0.92, norm)) * h;
          if (idx === 0) hctx.moveTo(x, y);
          else hctx.lineTo(x, y);
        });
        hctx.stroke();

        // Plot Thermal curve (Amber)
        hctx.strokeStyle = '#fbbf24';
        hctx.lineWidth = 1.6;
        hctx.beginPath();
        historyT.forEach((temp, idx) => {
          const x = (idx / (maxPts - 1)) * w;
          const norm = (temp - 22) / (46 - 22);
          const y = h - Math.max(0.08, Math.min(0.92, norm)) * h;
          if (idx === 0) hctx.moveTo(x, y);
          else hctx.lineTo(x, y);
        });
        hctx.stroke();
      }

      requestAnimationFrame(drawHud);
    }

    requestAnimationFrame(drawHud);
  }
})();
