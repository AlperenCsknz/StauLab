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

  /* ---------- DecryptedText (React Bits davranışının düz JS hâli) ---------- */
  const CHARS = '01{}[]<>/\\#$%&*+=;:!?_ABCDEFXYZabcdefxyz';
  document.querySelectorAll('.decrypt').forEach(el => {
    const text = el.dataset.text;
    el.setAttribute('aria-label', text);
    el.textContent = '';
    const cells = [...text].map(c => {
      const s = document.createElement('span');
      s.className = 'ch'; s.textContent = c; s.setAttribute('aria-hidden', 'true');
      el.appendChild(s);
      return { s, c };
    });
    // Her harfin genişliğini em cinsinden kilitle: karıştırırken satır kaymasın
    const lock = () => {
      cells.forEach(o => { o.s.style.width = ''; o.s.textContent = o.c; o.s.classList.remove('enc'); });
      const fs = parseFloat(getComputedStyle(el).fontSize);
      cells.forEach(o => { o.s.style.width = (o.s.getBoundingClientRect().width / fs) + 'em'; });
    };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(lock);
    let timer = null;
    const run = () => {
      if (timer || reduce) return;
      let tick = 0;
      const scrambleTicks = 8;
      timer = setInterval(() => {
        tick++;
        const revealed = Math.max(0, tick - scrambleTicks);
        cells.forEach((o, i) => {
          if (o.c === ' ' || i < revealed) { o.s.textContent = o.c; o.s.classList.remove('enc'); }
          else { o.s.textContent = CHARS[Math.random() * CHARS.length | 0]; o.s.classList.add('enc'); }
        });
        if (revealed >= cells.length) { clearInterval(timer); timer = null; }
      }, 45);
    };
    el.addEventListener('pointerenter', run);
    el.addEventListener('click', run);
    setTimeout(run, 1400); // giriş animasyonundan sonra bir kez göster
  });

  /* ---------- Circuit Flash harita ---------- */
  const hero = document.querySelector('.hero');
  const canvas = document.getElementById('map');
  const ctx = canvas.getContext('2d');
  const M = window.MAP;
  const bits = new Uint8Array(M.cols * M.rows);
  for (let i = 0; i < M.hex.length; i++) {
    const v = parseInt(M.hex[i], 16);
    for (let b = 0; b < 4; b++) { const k = i * 4 + b; if (k < bits.length) bits[k] = (v >> (3 - b)) & 1; }
  }
  const isLand = (lat, lon) => {
    const r = Math.round((M.lat0 - lat) / M.step), c = Math.round((lon + 180) / M.step);
    if (r < 0 || r >= M.rows) return false;
    return bits[r * M.cols + ((c % M.cols) + M.cols) % M.cols] === 1;
  };
  const CITIES = [
    ['Ankara', 39.93, 32.85], ['Londra', 51.5, -0.12], ['Berlin', 52.52, 13.4],
    ['Paris', 48.85, 2.35], ['Madrid', 40.42, -3.7], ['Roma', 41.9, 12.5], ['Moskova', 55.75, 37.6],
    ['Bakü', 40.4, 49.87], ['Dubai', 25.2, 55.27], ['Riyad', 24.7, 46.7], ['Kahire', 30.04, 31.24],
    ['Lagos', 6.5, 3.4], ['New York', 40.7, -74], ['Toronto', 43.65, -79.38], ['Mumbai', 19.07, 72.88],
    ['Nairobi', -1.29, 36.82], ['São Paulo', -23.55, -46.63]
  ];

  let W, H, cell, scale, ox, oy, cols, rows, land = [], energy, dpr;
  const project = (lat, lon) => [ox + lon * scale, oy - lat * scale];
  const layout = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = hero.clientWidth; H = hero.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mobile = W < 760;
    cell = mobile ? 7 : 9;
    scale = Math.max(W / 360, H / 128);               // haritayı kaplayacak ölçek (px / derece)
    const focusLon = 32, focusX = mobile ? W * 0.5 : W * 0.7;
    ox = focusX - focusLon * scale;
    oy = (mobile ? H * 0.36 : H * 0.5) + 30 * scale;  // 30°K enlemi ekranın odak hizasına
    cols = Math.ceil(W / cell); rows = Math.ceil(H / cell);
    land = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * cell + cell / 2, y = r * cell + cell / 2;
      const lon = (x - ox) / scale, lat = (oy - y) / scale;
      if (lat < 82 && lat > -58 && isLand(lat, ((lon + 540) % 360) - 180)) land.push(r * cols + c);
    }
    energy = new Float32Array(cols * rows);
  };
  layout();
  addEventListener('resize', layout);

  const pos = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  let pointerIn = false;
  const home = () => project(39.93, 32.85);
  [pos.x, pos.y] = home(); aim.x = pos.x; aim.y = pos.y;
  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    aim.x = e.clientX - r.left; aim.y = e.clientY - r.top; pointerIn = true;
  });
  hero.addEventListener('pointerleave', () => { pointerIn = false; });
  const ripples = [];
  hero.addEventListener('pointerdown', e => {
    if (e.target.closest('a,button')) return;
    const r = hero.getBoundingClientRect();
    ripples.push({ x: e.clientX - r.left, y: e.clientY - r.top, t0: performance.now() });
  });

  let visible = true;
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(hero);
  const pad3 = n => String(Math.max(0, Math.round(n))).padStart(3, '0');
  const label = (txt, x, y, strong) => {
    ctx.font = '500 11px "Geist Mono", ui-monospace, monospace';
    const w = ctx.measureText(txt).width + 12;
    ctx.fillStyle = 'rgba(24,24,24,.75)'; ctx.fillRect(x, y - 15, w, 20);
    ctx.strokeStyle = strong ? 'rgba(180,151,224,.9)' : 'rgba(165,164,164,.55)'; ctx.lineWidth = 1;
    ctx.strokeRect(x + .5, y - 14.5, w - 1, 19);
    ctx.fillStyle = strong ? '#F4F3F6' : 'rgba(220,219,222,.9)';
    ctx.fillText(txt, x + 6, y - 1);
    return w;
  };

  const frame = now => {
    requestAnimationFrame(frame);
    if (!visible) return;
    // Hedef: imleci yumuşakça takip eder; imleç yoksa Ankara çevresinde gezinir
    if (!pointerIn) {
      const [hx, hy] = home();
      aim.x = hx + Math.cos(now / 2600) * 40; aim.y = hy + Math.sin(now / 1900) * 26;
    }
    const k = reduce ? 1 : 0.14;
    pos.x += (aim.x - pos.x) * k; pos.y += (aim.y - pos.y) * k;

    // Rastgele devre çakmaları (yatay kısa şeritler)
    if (!reduce) {
      for (let n = 0; n < 10; n++) {
        const i = land[Math.random() * land.length | 0];
        const len = 1 + (Math.random() * 5 | 0);
        for (let j = 0; j < len; j++) if (i + j < energy.length) energy[i + j] = Math.max(energy[i + j], 1 - j * 0.12);
      }
    }
    // Tıklama dalgası
    for (let q = ripples.length - 1; q >= 0; q--) {
      const rp = ripples[q], p = (now - rp.t0) / 900;
      if (p >= 1) { ripples.splice(q, 1); continue; }
      rp.r = 8 + p * 230; rp.a = 1 - p;
    }

    ctx.clearRect(0, 0, W, H);
    // Arka ızgara
    ctx.strokeStyle = 'rgba(165,164,164,.05)'; ctx.lineWidth = 1;
    const g = cell * 12;
    ctx.beginPath();
    for (let x = 0; x < W; x += g) { ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, H); }
    for (let y = 0; y < H; y += g) { ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); }
    ctx.stroke();

    // Nokta matrisi
    const bw = Math.max(2, cell * 0.42), bh = cell * 0.78, hr = 140;
    for (const i of land) {
      const c = i % cols, r = (i / cols) | 0;
      const x = c * cell + cell / 2, y = r * cell + cell / 2;
      let e = energy[i]; energy[i] *= 0.93;
      const d = Math.hypot(x - pos.x, y - pos.y);
      if (d < hr) e = Math.max(e, (1 - d / hr) * 0.75);
      for (const rp of ripples) {
        const dd = Math.abs(Math.hypot(x - rp.x, y - rp.y) - rp.r);
        if (dd < 14) e = Math.max(e, (1 - dd / 14) * rp.a);
      }
      if (e > 0.55) ctx.fillStyle = `rgba(244,243,246,${0.35 + e * 0.6})`;
      else if (e > 0.12) ctx.fillStyle = `rgba(180,151,224,${0.3 + e})`;
      else ctx.fillStyle = 'rgba(165,164,164,.2)';
      ctx.fillRect(x - bw / 2, y - bh / 2, bw, bh);
    }
    // Tıklama halkası çerçevesi
    for (const rp of ripples) {
      ctx.strokeStyle = `rgba(180,151,224,${rp.a * 0.8})`;
      const s = rp.r * 0.5;
      ctx.strokeRect(rp.x - s, rp.y - s, s * 2, s * 2);
    }

    // İzlenen noktalar, ışınlar ve koordinatlar
    const pts = CITIES.map(([n, la, lo]) => { const [x, y] = project(la, lo); return { n, x, y }; })
      .filter(p => p.x > 10 && p.x < W - 10 && p.y > 70 && p.y < H - 10);
    ctx.lineWidth = 1;
    for (const p of pts) {
      ctx.strokeStyle = 'rgba(165,164,164,.32)';
      ctx.beginPath(); ctx.moveTo(pos.x, pos.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    let nearest = null, nd = 1e9;
    pts.forEach(p => { const d = Math.hypot(p.x - pos.x, p.y - pos.y); p.d = d; if (d < nd) { nd = d; nearest = p; } });
    pts.forEach((p, i) => {
      const near = p === nearest && nd < 160;
      const s = near ? 18 : 12;
      if (near) { ctx.fillStyle = 'rgba(77,47,110,.55)'; ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s); }
      ctx.strokeStyle = near ? 'rgba(244,243,246,.95)' : 'rgba(220,219,222,.75)';
      ctx.strokeRect(p.x - s / 2 + .5, p.y - s / 2 + .5, s, s);
      if (near || (i % 3 === 0 && p.d > 90)) label(`X ${pad3(p.x)} Y ${pad3(p.y)}`, p.x + s / 2 + 6, p.y - s / 2, near);
    });
    // Sektör kutuları: hedefin batısı ve doğusu
    const sector = (list, name) => {
      if (list.length < 2) return;
      const xs = list.map(p => p.x), ys = list.map(p => p.y);
      const x0 = Math.min(...xs) - 16, y0 = Math.min(...ys) - 16, x1 = Math.max(...xs) + 16, y1 = Math.max(...ys) + 16;
      ctx.strokeStyle = 'rgba(165,164,164,.3)'; ctx.strokeRect(x0 + .5, y0 + .5, x1 - x0, y1 - y0);
      label(name, x0, y1 + 20, false);
    };
    sector(pts.filter(p => p.x < pos.x - 60 && Math.hypot(p.x - pos.x, p.y - pos.y) < 420), 'SEKTÖR B');
    sector(pts.filter(p => p.x > pos.x + 60 && Math.hypot(p.x - pos.x, p.y - pos.y) < 420), 'SEKTÖR D');

    // Hedef kutusu
    const tw = 44, th = 26;
    ctx.fillStyle = 'rgba(77,47,110,.35)'; ctx.fillRect(pos.x - tw / 2, pos.y - th / 2, tw, th);
    ctx.strokeStyle = '#B497E0'; ctx.lineWidth = 1.2; ctx.strokeRect(pos.x - tw / 2 + .5, pos.y - th / 2 + .5, tw, th);
    ctx.fillStyle = '#F4F3F6';
    for (let j = 0; j < 4; j++) ctx.fillRect(pos.x + tw / 2 + 4 + j * 7, pos.y - 3, 4, 6);
    label('HEDEF', pos.x - tw / 2, pos.y - th / 2 - 6, true);
    // Sayaç
    label(`${pts.length} NOKTA İZLENİYOR`, W < 760 ? 16 : W - 190, 100, false);
  };
  requestAnimationFrame(frame);
})();
