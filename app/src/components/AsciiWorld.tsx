import { useEffect, useRef } from 'react';
import { MAP } from '../land';

/**
 * ASCII dünya haritası, "Circuit Flash" tarzı:
 * kod karakterlerinden oluşan nokta matrisi, imleci takip eden HEDEF kutusu,
 * şehirlere giden ışınlar, canlı koordinatlar ve tıklayınca yayılan sinyal dalgası.
 * Animasyon tamamen ref + canvas üzerinde döner; React yeniden render etmez.
 */

const CITIES: [string, number, number][] = [
  ['Ankara', 39.93, 32.85], ['Londra', 51.5, -0.12], ['Berlin', 52.52, 13.4], ['Paris', 48.85, 2.35],
  ['Madrid', 40.42, -3.7], ['Roma', 41.9, 12.5], ['Moskova', 55.75, 37.6], ['Bakü', 40.4, 49.87],
  ['Dubai', 25.2, 55.27], ['Riyad', 24.7, 46.7], ['Kahire', 30.04, 31.24], ['Lagos', 6.5, 3.4],
  ['New York', 40.7, -74], ['Toronto', 43.65, -79.38], ['Mumbai', 19.07, 72.88], ['Nairobi', -1.29, 36.82],
  ['São Paulo', -23.55, -46.63]
];
const HOME: [number, number] = [39.93, 32.85];
const BASE = '.:-=+*01';          // sakin hücreler
const HOT = '#%@&01{}<>/$';       // çakan hücreler
const MONO = '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

const bits = (() => {
  const out = new Uint8Array(MAP.cols * MAP.rows);
  for (let i = 0; i < MAP.hex.length; i++) {
    const v = parseInt(MAP.hex[i], 16);
    for (let b = 0; b < 4; b++) {
      const k = i * 4 + b;
      if (k < out.length) out[k] = (v >> (3 - b)) & 1;
    }
  }
  return out;
})();
const isLand = (lat: number, lon: number) => {
  const r = Math.round((MAP.lat0 - lat) / MAP.step);
  const c = Math.round((lon + 180) / MAP.step);
  if (r < 0 || r >= MAP.rows) return false;
  return bits[r * MAP.cols + (((c % MAP.cols) + MAP.cols) % MAP.cols)] === 1;
};

export default function AsciiWorld() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const hero = canvas.closest('.hero') as HTMLElement;
    const ctx = canvas.getContext('2d')!;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    let W = 0, H = 0, cw = 8, ch = 13, scale = 1, ox = 0, oy = 0, cols = 0, rows = 0;
    let land: number[] = [];
    let glyph = new Uint8Array(0);
    let energy = new Float32Array(0);
    const project = (lat: number, lon: number): [number, number] => [ox + lon * scale, oy - lat * scale];

    const layout = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = hero.clientWidth; H = hero.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mobile = W < 760;
      cw = mobile ? 7 : 8; ch = mobile ? 11 : 13;
      scale = Math.max(W / 360, H / 128);
      ox = (mobile ? W * 0.5 : W * 0.7) - 32 * scale;
      oy = (mobile ? H * 0.36 : H * 0.5) + 30 * scale;
      cols = Math.ceil(W / cw); rows = Math.ceil(H / ch);
      land = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const lon = (c * cw + cw / 2 - ox) / scale, lat = (oy - (r * ch + ch / 2)) / scale;
        if (lat < 82 && lat > -58 && isLand(lat, ((lon + 540) % 360) - 180)) land.push(r * cols + c);
      }
      glyph = new Uint8Array(cols * rows).map(() => (Math.random() * BASE.length) | 0);
      energy = new Float32Array(cols * rows);
    };
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(hero);

    // İmleç hedefi
    const pos = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
    let pointerIn = false;
    [pos.x, pos.y] = project(...HOME); aim.x = pos.x; aim.y = pos.y;
    const onMove = (e: PointerEvent) => {
      const r = hero.getBoundingClientRect();
      aim.x = e.clientX - r.left; aim.y = e.clientY - r.top; pointerIn = true;
    };
    const onLeave = () => { pointerIn = false; };
    const ripples: { x: number; y: number; t0: number; r: number; a: number }[] = [];
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest('a,button')) return;
      const r = hero.getBoundingClientRect();
      ripples.push({ x: e.clientX - r.left, y: e.clientY - r.top, t0: performance.now(), r: 0, a: 1 });
    };
    hero.addEventListener('pointermove', onMove);
    hero.addEventListener('pointerleave', onLeave);
    hero.addEventListener('pointerdown', onDown);

    let visible = true;
    const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; });
    io.observe(hero);

    const pad3 = (n: number) => String(Math.max(0, Math.round(n))).padStart(3, '0');
    const label = (txt: string, x: number, y: number, strong: boolean) => {
      ctx.font = `500 11px ${MONO}`;
      const w = ctx.measureText(txt).width + 12;
      ctx.fillStyle = 'rgba(24,24,24,.8)'; ctx.fillRect(x, y - 15, w, 20);
      ctx.strokeStyle = strong ? 'rgba(180,151,224,.95)' : 'rgba(165,164,164,.55)'; ctx.lineWidth = 1;
      ctx.strokeRect(x + .5, y - 14.5, w - 1, 19);
      ctx.fillStyle = strong ? '#F4F3F6' : 'rgba(220,219,222,.9)';
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      ctx.fillText(txt, x + 6, y - 1);
    };

    // Kova başına çizim: aynı renkteki karakterleri tek seferde boya
    const buckets: number[][] = [[], [], [], []];
    const COLORS = ['rgba(165,164,164,.26)', 'rgba(180,151,224,.55)', 'rgba(200,180,240,.85)', 'rgba(250,248,255,.95)'];

    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      if (!pointerIn) {
        const [hx, hy] = project(...HOME);
        aim.x = hx + Math.cos(now / 2600) * 40; aim.y = hy + Math.sin(now / 1900) * 26;
      }
      const k = reduce ? 1 : 0.14;
      pos.x += (aim.x - pos.x) * k; pos.y += (aim.y - pos.y) * k;

      // Devre çakmaları: yatay kısa şeritler halinde yanan karakterler
      if (!reduce && land.length) {
        for (let n = 0; n < 9; n++) {
          const i = land[(Math.random() * land.length) | 0];
          const len = 1 + ((Math.random() * 6) | 0);
          for (let j = 0; j < len; j++) if (i + j < energy.length) energy[i + j] = Math.max(energy[i + j], 1 - j * 0.1);
        }
        // Sakin karakterler de arada bir değişsin (kod akıyor hissi)
        for (let n = 0; n < 40; n++) glyph[land[(Math.random() * land.length) | 0]] = (Math.random() * BASE.length) | 0;
      }
      for (let q = ripples.length - 1; q >= 0; q--) {
        const rp = ripples[q], p = (now - rp.t0) / 900;
        if (p >= 1) { ripples.splice(q, 1); continue; }
        rp.r = 8 + p * 240; rp.a = 1 - p;
      }

      ctx.clearRect(0, 0, W, H);

      // Okyanus: seyrek nokta alanı + kılavuz ızgara
      ctx.fillStyle = 'rgba(165,164,164,.07)';
      for (let y = ch; y < H; y += ch * 2) for (let x = cw; x < W; x += cw * 2) ctx.fillRect(x, y, 1, 1);
      ctx.strokeStyle = 'rgba(165,164,164,.05)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let x = 0; x < W; x += cw * 14) { ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, H); }
      for (let y = 0; y < H; y += ch * 8) { ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); }
      ctx.stroke();

      // Kara: ASCII karakterler
      for (const b of buckets) b.length = 0;
      const hr = 140;
      for (const i of land) {
        const x = (i % cols) * cw + cw / 2, y = ((i / cols) | 0) * ch + ch / 2;
        let e = energy[i]; energy[i] *= 0.93;
        const d = Math.hypot(x - pos.x, y - pos.y);
        if (d < hr) e = Math.max(e, (1 - d / hr) * 0.8);
        for (const rp of ripples) {
          const dd = Math.abs(Math.hypot(x - rp.x, y - rp.y) - rp.r);
          if (dd < 16) e = Math.max(e, (1 - dd / 16) * rp.a);
        }
        buckets[e > 0.7 ? 3 : e > 0.4 ? 2 : e > 0.1 ? 1 : 0].push(i);
      }
      ctx.font = `500 ${ch - 2}px ${MONO}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      buckets.forEach((list, lvl) => {
        ctx.fillStyle = COLORS[lvl];
        for (const i of list) {
          const x = (i % cols) * cw + cw / 2, y = ((i / cols) | 0) * ch + ch / 2;
          const c = lvl >= 2 ? HOT[(i + ((now / 90) | 0)) % HOT.length] : BASE[glyph[i]];
          ctx.fillText(c, x, y);
        }
      });

      for (const rp of ripples) {
        ctx.strokeStyle = `rgba(180,151,224,${rp.a * 0.8})`;
        const s = rp.r * 0.5;
        ctx.strokeRect(rp.x - s, rp.y - s, s * 2, s * 2);
      }

      // İzlenen noktalar ve ışınlar
      const pts = CITIES.map(([n, la, lo]) => { const [x, y] = project(la, lo); return { n, x, y, d: 0 }; })
        .filter(p => p.x > 10 && p.x < W - 10 && p.y > 70 && p.y < H - 10);
      let nearest = pts[0], nd = 1e9;
      for (const p of pts) { p.d = Math.hypot(p.x - pos.x, p.y - pos.y); if (p.d < nd) { nd = p.d; nearest = p; } }
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(165,164,164,.32)';
      ctx.beginPath();
      for (const p of pts) { ctx.moveTo(pos.x, pos.y); ctx.lineTo(p.x, p.y); }
      ctx.stroke();
      pts.forEach((p, i) => {
        const near = p === nearest && nd < 160;
        const s = near ? 18 : 12;
        if (near) { ctx.fillStyle = 'rgba(77,47,110,.6)'; ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s); }
        ctx.strokeStyle = near ? 'rgba(244,243,246,.95)' : 'rgba(220,219,222,.75)';
        ctx.strokeRect(p.x - s / 2 + .5, p.y - s / 2 + .5, s, s);
        if (near || (i % 3 === 0 && p.d > 90)) label(`X ${pad3(p.x)} Y ${pad3(p.y)}`, p.x + s / 2 + 6, p.y - s / 2, near);
      });
      const sector = (list: typeof pts, name: string) => {
        if (list.length < 2) return;
        const xs = list.map(p => p.x), ys = list.map(p => p.y);
        const x0 = Math.min(...xs) - 16, y0 = Math.min(...ys) - 16, x1 = Math.max(...xs) + 16, y1 = Math.max(...ys) + 16;
        ctx.strokeStyle = 'rgba(165,164,164,.3)'; ctx.strokeRect(x0 + .5, y0 + .5, x1 - x0, y1 - y0);
        label(name, x0, y1 + 20, false);
      };
      sector(pts.filter(p => p.x < pos.x - 60 && p.d < 420), 'SEKTÖR B');
      sector(pts.filter(p => p.x > pos.x + 60 && p.d < 420), 'SEKTÖR D');

      // HEDEF
      const tw = 44, th = 26;
      ctx.fillStyle = 'rgba(77,47,110,.4)'; ctx.fillRect(pos.x - tw / 2, pos.y - th / 2, tw, th);
      ctx.strokeStyle = '#B497E0'; ctx.lineWidth = 1.2; ctx.strokeRect(pos.x - tw / 2 + .5, pos.y - th / 2 + .5, tw, th);
      ctx.fillStyle = '#F4F3F6';
      for (let j = 0; j < 4; j++) ctx.fillRect(pos.x + tw / 2 + 4 + j * 7, pos.y - 3, 4, 6);
      label('HEDEF', pos.x - tw / 2, pos.y - th / 2 - 6, true);
      label(`${pts.length} NOKTA İZLENİYOR`, W < 760 ? 16 : W - 190, 100, false);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      hero.removeEventListener('pointermove', onMove);
      hero.removeEventListener('pointerleave', onLeave);
      hero.removeEventListener('pointerdown', onDown);
    };
  }, []);

  return <canvas ref={canvasRef} aria-label="İmleci takip eden ASCII karakterlerden dünya haritası" role="img" />;
}
