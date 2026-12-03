/* Shared behaviour for every page. Each block runs only if its element is on the page. */
{
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const css = (el, prop) => getComputedStyle(el)[prop];
const accEl = document.createElement('i'); accEl.style.color = 'var(--acc)'; accEl.hidden = true; document.body.appendChild(accEl);
let INK = '#1a1a1a', ACC = '#2337ff';
function colours(){ INK = css(document.body, 'color'); ACC = css(accEl, 'color'); }
colours();
new MutationObserver(colours).observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});

/* ---------- sound: a short plucked string, made in code (Karplus-Strong) ---------- */
let ac = null;
function audio(){ try{ ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); }catch(e){ ac = null; } return ac; }
function pluck(freq, when = 0, gain = .22){
  const a = audio(); if (!a) return;
  const sr = a.sampleRate, len = Math.floor(sr * 1.6), buf = a.createBuffer(1, len, sr), d = buf.getChannelData(0);
  const p = Math.max(2, Math.round(sr / freq)); let prev = 0;
  for (let i = 0; i < len; i++){
    if (i < p) d[i] = Math.random() * 2 - 1;
    else { d[i] = .996 * .5 * (d[i - p] + d[i - p + 1]); }
    prev = d[i];
  }
  const src = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = Math.min(9000, freq * 9);
  src.buffer = buf; g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination);
  src.start(a.currentTime + when);
}
const hz = m => 440 * 2 ** ((m - 69) / 12);
const OPEN = [40, 45, 50, 55, 59, 64];          // E2 A2 D3 G3 B3 E4, standard tuning, low to high
const NAMES = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];

/* ---------- the strings strip ---------- */
const box = $('#strings');
if (box){
  const cv = box.querySelector('canvas'), cx = cv.getContext('2d'), nt = $('#strnote');
  const S = [], label = ['E','B','G','D','A','E']; let W = 0, H = 0, last = null, soundOn = false;
  for (let i = 0; i < 6; i++) S.push({a:0, ph:0, x:.5, w:.6 + i * .22});
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = box.clientWidth; H = box.clientHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d,0,0,d,0,0); };
  const ro = new ResizeObserver(size); ro.observe(box);
  const yOf = i => H * (.1 + i * .16);
  function draw(t){
    cx.clearRect(0, 0, W, H);
    for (let i = 0; i < 6; i++){
      const s = S[i], y0 = yOf(i);
      cx.beginPath(); cx.lineWidth = s.w; cx.strokeStyle = s.a > .6 ? ACC : INK; cx.globalAlpha = s.a > .6 ? 1 : .55;
      for (let x = 0; x <= W; x += 5){
        const u = x / W, env = Math.sin(Math.PI * u) * (u < s.x ? u / s.x : (1 - u) / (1 - s.x)) ** .6;
        const y = y0 + s.a * env * Math.sin(t * .03 * (1 + i * .15) + s.ph);
        x ? cx.lineTo(x, y) : cx.moveTo(x, y);
      }
      cx.stroke(); s.a *= .96;
    }
    cx.globalAlpha = 1; requestAnimationFrame(draw);
  }
  function hit(i, x, strength){
    const s = S[i]; s.a = Math.min(8, strength); s.x = Math.max(.1, Math.min(.9, x / W)); s.ph = Math.random() * 6;
    if (nt) nt.textContent = 'String ' + (i + 1) + ' · ' + label[i];
    if (soundOn) pluck(hz(OPEN[5 - i]), 0, .12);
  }
  box.addEventListener('pointermove', e => {
    const r = box.getBoundingClientRect(), p = {x:e.clientX - r.left, y:e.clientY - r.top};
    if (last) for (let i = 0; i < 6; i++){ const y = yOf(i); if ((last.y - y) * (p.y - y) <= 0) hit(i, p.x, 3 + Math.abs(p.y - last.y) * .4); }
    last = p;
  });
  box.addEventListener('pointerleave', () => last = null);
  box.addEventListener('pointerdown', e => {
    soundOn = true;
    const r = box.getBoundingClientRect(), y = e.clientY - r.top;
    let best = 0; for (let i = 1; i < 6; i++) if (Math.abs(yOf(i) - y) < Math.abs(yOf(best) - y)) best = i;
    hit(best, e.clientX - r.left, 6);
  });
  if (!reduce) setTimeout(() => S.forEach((s, i) => setTimeout(() => { s.a = 5; s.x = .25 + i * .1; }, i * 110)), 600);
  requestAnimationFrame(draw);
}

/* ---------- small word-cloud menu ---------- */
const cloud = $('#cloud');
if (cloud){
  const det = $('#detail');
  const words = JSON.parse($('#cloud-data').textContent);
  cloud.innerHTML = words.map((w, i) => `<button type="button" class="${w.size}" data-i="${i}"></button>`).join('');
  const btns = [...cloud.children];
  btns.forEach((b, i) => b.textContent = words[i].word);
  const narrow = cloud.clientWidth < 520;
  const slots = narrow ? [[.04,.30],[.50,.10],[.06,.56],[.56,.32],[.05,.10],[.30,.52],[.78,.10],[.80,.32],[.60,.74],[.06,.86],[.44,.90]] : [[.05,.36],[.42,.12],[.08,.66],[.55,.40],[.06,.12],[.40,.66],[.74,.12],[.80,.42],[.74,.68],[.30,.88],[.62,.88]];
  let paused = false, t0 = 0;
  cloud.addEventListener('pointerenter', () => paused = true);
  cloud.addEventListener('pointerleave', () => paused = false);
  function place(){
    const cw = cloud.clientWidth, ch = cloud.clientHeight;
    if (!paused && !reduce) t0 += .012;
    btns.forEach((b, i) => {
      const [sx, sy] = slots[i % slots.length], dir = i % 2 ? 1 : -1;
      const dx = Math.sin(t0 + i * 1.3) * 9 * dir, dy = Math.cos(t0 * .8 + i) * 5, bw = b.offsetWidth, bh = b.offsetHeight;
      const x = Math.max(6, Math.min(sx * cw + dx, cw - bw - 6)), y = Math.max(4, Math.min(sy * ch - bh / 2 + dy, ch - bh - 4));
      b.style.transform = `translate(${x}px,${y}px)`;
    });
    requestAnimationFrame(place);
  }
  requestAnimationFrame(place);
  function pick(i){
    btns.forEach((b, j) => b.classList.toggle('on', j === i));
    const w = words[i];
    det.innerHTML = '<div class="fade"><h3></h3><p></p><a></a></div>';
    det.querySelector('h3').textContent = w.title;
    det.querySelector('p').textContent = w.text;
    const a = det.querySelector('a'); a.textContent = w.link + ' →'; a.href = w.href;
  }
  cloud.addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(+b.dataset.i); });
  pick(0);
}

/* ---------- counter-motion: text and pictures drift opposite ways on scroll ---------- */
const drifters = [...document.querySelectorAll('[data-drift]')];
if (drifters.length && !reduce && innerWidth > 760){
  const onScroll = () => {
    const vh = innerHeight;
    drifters.forEach(el => {
      const r = el.getBoundingClientRect(), k = parseFloat(el.dataset.drift);
      const p = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / vh));   // -1 above centre … 1 below
      el.style.transform = `translateX(${(-p * k * Math.min(600, innerWidth * .5)).toFixed(1)}px)`;
    });
  };
  addEventListener('scroll', onScroll, {passive:true}); onScroll();
}

/* ---------- in-page index: highlight the part on screen ---------- */
const toc = $('.toc');
if (toc){
  const links = [...toc.querySelectorAll('a')], secs = links.map(a => $(a.getAttribute('href')));
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting){ links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); }
  }), {rootMargin:'-40% 0px -55% 0px'});
  secs.forEach(s => s && io.observe(s));
}

/* ---------- build dashboard: everything comes from #dash-data ---------- */
const dashEl = $('#dash-data');
if (dashEl){
  const D = JSON.parse(dashEl.textContent);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dash = v => v === null || v === undefined ? '<span class="mute">not counted</span>' : esc(v);
  $('#d-project').textContent = D.project;
  $('#d-window').textContent = D.window;
  $('#d-source').textContent = 'As of ' + D.asOf + '. Source: ' + D.source + '.';
  $('#d-browser').textContent = D.browserTests;
  $('#d-kpis').innerHTML = D.kpis.map(k => `<li style="--t:var(--${esc(k.tone)})"><b>${esc(k.value)}</b><span>${esc(k.label)}</span><small>${esc(k.note)}</small></li>`).join('');
  $('#d-qa').innerHTML = '<thead><tr><th>Build</th><th>Verdict</th><th class="n">Blockers</th><th class="n">Should fix</th><th class="n">Minor</th><th>Spec rows</th></tr></thead><tbody>' +
    D.functionalQA.map(r => `<tr><td data-l="Build">${esc(r.build)}</td><td data-l="Verdict"><span class="pill ${r.verdict === 'Ready' ? 'ok' : r.verdict === 'Not ready' ? 'no' : 'mid'}">${esc(r.verdict)}</span></td><td data-l="Blockers" class="n">${dash(r.blockers)}</td><td data-l="Should fix" class="n">${dash(r.shouldFix)}</td><td data-l="Minor" class="n">${dash(r.minor)}</td><td data-l="Spec rows">${r.rows ? esc(r.rows) : '<span class="mute">not stated</span>'}</td></tr>`).join('') + '</tbody>';
  const T = D.timeline, span = T.end - T.start, pct = h => ((h - T.start) / span * 100).toFixed(2);
  const hh = h => { const H = Math.floor(h), M = Math.round((h - H) * 60); return H + ':' + String(M).padStart(2, '0'); };
  let ticks = ''; for (let h = Math.ceil(T.start); h <= Math.floor(T.end); h++) ticks += `<span style="left:${pct(h)}%">${h}:00</span>`;
  $('#d-gantt').innerHTML = `<div class="g-axis"><div></div><div class="g-track">${ticks}</div></div>` + T.rows.map(r => {
    const total = r.segments.reduce((a, s) => Math.max(a, s.to), 0) - r.segments[0].from;
    const segs = r.segments.map(s => s.kind === 'skipped'
      ? `<i class="seg skipped" style="left:${pct(s.from)}%" title="${esc(s.label)}"></i>`
      : `<i class="seg ${esc(s.kind)}" style="left:${pct(s.from)}%;width:${(pct(s.to) - pct(s.from)).toFixed(2)}%" title="${esc(s.label)}"></i>`).join('');
    const labels = r.segments.map(s => esc(s.label)).join(' · ');
    return `<div class="g-row"><div class="g-name"><b>${esc(r.name)}</b><span>${esc(r.date)} · ${Math.floor(total)} h ${Math.round((total % 1) * 60)} m</span></div><div class="g-track">${segs}</div><div></div><p class="g-note">${labels}</p></div>`;
  }).join('');
  const days = D.cadenceDays || 30, at = d => ((d - 1) / (days - 1) * 100).toFixed(2);
  const axis = D.cadenceAxis || [{day:1,label:'1 Nov'},{day:15,label:'15 Nov'},{day:30,label:'30 Nov'}];
  $('#d-cadence').innerHTML = '<div class="c-line">' + Array.from({length: days}, (_, i) => `<span class="c-tick${axis.some(a => a.day === i + 1) ? ' w' : ''}" style="left:${at(i + 1)}%"></span>`).join('') +
    D.cadence.map((c, i, a) => { const dup = a.slice(0, i).filter(x => x.day === c.day).length; return `<span class="c-dot${dup ? ' up' : ''}" style="left:${at(c.day)}%"><em>${esc(c.label)}</em></span>`; }).join('') +
    '</div><div class="c-axis">' + axis.map((a, i) => `<span style="left:${at(a.day)}%"${i === axis.length - 1 ? ' class="end"' : i === 0 ? ' class="start"' : ''}>${esc(a.label)}</span>`).join('') + '</div>' +
    '<ul class="c-list">' + D.cadence.map(c => `<li><b>${esc(c.date || c.day + ' Nov')}</b> ${esc(c.label)}</li>`).join('') + '</ul>';
  const tot = D.routing.reduce((a, r) => a + r.n, 0);
  $('#d-route').innerHTML = '<div class="r-bar">' + D.routing.map(r => `<i style="width:${(r.n / tot * 100).toFixed(2)}%;background:var(--${esc(r.tone)})"></i>`).join('') + '</div><ul class="r-key">' +
    D.routing.map(r => `<li><i style="background:var(--${esc(r.tone)})"></i>${esc(r.model)}<b>${r.n}</b><span>${(r.n / tot * 100).toFixed(1)}%</span></li>`).join('') + '</ul>';
  $('#d-gates').innerHTML = D.gates.map(g => `<li class="${g.ok ? 'ok' : 'no'}"><span>${esc(g.gate)}</span><b>${esc(g.status)}</b></li>`).join('');
  $('#d-notyet').innerHTML = D.notYet.map(n => `<div class="plan"><p><span class="tbd">Not yet measured</span> <b>${esc(n.metric)}</b></p><p class="mute small">Plan: ${esc(n.plan)}</p></div>`).join('');
}

/* ---------- chart: test suite growth (data lives in the HTML) ---------- */
const growth = $('#growth');
if (growth){
  const data = growth.dataset.points ? JSON.parse(growth.dataset.points) : JSON.parse($('#dash-data').textContent).unitTests;
  const draw = () => {
    const W = growth.clientWidth, H = growth.clientHeight, m = {l:8, r:W < 520 ? 70 : 90, t:40, b:44};
    const iw = W - m.l - m.r, ih = H - m.t - m.b, max = 5000;
    const x = i => m.l + iw * i / (data.length - 1), y = v => m.t + ih * (1 - v / max);
    let d = `M${x(0)},${y(0)} L${x(0)},${y(data[0].v)}`;
    data.forEach((p, i) => { if (i) d += ` L${x(i)},${y(data[i - 1].v)} L${x(i)},${y(p.v)}`; });
    d += ` L${x(data.length - 1) + 14},${y(data[data.length - 1].v)} L${x(data.length - 1) + 14},${y(0)} Z`;
    const ticks = data.map((p, i) => (W < 520 && i % 2 && i !== data.length - 1) ? '' :
      `<text x="${i === data.length - 1 ? x(i) + 14 : x(i)}" y="${H - m.b + 20}" text-anchor="${i ? (i === data.length - 1 ? 'end' : 'middle') : 'start'}">${W < 520 ? p.label.split(' · ')[0] : p.label}</text>`).join('');
    const grid = [1000, 2000, 3000, 4000].map(v => `<line x1="${m.l}" x2="${W - m.r + 14}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${W - m.r + 20}" y="${y(v) + 4}">${v.toLocaleString('en-US')}</text>`).join('');
    const last = data[data.length - 1];
    growth.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Automated tests grew from ${data[0].v} to ${last.v}">
      ${grid}<path d="${d}" fill="var(--lilac)" stroke="var(--acc)" stroke-width="1.5"/>
      <line x1="${m.l}" x2="${W - m.r + 14}" y1="${y(0)}" y2="${y(0)}" stroke="var(--ink)"/>
      <text class="big" x="${x(data.length - 1) + 14}" y="${y(last.v) - 12}" text-anchor="end">${last.v.toLocaleString('en-US')}</text>
      <text class="big" x="${x(0)}" y="${y(data[0].v) - 12}">${data[0].v.toLocaleString('en-US')}</text>${ticks}</svg>`;
  };
  const ro2 = new ResizeObserver(draw); ro2.observe(growth);
}

/* ---------- demo: a pentatonic box on a fretboard you can play ---------- */
const neck = $('#neck');
if (neck){
  const keySel = $('#key'), scaleSel = $('#scale'), playBtn = $('#play'), out = $('#demo-out');
  keySel.innerHTML = NAMES.map((n, i) => `<option value="${i}">${n}</option>`).join('');
  keySel.value = '9';                                   // A
  const SCALES = {minor:{steps:[0,3,5,7,10], name:'minor pentatonic', lo:0, hi:3}, major:{steps:[0,2,4,7,9], name:'major pentatonic', lo:-1, hi:2}};
  const FRETS = 15;
  // Exported for the build's check script; pure function, no DOM.
  window.boxNotes = (key, scale) => {
    const sc = SCALES[scale], rootFret = ((key - OPEN[0] % 12) + 12) % 12;
    let lo = rootFret + sc.lo; if (lo < 0) lo += 12;
    const hi = lo + (sc.hi - sc.lo), notes = [];
    OPEN.forEach((open, s) => { for (let f = lo; f <= hi; f++){ const m = open + f; if (sc.steps.includes(((m - key) % 12 + 12) % 12)) notes.push({s, f, m}); } });
    return {lo, hi, notes: notes.sort((a, b) => a.m - b.m).filter((n, i, a) => !i || a[i - 1].m !== n.m)};
  };
  let lit = null;
  function draw(){
    const key = +keySel.value, sc = SCALES[scaleSel.value], W = neck.clientWidth, H = neck.clientHeight;
    const m = {l:22, r:10, t:14, b:30}, fw = (W - m.l - m.r) / FRETS, sy = (H - m.t - m.b) / 5;
    const fx = f => f === 0 ? m.l - 10 : m.l + (f - .5) * fw, syOf = s => m.t + (5 - s) * sy;   // high E on top, like tab
    const box = window.boxNotes(key, scaleSel.value);
    const bx = box.lo ? m.l + (box.lo - 1) * fw : m.l - 21, bw = box.lo ? (box.hi - box.lo + 1) * fw : box.hi * fw + 21;
    let g = `<rect x="${bx}" y="${m.t - 10}" width="${bw}" height="${H - m.t - m.b + 20}" rx="8" fill="var(--butter)" opacity=".7"/>`;
    for (let f = 0; f <= FRETS; f++) g += `<line x1="${m.l + f * fw}" x2="${m.l + f * fw}" y1="${m.t}" y2="${H - m.b}" stroke="${f ? 'var(--line)' : 'var(--ink)'}" stroke-width="${f ? 1.2 : 3}"/>`;
    [3,5,7,9,15].forEach(f => g += `<circle cx="${fx(f)}" cy="${H - 12}" r="2.5" fill="var(--mute)"/>`);
    g += `<circle cx="${fx(12) - 4}" cy="${H - 12}" r="2.5" fill="var(--mute)"/><circle cx="${fx(12) + 4}" cy="${H - 12}" r="2.5" fill="var(--mute)"/>`;
    for (let s = 0; s < 6; s++) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${syOf(s)}" y2="${syOf(s)}" stroke="var(--ink)" stroke-width="${.6 + (5 - s) * .2}" opacity=".7"/>`;
    const r = Math.max(7, Math.min(11, fw * .32));
    for (let s = 0; s < 6; s++) for (let f = 0; f <= FRETS; f++){
      const mm = OPEN[s] + f, deg = ((mm - key) % 12 + 12) % 12;
      if (!sc.steps.includes(deg)) continue;
      const inBox = f >= box.lo && f <= box.hi, root = deg === 0, on = lit && lit.s === s && lit.f === f;
      const fill = root ? 'var(--acc)' : (inBox ? 'var(--ink)' : 'var(--bg)');
      g += `<circle class="dot" data-s="${s}" data-f="${f}" cx="${fx(f)}" cy="${syOf(s)}" r="${on ? r + 3 : r}" fill="${fill}" stroke="${root ? 'var(--acc)' : 'var(--ink)'}" stroke-width="1" opacity="${inBox || root ? 1 : .55}"/>`;
      if (r >= 9) g += `<text x="${fx(f)}" y="${syOf(s) + 4}" text-anchor="middle" fill="${root || inBox ? 'var(--bg)' : 'var(--ink)'}">${NAMES[mm % 12]}</text>`;
    }
    neck.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${NAMES[key]} ${sc.name} on a guitar neck">${g}</svg>`;
    out.textContent = `${NAMES[key]} ${sc.name}: ${box.notes.map(n => NAMES[n.m % 12]).join(' ')} (frets ${box.lo} to ${box.hi}). Tap any dot to hear it.`;
  }
  neck.addEventListener('click', e => {
    const c = e.target.closest('circle.dot'); if (!c) return;
    lit = {s:+c.dataset.s, f:+c.dataset.f}; pluck(hz(OPEN[lit.s] + lit.f)); draw();
  });
  playBtn.addEventListener('click', () => {
    const box = window.boxNotes(+keySel.value, scaleSel.value).notes, seq = box.concat(box.slice(0, -1).reverse());
    seq.forEach((n, i) => { pluck(hz(n.m), i * .2); setTimeout(() => { lit = n; draw(); }, i * 200); });
    setTimeout(() => { lit = null; draw(); }, seq.length * 200 + 200);
  });
  keySel.addEventListener('change', () => { lit = null; draw(); });
  scaleSel.addEventListener('change', () => { lit = null; draw(); });
  const ro3 = new ResizeObserver(draw); ro3.observe(neck);
}
}
