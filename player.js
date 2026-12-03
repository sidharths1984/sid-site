/* Music for the site: one YouTube player at a time, shown in place (a tile hosts it),
   with a now-playing bar under the strings: mini visualizer, song name, Louder (60%), Softer (30%), Music off.
   Browsers allow sound only after the visitor interacts, so playback starts on a pluck or a button. */
window.SiteMusic = function (o) {
  const list = o.list, bar = o.bar;
  const cyc = o.cycle || list.map((_, i) => i);
  let shown = o.start || 0, cur = null, player = null, vol = 60, off = false, timer = null, ready = false, wait = null, failed = false;
  const esc = s => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ico = {
    l: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    s: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9.5a3.2 3.2 0 0 1 0 5"/></svg>',
    o: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>'
  };
  bar.classList.add('np');
  bar.innerHTML = `<span class="viz" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
    <span class="np-t" aria-live="polite"><b></b><em></em></span>
    <span class="np-c" role="group" aria-label="Music volume">
      <button type="button" data-v="60" aria-pressed="true" title="Louder">${ico.l}<span>Louder</span></button>
      <button type="button" data-v="30" aria-pressed="false" title="Softer">${ico.s}<span>Softer</span></button>
      <button type="button" data-v="0" aria-pressed="false" title="Music off">${ico.o}<span>Music off</span></button>
    </span>`;
  const tb = bar.querySelector('.np-t b'), te = bar.querySelector('.np-t em'), btns = [...bar.querySelectorAll('button')];
  const label = (name, note) => { tb.textContent = name; te.textContent = note; };
  const mark = () => btns.forEach(b => b.setAttribute('aria-pressed', String(off ? b.dataset.v === '0' : +b.dataset.v === vol)));
  const idle = () => { bar.classList.remove('on'); label(list[shown].t, off ? 'Music off' : (o.hint || 'Pluck a string to play')); };

  /* while nothing plays, the bar cycles through the songs on offer */
  function startCycle(){ stopCycle(); if (!o.cycleIdle || cyc.length < 2) return;
    timer = setInterval(() => { if (cur !== null) return; shown = cyc[(cyc.indexOf(shown) + 1) % cyc.length];
      tb.classList.add('swap'); setTimeout(() => { idle(); tb.classList.remove('swap'); }, 220); o.onShow && o.onShow(shown); }, 3200); }
  function stopCycle(){ clearInterval(timer); timer = null; }

  const api = document.createElement('script');
  if (!window.YT || !window.YT.Player){
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev && prev(); ready = true; if (wait !== null){ const w = wait; wait = null; play(w); } };
    api.src = 'https://www.youtube.com/iframe_api'; api.onerror = () => { failed = true; if (wait !== null){ const w = wait; wait = null; play(w); } };
    document.head.append(api);
  } else ready = true;

  function stop(silent){
    if (cur === null) return; const i = cur; cur = null;
    try { player && player.destroy(); } catch (e) {} player = null;
    o.release && o.release(i); bar.classList.remove('on');
    if (!silent){ idle(); startCycle(); }
  }
  function play(i){
    if (i == null) i = shown;
    if (cur === i && player) return;
    stop(true); stopCycle(); off = false; mark();
    shown = i; cur = i; const v = list[i];
    bar.classList.add('on'); label(v.t, 'Now playing');
    o.onShow && o.onShow(i);
    const host = o.host(i); if (!host) return;
    if (!ready){
      if (failed){ host.insertAdjacentHTML('beforeend', '<div class="np-msg">YouTube can’t load here. On the live site the video plays right here.</div>'); label(v.t, 'Can’t reach YouTube'); bar.classList.remove('on'); return; }
      wait = i; return;
    }
    const el = document.createElement('div'); host.append(el);
    player = new YT.Player(el, { videoId: v.id, width: '100%', height: '100%',
      playerVars: { autoplay: 1, rel: 0, playsinline: 1, modestbranding: 1 },
      events: {
        onReady: e => { e.target.setVolume(vol); e.target.playVideo(); setTimeout(() => { if (cur === i && player && player.getPlayerState && player.getPlayerState() !== 1) label(v.t, 'Press play on the video to start'); }, 2500); },
        onStateChange: e => {
          if (cur !== i) return;
          bar.classList.toggle('on', e.data === 1); o.onState && o.onState(e.data === 1);
          if (e.data === 1) label(v.t, 'Now playing');
          if (e.data === 2) label(v.t, 'Paused');
          if (e.data === 0){ if (o.loop && cyc.length > 1){ play(cyc[(cyc.indexOf(i) + 1) % cyc.length]); } else stop(); }
        }
      } });
  }
  btns.forEach(b => b.addEventListener('click', () => {
    const v = +b.dataset.v;
    if (!v){ off = true; stop(true); mark(); idle(); startCycle(); return; }
    vol = v; off = false; mark();
    if (player && player.setVolume){ player.setVolume(vol); try { if (player.getPlayerState() !== 1) player.playVideo(); } catch (e) {} }
    else play(shown);
  }));
  mark(); idle(); startCycle();
  return { play, stop, get playing(){ return cur; }, get off(){ return off; }, get shown(){ return shown; } };
};
