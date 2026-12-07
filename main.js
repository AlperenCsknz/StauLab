(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;
  document.getElementById('yr').textContent = new Date().getFullYear();

  // Chromium: SVG kırılma filtresini cam yüzeylere uygula
  if (/Chrome\//.test(navigator.userAgent) && CSS.supports('backdrop-filter', 'url(#x)')) {
    document.documentElement.classList.add('refract');
  }

  /* ---------- İmleç ışığı + cam yansıması ---------- */
  const light = document.querySelector('.cursor-light');
  let mx = innerWidth / 2, my = innerHeight / 3;
  if (finePointer) {
    addEventListener('pointermove', e => {
      mx = e.clientX; my = e.clientY;
      document.body.classList.add('has-pointer');
      light.style.setProperty('--cx', mx + 'px');
      light.style.setProperty('--cy', my + 'px');
      const g = e.target.closest && e.target.closest('.glass');
      if (g) {
        const r = g.getBoundingClientRect();
        g.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        g.style.setProperty('--my', (e.clientY - r.top) + 'px');
      }
    }, { passive: true });
  }

  /* ---------- Mıknatıslı butonlar ---------- */
  if (finePointer && !reduce) {
    document.querySelectorAll('.magnetic').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.25;
        const y = (e.clientY - r.top - r.height / 2) * 0.35;
        el.style.transform = `translate(${x}px,${y}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  /* ---------- Eğilen kartlar ---------- */
  if (finePointer && !reduce) {
    document.querySelectorAll('.tilt').forEach(card => {
      const glare = document.createElement('div');
      glare.className = 'glare';
      card.appendChild(glare);
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.style.transform = `perspective(900px) rotateX(${(0.5 - py) * 8}deg) rotateY(${(px - 0.5) * 10}deg) translateY(-4px)`;
        card.style.setProperty('--gx', px * 100 + '%');
        card.style.setProperty('--gy', py * 100 + '%');
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

  /* ---------- Menü ---------- */
  const nav = document.querySelector('.nav');
  const btn = document.getElementById('menuBtn');
  const links = document.getElementById('navLinks');
  const setMenu = open => {
    links.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open);
    btn.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç');
  };
  btn.addEventListener('click', () => setMenu(!links.classList.contains('open')));
  links.addEventListener('click', e => { if (e.target.tagName === 'A') setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && links.classList.contains('open')) { setMenu(false); btn.focus(); } });
  addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 40), { passive: true });

  // Aktif bölüm vurgusu
  const navA = [...links.querySelectorAll('a')];
  const io = new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) navA.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  navA.forEach(a => { const s = document.querySelector(a.getAttribute('href')); if (s) io.observe(s); });

  /* ---------- Dünya ---------- */
  const canvas = document.getElementById('globe');
  const ctx = canvas.getContext('2d');
  const raw = window.LAND.split(',').map(Number);
  const D = Math.PI / 180;
  const toVec = (lat, lon) => [Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D), Math.cos(lat * D) * Math.cos(lon * D)];
  const pts = [];
  for (let i = 0; i < raw.length; i += 2) {
    const lat = raw[i], lon = raw[i + 1];
    pts.push({ v: toVec(lat, lon), tr: lat > 35.8 && lat < 42.1 && lon > 26 && lon < 44.8 });
  }
  const home = [39.93, 32.85]; // Ankara
  const cities = [[51.5, -0.12], [40.7, -74], [52.5, 13.4], [25.2, 55.3], [35.7, 139.7], [48.85, 2.35], [-23.5, -46.6], [1.35, 103.8], [55.75, 37.6]];
  const arcs = cities.map((c, i) => ({ a: toVec(...home), b: toVec(...c), t: Math.random(), speed: 0.0025 + (i % 3) * 0.0012 }));

  let W, H, R, dpr;
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = Math.min(W, H) * 0.4;
  };
  resize();
  addEventListener('resize', resize);

  let yaw = -0.6, pitch = 0.35, vYaw = reduce ? 0 : 0.0018, tPitch = 0.35;
  let dragging = false, lastX = 0, lastY = 0, hover = null;

  canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('pointercancel', () => { dragging = false; });
  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    hover = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (dragging) {
      vYaw = (e.clientX - lastX) * 0.004;
      tPitch = Math.max(-1, Math.min(1, tPitch + (e.clientY - lastY) * 0.004));
      lastX = e.clientX; lastY = e.clientY;
    }
  });
  canvas.addEventListener('pointerleave', () => { hover = null; });

  // Tüm sayfadaki imleç dünyayı hafifçe eğer
  const proj = (v, cy, sy, cp, sp) => {
    const x = v[0] * cy + v[2] * sy, z0 = -v[0] * sy + v[2] * cy;
    const y = v[1] * cp - z0 * sp, z = v[1] * sp + z0 * cp;
    return [W / 2 + x * R, H / 2 - y * R, z];
  };
  const slerp = (a, b, t) => {
    const d = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), s = Math.sin(d);
    const k1 = Math.sin((1 - t) * d) / s, k2 = Math.sin(t * d) / s;
    const lift = 1 + Math.sin(t * Math.PI) * d * 0.14;
    return [(a[0] * k1 + b[0] * k2) * lift, (a[1] * k1 + b[1] * k2) * lift, (a[2] * k1 + b[2] * k2) * lift];
  };

  let visible = true;
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(canvas);

  const frame = () => {
    requestAnimationFrame(frame);
    if (!visible) return;
    if (!dragging) vYaw += ((reduce ? 0 : 0.0018) - vYaw) * 0.03;
    yaw += vYaw;
    const mouseTilt = finePointer && !reduce ? ((my / innerHeight) - 0.5) * 0.35 : 0;
    const mouseYaw = finePointer && !reduce ? ((mx / innerWidth) - 0.5) * 0.25 : 0;
    pitch += (tPitch + mouseTilt - pitch) * 0.06;
    const cy = Math.cos(yaw + mouseYaw), sy = Math.sin(yaw + mouseYaw), cp = Math.cos(pitch), sp = Math.sin(pitch);

    ctx.clearRect(0, 0, W, H);

    // Atmosfer
    const g = ctx.createRadialGradient(W / 2, H / 2, R * 0.85, W / 2, H / 2, R * 1.24);
    g.addColorStop(0, 'rgba(120,170,255,0.16)'); g.addColorStop(1, 'rgba(120,170,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(W / 2, H / 2, R * 1.24, 0, 7); ctx.fill();
    const body = ctx.createRadialGradient(W / 2 - R * .35, H / 2 - R * .4, R * .1, W / 2, H / 2, R);
    body.addColorStop(0, 'rgba(40,60,130,0.55)'); body.addColorStop(1, 'rgba(8,12,32,0.9)');
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(W / 2, H / 2, R, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(155,231,255,0.25)'; ctx.lineWidth = 1; ctx.stroke();

    // Noktalar
    const hr = R * 0.32;
    for (const p of pts) {
      const [x, y, z] = proj(p.v, cy, sy, cp, sp);
      if (z < -0.05) continue;
      let s = 0.6 + z * 1.1, a = 0.18 + z * 0.62;
      let col = p.tr ? '195,181,255' : '155,231,255';
      if (hover) {
        const dx = x - hover.x, dy = y - hover.y, d = Math.hypot(dx, dy);
        if (d < hr) {
          const k = 1 - d / hr;
          s += k * 2.2; a = Math.min(1, a + k * 0.7);
          if (k > 0.45) col = '255,255,255';
        }
      }
      if (p.tr) { s += 0.6; a = Math.min(1, a + 0.25); }
      ctx.fillStyle = `rgba(${col},${a})`;
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
    }

    // Ankara'dan çıkan yaylar
    for (const arc of arcs) {
      arc.t += reduce ? 0 : arc.speed;
      if (arc.t > 1.4) arc.t = 0;
      const head = Math.min(arc.t, 1), tail = Math.max(0, arc.t - 0.4);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= 24; i++) {
        const t = tail + (head - tail) * (i / 24);
        const [x, y, z] = proj(slerp(arc.a, arc.b, t), cy, sy, cp, sp);
        if (z < -0.02) { started = false; continue; }
        started ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        started = true;
      }
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, 'rgba(155,231,255,0.85)'); grad.addColorStop(1, 'rgba(195,181,255,0.85)');
      ctx.strokeStyle = grad; ctx.lineWidth = 1.4; ctx.stroke();
      if (arc.t <= 1) {
        const [x, y, z] = proj(slerp(arc.a, arc.b, head), cy, sy, cp, sp);
        if (z > 0) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); }
      }
    }
    // Ankara işareti
    const [hx, hy, hz] = proj(toVec(...home), cy, sy, cp, sp);
    if (hz > 0) {
      const pulse = reduce ? 0.5 : (performance.now() / 1400) % 1;
      ctx.strokeStyle = `rgba(195,181,255,${1 - pulse})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(hx, hy, 4 + pulse * 16, 0, 7); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx, hy, 3.2, 0, 7); ctx.fill();
    }

    // Cam küre parlaması
    const sh = ctx.createRadialGradient(W / 2 - R * .45, H / 2 - R * .55, 0, W / 2 - R * .45, H / 2 - R * .55, R * .9);
    sh.addColorStop(0, 'rgba(255,255,255,0.13)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(W / 2, H / 2, R, 0, 7); ctx.fill();
  };
  frame();
})();
