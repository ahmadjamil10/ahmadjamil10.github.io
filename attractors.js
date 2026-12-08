// Shared strange-attractor particle-swarm renderer.
// Each page calls createAttractor(canvasId, config) with its own equations,
// projection, palette and params. The plumbing below is identical for all.
(function (global) {
  function hex2rgb(h) {
    h = h.replace('#', '');
    return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
  }

  global.createAttractor = function (canvasId, cfg) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const p = cfg.params;
    const dt = p.dt, N = p.N, warmup = p.warmup, seedStart = p.seedStart;
    let NUM_DOTS = p.dots, TRAIL_LEN = p.trail;
    const spread = p.spread;
    const stepH = p.stepH, padFrac = p.pad, rStep = p.rStep, colorScale = p.colorScale;
    const span = p.span || 14000;
    const deriv = cfg.deriv, project = cfg.project;
    const palette = cfg.palette.map(hex2rgb);
    const maxFps = Math.max(1, Math.min(60, cfg.maxFps || 60));
    const frameInterval = 1000 / maxFps;

    const dotColor = (offset) => {
      const t = (((performance.now() / span + offset) % 1) + 1) % 1 * palette.length;
      const i = Math.floor(t), f = t - i;
      const c0 = palette[i % palette.length], c1 = palette[(i + 1) % palette.length];
      const mix = n => Math.round(c0[n] + (c1[n] - c0[n]) * f);
      return `rgb(${mix(0)}, ${mix(1)}, ${mix(2)})`;
    };

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const pts3d = [];
    let x = p.x0, y = p.y0, z = p.z0;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < N; i++) {
      const d = deriv(x, y, z);
      x += d[0] * dt; y += d[1] * dt; z += d[2] * dt;
      pts3d.push([x, y, z]);
      if (i > warmup) {
        const pr = project(x, y, z);
        if (pr[0] < minX) minX = pr[0]; if (pr[0] > maxX) maxX = pr[0];
        if (pr[1] < minY) minY = pr[1]; if (pr[1] > maxY) maxY = pr[1];
      }
    }

    const createDots = count => Array.from({ length: count }, (_, idx) => {
      const seedIdx = Math.floor((idx / count) * (N - seedStart)) + seedStart;
      const s = pts3d[seedIdx];
      return {
        x: s[0] + ((idx % 7) - 3) * spread,
        y: s[1] + ((idx % 9) - 4) * spread,
        z: s[2] + ((idx % 5) - 2) * spread,
        trail: [],
        colorOffset: (idx / count) * colorScale,
        r: 0.95 + (idx % 3) * rStep,
        alpha: 0.58 + (idx % 5) * 0.08
      };
    });
    let dots = createDots(NUM_DOTS);
    const updateQuality = () => {
      const mobileQuality = cfg.mobileQuality;
      if (!mobileQuality) return;
      const quality = window.matchMedia('(max-width: 760px)').matches ? mobileQuality : p;
      if (NUM_DOTS === quality.dots && TRAIL_LEN === quality.trail) return;
      NUM_DOTS = quality.dots;
      TRAIL_LEN = quality.trail;
      dots = createDots(NUM_DOTS);
      frameCount = 0;
    };

    let dpr, W, H, tx, ty, scale, raf, frameCount = 0, lastFrameTime = 0;
    const toScreen = (px, py, pz) => {
      const pr = project(px, py, pz);
      return [(pr[0] - minX) * scale + tx, H - ((pr[1] - minY) * scale + ty)];
    };

    function build() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      if (!W || !H) return;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const pad = Math.min(W, H) * padFrac;
      scale = Math.min((W - pad * 2) / (maxX - minX), (H - pad * 2) / (maxY - minY));
      const contentWidth = (maxX - minX) * scale;
      tx = p.alignX === 'right'
        ? W - pad - contentWidth
        : p.alignX === 'left'
          ? pad
          : pad + ((W - pad * 2) - contentWidth) / 2;
      ty = pad + ((H - pad * 2) - (maxY - minY) * scale) / 2;
    }

    function stepDot(d, recordTrail) {
      if (recordTrail) {
        d.trail.push([d.x, d.y, d.z]);
        if (d.trail.length > TRAIL_LEN) d.trail.shift();
      }
      const dd = deriv(d.x, d.y, d.z);
      d.x += dd[0] * stepH; d.y += dd[1] * stepH; d.z += dd[2] * stepH;
    }

    function drawDots(advance) {
      const recordTrail = advance && (frameCount % 3 === 0);
      for (const d of dots) {
        if (advance) stepDot(d, recordTrail);
        const col = dotColor(d.colorOffset);
        if (d.trail.length > 1) {
          ctx.strokeStyle = col;
          ctx.lineWidth = Math.max(0.7, d.r * 0.75);
          for (let i = 0; i < d.trail.length - 1; i++) {
            const a = toScreen(d.trail[i][0], d.trail[i][1], d.trail[i][2]);
            const b = toScreen(d.trail[i+1][0], d.trail[i+1][1], d.trail[i+1][2]);
            ctx.globalAlpha = ((i + 1) / d.trail.length) * 0.18;
            ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
          }
          const lp = d.trail[d.trail.length - 1];
          const last = toScreen(lp[0], lp[1], lp[2]);
          const curr = toScreen(d.x, d.y, d.z);
          ctx.globalAlpha = 0.16;
          ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(curr[0], curr[1]); ctx.stroke();
        }
        const ps = toScreen(d.x, d.y, d.z);
        ctx.fillStyle = col; ctx.globalAlpha = d.alpha;
        ctx.beginPath(); ctx.arc(ps[0], ps[1], d.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1; frameCount++;
    }

    function frame(now) {
      if (now - lastFrameTime >= frameInterval) {
        ctx.clearRect(0, 0, W, H);
        drawDots(true);
        lastFrameTime = now;
      }
      raf = requestAnimationFrame(frame);
    }

    function start() {
      cancelAnimationFrame(raf);
      updateQuality();
      build();
      if (!W || !H) return;
      if (reduce) { ctx.clearRect(0, 0, W, H); drawDots(false); return; }
      lastFrameTime = 0;
      raf = requestAnimationFrame(frame);
    }

    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(start, 150); });
    if (window.ResizeObserver) new ResizeObserver(() => start()).observe(canvas);
    start();
  };
})(window);
