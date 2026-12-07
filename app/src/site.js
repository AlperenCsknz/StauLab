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

})();
