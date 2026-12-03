/* Home: stop-motion tile, self-playing strings that release the word cloud, word-by-word reveal. */
(() => {
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- "Me, playing": flip through frames like a GIF ---- */
const flip = document.querySelector('.flip');
if (flip && !reduce){
  const fr = flip.dataset.frames.split(','); let k = 0, dir = 1;
  fr.forEach(f => { const i = new Image(); i.src = f; });
  // ping-pong through the frames so the loop never jumps
  setInterval(() => { if (k + dir < 0 || k + dir >= fr.length) dir = -dir; k += dir; flip.src = fr[k]; }, 170);
}

/* ---- the harp ---- */
const harp = document.getElementById('harp');
if (harp){
  const cv = harp.querySelector('canvas'), cx = cv.getContext('2d');
  const words = [...harp.querySelectorAll('.w')];
  const narrow = () => innerWidth < 760;
  const X = w => +(narrow() && w.dataset.mx ? w.dataset.mx : w.dataset.x), Y = w => +(narrow() && w.dataset.my ? w.dataset.my : w.dataset.y);
  const place = () => words.forEach(w => { w.style.setProperty('--x', X(w)); w.style.setProperty('--y', Y(w)); });
  place(); addEventListener('resize', place);
  const INK = '#18181b', ACC = '#4f6bff', N = 6;
  const S = Array.from({length:N}, (_, i) => ({a:0, x:.5, ph:0, w:.7 + i * .25, f:1 + i * .12}));
  let W = 0, H = 0;
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = harp.clientWidth; H = harp.clientHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); };
  new ResizeObserver(size).observe(harp); size();
  // strings sit in the middle band with a soft arc, a nod to two26's ribbon
  const yAt = (i, u) => H * (.415 + i * .034) - Math.sin(Math.PI * u) * H * .045;
  const disp = (s, u, t) => {
    if (s.a < .05) return 0;
    const env = Math.sin(Math.PI * u) * (u < s.x ? u / s.x : (1 - u) / (1 - s.x)) ** .6;
    return s.a * env * Math.sin(t * .028 * s.f + s.ph);
  };
  function pluck(i, u, amp){ const s = S[i]; s.a = amp; s.x = Math.min(.92, Math.max(.08, u)); s.ph = Math.random() * 6; }

  function draw(t){
    cx.clearRect(0, 0, W, H);
    for (let i = 0; i < N; i++){
      const s = S[i]; cx.beginPath(); cx.lineWidth = s.w;
      cx.strokeStyle = s.a > 2.2 ? ACC : INK; cx.globalAlpha = s.a > 2.2 ? .95 : .5;
      for (let x = 0; x <= W; x += 6){ const u = x / W, y = yAt(i, u) + disp(s, u, t); x ? cx.lineTo(x, y) : cx.moveTo(x, y); }
      cx.stroke(); s.a *= .965;
    }
    cx.globalAlpha = 1; if (!reduce) requestAnimationFrame(draw);
  }

  if (reduce){ harp.classList.add('static'); words.forEach(w => w.classList.add('on')); draw(0); }
  else {
    requestAnimationFrame(draw);
    // words rise out of the strings, settle, and later sink back while another rises: it never stops
    const live = words.filter(w => getComputedStyle(w).display !== 'none');
    live.forEach(w => { w._o = [w.textContent, w.getAttribute('href')]; w._a = w.dataset.alt ? w.dataset.alt.split('|') : null; w._f = 0; });
    const rise = w => {
      const hr = harp.getBoundingClientRect(), cr = harp.querySelector('.cloud').getBoundingClientRect();
      const tx = cr.left - hr.left + cr.width * X(w) / 100, ty = H * Y(w) / 100;
      const u = Math.min(.9, Math.max(.1, tx / W)), i = Math.floor(Math.random() * N);
      pluck(i, u, 7); w.dataset.s = i;
      w.style.transition = 'none';
      w.style.transform = `translate(0px, ${yAt(i, u) - ty}px) scale(.5)`;
      w.classList.remove('on'); w.getBoundingClientRect();
      w.style.transition = ''; w.classList.add('on'); w.style.transform = 'translate(0,0) scale(1)';
    };
    const sink = w => {
      const hr = harp.getBoundingClientRect(), cr = harp.querySelector('.cloud').getBoundingClientRect();
      const tx = cr.left - hr.left + cr.width * X(w) / 100, ty = H * Y(w) / 100, u = Math.min(.9, Math.max(.1, tx / W));
      const i = +(w.dataset.s || 2);
      w.style.transform = `translate(0px, ${yAt(i, u) - ty}px) scale(.6)`; w.classList.remove('on');
      setTimeout(() => {
        if (w._a){ w._f ^= 1; const [t, h] = w._f ? w._a : w._o; w.textContent = t; w.setAttribute('href', h); }
        pluck(i, u, 5);
      }, 900);
    };
    let started = false, hover = null;
    const play = () => {
      if (started) return; started = true;
      let n = 0;
      const first = () => { if (n < live.length){ rise(live[n++]); setTimeout(first, 380); } else setTimeout(cycle, 1400); };
      first();
    };
    // the cycle: one word sinks into the strings, and a moment later it rises again, often as a different word
    const cycle = () => {
      const pool = live.filter(w => w !== hover && w.classList.contains('on'));
      const w = pool[Math.floor(Math.random() * pool.length)];
      if (w){ sink(w); setTimeout(() => rise(w), 1500); }
      setTimeout(cycle, 1100);
    };
    // between releases the strings keep playing themselves, quietly
    setInterval(() => { if (started) pluck(Math.floor(Math.random() * N), .15 + Math.random() * .7, 3 + Math.random() * 3.5); }, 480);
    new IntersectionObserver((es, o) => { if (es[0].isIntersecting){ play(); o.disconnect(); } }, {threshold:.35}).observe(harp);
    words.forEach(w => { w.addEventListener('pointerenter', () => hover = w); w.addEventListener('pointerleave', () => hover = null); w.addEventListener('focus', () => hover = w); });
    // touching a word rings the string it came from
    words.forEach(w => w.addEventListener('pointerenter', () => {
      const r = w.getBoundingClientRect(), hr = harp.getBoundingClientRect();
      pluck(+(w.dataset.s || 2), (r.left + r.width / 2 - hr.left) / W, 9);
    }));
    // and the cursor can strum them
    let last = null;
    harp.addEventListener('pointermove', e => {
      const r = harp.getBoundingClientRect(), p = {x:e.clientX - r.left, y:e.clientY - r.top};
      if (last) for (let i = 0; i < N; i++){ const y = yAt(i, p.x / W); if ((last.y - y) * (p.y - y) <= 0) pluck(i, p.x / W, 4 + Math.min(6, Math.abs(p.y - last.y) * .3)); }
      last = p;
    });
    harp.addEventListener('pointerleave', () => last = null);
  }
}

/* ---- music: the strings play Closer, inside the My music tile ---- */
const npEl = document.getElementById('np'), mu = document.querySelector('.t-mu');
if (npEl && mu && window.SiteMusic){
  const music = SiteMusic({ list:[{id:'X7uGXtS7E-U', t:'Closer'}], bar:npEl, hint:'Pluck a string to play',
    host: () => { mu.classList.add('playing'); const h = document.createElement('div'); h.className = 'pv'; mu.append(h); return h; },
    release: () => { mu.classList.remove('playing'); const h = mu.querySelector('.pv'); h && h.remove(); } });
  mu.addEventListener('click', e => { if (mu.classList.contains('playing')) e.preventDefault(); });
  if (harp){ harp.style.cursor = 'pointer'; harp.addEventListener('click', e => { if (!e.target.closest('a') && music.playing === null) music.play(0); }); }
}

/* ---- a bit about me: words darken as you read down ---- */
const say = document.querySelector('[data-reveal]');
if (say){
  const walk = n => {
    [...n.childNodes].forEach(c => {
      if (c.nodeType === 3){
        const f = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach(p => { if (!p) return; if (/^\s+$/.test(p)) f.append(p); else { const s = document.createElement('span'); s.className = 'wd'; s.textContent = p; f.append(s); } });
        c.replaceWith(f);
      } else if (c.nodeType === 1) walk(c);
    });
  };
  walk(say);
  const ws = [...say.querySelectorAll('.wd')], tags = [...say.querySelectorAll('.tag')];
  if (reduce){ ws.forEach(w => w.classList.add('on')); tags.forEach(t => t.classList.add('lit')); }
  else {
    const upd = () => {
      const r = say.getBoundingClientRect(), vh = innerHeight;
      const p = Math.max(0, Math.min(1, (vh * .82 - r.top) / (r.height + vh * .25)));
      const n = Math.round(p * (ws.length + 3));
      ws.forEach((w, i) => { w.classList.toggle('on', i < n - 3); w.classList.toggle('edge', i >= n - 3 && i < n); });
      tags.forEach(t => { const last = t.querySelectorAll('.wd'); const idx = ws.indexOf(last[last.length - 1]); t.classList.toggle('lit', idx < n - 3); });
    };
    addEventListener('scroll', upd, {passive:true}); addEventListener('resize', upd); upd();
  }
}
})();
