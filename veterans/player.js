// YP Veterans video player: YouTube plays the video (Ahoo Live's streams, nothing copied), with YouTube's own
// controls turned off and the site's controls underneath (never over the picture):
// play/pause, a progress bar you can drag, time (or LIVE), goal markers, goal clips with previous/next,
// mute and volume, speed, full screen and "Open on YouTube". Keys: space/K play, ←/→ 5 s, M mute, F full screen.
(function () {
  "use strict";
  const ICONS = {
    play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
    pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/>',
    prev: '<path d="M6 6h2v12H6zM20 6v12l-9-6z" fill="currentColor"/>',
    next: '<path d="M16 6h2v12h-2zM4 6v12l9-6z" fill="currentColor"/>',
    vol: '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a4 4 0 0 1 0 7M18.5 6a7.5 7.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    mute: '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    exit: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    yt: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  const svg = (name, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = s => {
    s = Math.max(0, Math.floor(s || 0));
    const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0");
  };
  const EN = { play: "Play", pause: "Pause", mute: "Mute", unmute: "Unmute", volume: "Volume", full: "Full screen", exit: "Exit full screen",
    live: "Live", prev: "Previous clip", next: "Next clip", speed: "Speed", seek: "Seek", open: "YouTube", openLong: "Open on YouTube",
    error: "This video can't play here.", loading: "Loading…", goal: "Goal" };

  // The YouTube player API, loaded once for the whole page
  let apiReady = null;
  function loadApi() {
    if (window.YT && window.YT.Player) return Promise.resolve(true);
    if (apiReady) return apiReady;
    apiReady = new Promise(resolve => {
      const before = window.onYouTubeIframeAPIReady;
      let done = false;
      const finish = ok => { if (done) return; done = true; if (!ok) apiReady = null; resolve(ok); };
      window.onYouTubeIframeAPIReady = () => { try { if (typeof before === "function") before(); } catch (e) {} finish(!!(window.YT && window.YT.Player)); };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.onerror = () => finish(false);
      document.head.appendChild(s);
      setTimeout(() => finish(!!(window.YT && window.YT.Player)), 9000);
    });
    return apiReady;
  }

  // host: an empty element. opts: { id, title, live, autoplay, poster, clips: [{ start, end, label }], clip,
  //   markers: [{ at, start, label }], start, text: {...}, onClip(i) }
  function create(host, opts) {
    const o = Object.assign({ clips: [], markers: [], text: {} }, opts);
    const T = Object.assign({}, EN, o.text);
    const clipMode = o.clips.length > 0;
    let clip = Math.min(Math.max(o.clip || 0, 0), Math.max(0, o.clips.length - 1));
    let player = null, ready = false, timer = null, dead = false, dragging = false, pending = null, awaitStart = false, rates = [1, 1.5, 2, 0.5], rate = 0;
    host.classList.add("ypp");
    host.classList.toggle("ypp-is-live", !!o.live);
    host.innerHTML = `
      <div class="ypp-stage">
        <div class="ypp-frame"><div></div></div>
        ${o.autoplay ? "" : `<button type="button" class="ypp-poster" aria-label="${esc(T.play)}${o.title ? ": " + esc(o.title) : ""}">
          <img src="https://i.ytimg.com/vi/${esc(o.id)}/hqdefault.jpg" alt="" width="480" height="270" loading="lazy">
          <span class="ypp-big">${svg("play", 30)}</span>
          ${o.title ? `<span class="ypp-ptitle">${esc(o.title)}</span>` : ""}</button>`}
        <span class="ypp-cover" aria-hidden="true"><i></i></span>
        <p class="ypp-msg" role="status" hidden></p>
      </div>
      <div class="ypp-bar">
        ${o.live ? "" : `<div class="ypp-track">
          <div class="ypp-rail"><span class="ypp-buf"></span><span class="ypp-fill"></span></div>
          <input class="ypp-seek" type="range" min="0" max="1000" step="1" value="0" aria-label="${esc(T.seek)}">
          <div class="ypp-marks"></div>
        </div>`}
        <div class="ypp-row">
          <button type="button" class="ypp-btn ypp-pp" aria-label="${esc(T.play)}">${svg("play")}</button>
          ${clipMode && o.clips.length > 1 ? `<button type="button" class="ypp-btn ypp-prev" aria-label="${esc(T.prev)}">${svg("prev", 18)}</button>
            <button type="button" class="ypp-btn ypp-next" aria-label="${esc(T.next)}">${svg("next", 18)}</button>` : ""}
          ${o.live ? `<span class="ypp-live"><i></i>${esc(T.live)}</span>` : `<span class="ypp-time" dir="ltr">0:00 / 0:00</span>`}
          ${clipMode ? `<span class="ypp-clip"></span>` : ""}
          <span class="ypp-sp"></span>
          <button type="button" class="ypp-btn ypp-mute" aria-label="${esc(T.mute)}">${svg("vol")}</button>
          <input class="ypp-vol" type="range" min="0" max="100" value="100" aria-label="${esc(T.volume)}">
          ${o.live ? "" : `<button type="button" class="ypp-btn ypp-rate" aria-label="${esc(T.speed)}">1×</button>`}
          <a class="ypp-btn ypp-yt" href="https://www.youtube.com/watch?v=${esc(o.id)}" target="_blank" rel="noopener" aria-label="${esc(T.openLong)}">${svg("yt", 18)}<span>${esc(T.open)}</span></a>
          <button type="button" class="ypp-btn ypp-fs" aria-label="${esc(T.full)}">${svg("full")}</button>
        </div>
      </div>`;
    const $ = s => host.querySelector(s);
    const pp = $(".ypp-pp"), seek = $(".ypp-seek"), fill = $(".ypp-fill"), buf = $(".ypp-buf"), time = $(".ypp-time"), msg = $(".ypp-msg");
    const muteBtn = $(".ypp-mute"), vol = $(".ypp-vol"), rateBtn = $(".ypp-rate"), fsBtn = $(".ypp-fs"), yt = $(".ypp-yt"), clipLbl = $(".ypp-clip");
    const canFull = !!(host.requestFullscreen || host.webkitRequestFullscreen);
    if (!canFull) fsBtn.hidden = true;

    const range = () => {
      if (clipMode) { const c = o.clips[clip]; return [c.start, c.end]; }
      const d = ready && player.getDuration ? player.getDuration() : 0;
      return [0, d || 0];
    };
    const say = text => { msg.textContent = text || ""; msg.hidden = !text; };
    const showError = () => {
      say(T.error);
      msg.innerHTML = `${esc(T.error)} <a href="${esc(yt.href)}" target="_blank" rel="noopener">${esc(T.openLong)}</a>`;
    };
    function markClip() {
      if (!clipMode) return;
      const c = o.clips[clip];
      clipLbl.textContent = c.label || "";
      const p = $(".ypp-prev"), n = $(".ypp-next");
      if (p) p.disabled = clip === 0;
      if (n) n.disabled = clip === o.clips.length - 1;
      yt.href = "https://www.youtube.com/watch?v=" + o.id + "&t=" + Math.floor(c.start) + "s";
      if (typeof o.onClip === "function") o.onClip(clip);
    }
    function drawMarks() {
      const box = $(".ypp-marks");
      if (!box) return;
      const [a, b] = range();
      const list = clipMode ? [] : o.markers;
      box.innerHTML = b > a ? list.filter(m => m.at >= a && m.at <= b).map((m, i) => `<button type="button" class="ypp-mark" data-mk="${i}" style="inset-inline-start:${((m.at - a) / (b - a) * 100).toFixed(2)}%" aria-label="${esc(m.label || T.goal)}" title="${esc(m.label || T.goal)}"></button>`).join("") : "";
    }
    function tick() {
      if (!ready || dead) return;
      let state = -1;
      try { state = player.getPlayerState(); } catch (e) { return; }
      const playing = state === 1 || state === 3;
      pp.innerHTML = svg(playing ? "pause" : "play");
      pp.setAttribute("aria-label", playing ? T.pause : T.play);
      host.classList.toggle("ypp-playing", playing);
      if (o.live) return;
      const [a, b] = range();
      const now = player.getCurrentTime() || 0;
      const frac = b > a ? Math.min(1, Math.max(0, (now - a) / (b - a))) : 0;
      if (!dragging) { seek.value = Math.round(frac * 1000); fill.style.width = (frac * 100) + "%"; }
      const loaded = player.getVideoLoadedFraction ? player.getVideoLoadedFraction() : 0, dur = player.getDuration() || 0;
      buf.style.width = (b > a && dur ? Math.min(100, Math.max(0, (loaded * dur - a) / (b - a) * 100)) : 0) + "%";
      time.textContent = fmt(now - a) + " / " + fmt(b - a);
      seek.setAttribute("aria-valuetext", fmt(now - a) + " / " + fmt(b - a));
      if (!$(".ypp-mark") && o.markers.length && b) drawMarks();
      if (clipMode && playing) {
        // Still on the way to the clip just asked for (YouTube reports the old time for a moment)
        if (pending !== null) { if (Math.abs(now - pending) < 3) { pending = null; host.classList.remove("ypp-cueing"); } else return; }
        if (now >= b - .2) {
          if (clip < o.clips.length - 1) playClip(clip + 1, b);
          else { player.pauseVideo(); player.seekTo(b, true); }
        }
      }
    }
    function startTimer() { if (!timer) timer = setInterval(tick, 250); }
    // A clip that hasn't started after 12 s: say so, with a link to that moment on YouTube
    let cueTimer = null;
    function watchCue() {
      clearTimeout(cueTimer);
      cueTimer = setTimeout(() => {
        if (dead || !host.classList.contains("ypp-cueing")) return;
        host.classList.remove("ypp-cueing");
        showError();
      }, 12000);
    }
    function playClip(i, after) {
      if (!clipMode) return;
      clip = Math.min(Math.max(i, 0), o.clips.length - 1);
      const c = o.clips[clip];
      markClip();
      if (!ready) { if (!player) boot(); return; }
      // Two goals close together: carry on from where the clip before ended instead of replaying those seconds.
      // Jumping within the video that is already open (loading it again at a time leaves YouTube unstarted).
      const from = after ? Math.max(c.start, Math.min(after, c.end - 5)) : c.start;
      pending = from;
      say("");
      host.classList.add("ypp-cueing"); watchCue();
      player.seekTo(from, true);
      player.playVideo();
      setTimeout(tick, 60);
    }
    function boot() {
      if (player || dead) return;
      const poster = $(".ypp-poster");
      if (poster) poster.remove();
      say(T.loading);
      loadApi().then(ok => {
        if (dead) return;
        if (!ok) { showError(); return; }
        const c = clipMode ? o.clips[clip] : null;
        const vars = { autoplay: 1, controls: 0, rel: 0, playsinline: 1, iv_load_policy: 3, disablekb: 1, fs: 0, origin: location.origin };
        // The first clip opens at its time (how the site's videos always started); if YouTube doesn't land there,
        // the player jumps there itself once the video is playing
        if (c) vars.start = Math.floor(c.start);
        else if (o.start) vars.start = Math.floor(o.start);
        try {
          player = new YT.Player($(".ypp-frame > div"), {
            host: "https://www.youtube-nocookie.com", videoId: o.id, playerVars: vars,
            events: {
              onReady: ev => {
                if (dead) return;
                ready = true; say("");
                const f = host.querySelector("iframe");
                if (f) { f.title = o.title || "Video"; f.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen"); }
                // A clip: the cover stays until the picture is at the goal
                if (c) { awaitStart = true; pending = o.clips[clip].start; host.classList.add("ypp-cueing"); watchCue(); }
                ev.target.playVideo();
                startTimer(); tick(); drawMarks(); markClip();
              },
              onError: () => { if (!dead) showError(); },
              onStateChange: ev => {
                if (dead) return;
                if (ev.data === 1 && awaitStart) {
                  awaitStart = false;
                  pending = o.clips[clip].start;
                  if (Math.abs((ev.target.getCurrentTime() || 0) - pending) > 3) ev.target.seekTo(pending, true);
                }
                tick();
              }
            }
          });
        } catch (e) { showError(); }
      });
    }
    const toggle = () => {
      if (!player) { boot(); return; }
      if (!ready) return;
      const s = player.getPlayerState();
      if (s === 1 || s === 3) player.pauseVideo(); else player.playVideo();
      setTimeout(tick, 50);
    };
    const seekBy = d => { if (!ready || o.live) return; const [a, b] = range(); player.seekTo(Math.min(b, Math.max(a, (player.getCurrentTime() || 0) + d)), true); setTimeout(tick, 50); };
    const setMuted = m => {
      if (!ready) return;
      if (m) player.mute(); else { player.unMute(); if (+vol.value === 0) { vol.value = 60; player.setVolume(60); } }
      muteBtn.innerHTML = svg(m ? "mute" : "vol");
      muteBtn.setAttribute("aria-label", m ? T.unmute : T.mute);
    };
    const isFull = () => (document.fullscreenElement || document.webkitFullscreenElement) === host;
    const toggleFull = () => {
      if (isFull()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else (host.requestFullscreen || host.webkitRequestFullscreen).call(host);
    };
    const onFull = () => {
      fsBtn.innerHTML = svg(isFull() ? "exit" : "full");
      fsBtn.setAttribute("aria-label", isFull() ? T.exit : T.full);
      host.classList.toggle("ypp-full", isFull());
    };
    document.addEventListener("fullscreenchange", onFull);
    document.addEventListener("webkitfullscreenchange", onFull);

    pp.onclick = toggle;
    const poster = $(".ypp-poster");
    if (poster) poster.onclick = boot;
    const pv = $(".ypp-prev"), nx = $(".ypp-next");
    if (pv) pv.onclick = () => playClip(clip - 1);
    if (nx) nx.onclick = () => playClip(clip + 1);
    if (seek) {
      seek.oninput = () => { dragging = true; fill.style.width = (seek.value / 10) + "%"; const [a, b] = range(); time.textContent = fmt((b - a) * seek.value / 1000) + " / " + fmt(b - a); };
      seek.onchange = () => {
        dragging = false;
        if (!player) { boot(); return; }
        if (!ready) return;
        const [a, b] = range();
        player.seekTo(a + (b - a) * seek.value / 1000, true);
        setTimeout(tick, 50);
      };
      $(".ypp-marks").onclick = e => {
        const mk = e.target.closest("[data-mk]");
        if (!mk || !ready) return;
        const m = o.markers.filter(x => { const [a, b] = range(); return x.at >= a && x.at <= b; })[+mk.dataset.mk];
        if (m) { player.seekTo(Math.max(0, m.start ?? m.at - 30), true); player.playVideo(); setTimeout(tick, 50); }
      };
    }
    muteBtn.onclick = () => { if (ready) setMuted(!player.isMuted()); };
    vol.oninput = () => { if (!ready) return; player.setVolume(+vol.value); setMuted(+vol.value === 0); };
    if (rateBtn) rateBtn.onclick = () => {
      if (!ready) return;
      rate = (rate + 1) % rates.length;
      player.setPlaybackRate(rates[rate]);
      rateBtn.textContent = rates[rate] + "×";
    };
    fsBtn.onclick = toggleFull;
    host.addEventListener("keydown", e => {
      if (e.target.closest("input, a") && !["k", "m", "f"].includes(e.key.toLowerCase())) return;
      const k = e.key.toLowerCase();
      if (k === " " && e.target.closest("button")) return;
      if (k === " " || k === "k") { e.preventDefault(); toggle(); }
      else if (k === "arrowright") { e.preventDefault(); seekBy(5); }
      else if (k === "arrowleft") { e.preventDefault(); seekBy(-5); }
      else if (k === "m") { e.preventDefault(); if (ready) setMuted(!player.isMuted()); }
      else if (k === "f" && canFull) { e.preventDefault(); toggleFull(); }
    });
    markClip();
    if (o.autoplay) boot();
    // For checking: what YouTube reports (state, time) without reaching into the player
    host.yppState = () => { try { return ready ? { state: player.getPlayerState(), now: player.getCurrentTime(), dur: player.getDuration() } : { ready: false }; } catch (e) { return { err: String(e) }; } };

    return {
      el: host,
      playClip: i => playClip(i),
      seekTo: s => { if (ready) { player.seekTo(s, true); player.playVideo(); } },
      destroy() {
        dead = true;
        clearInterval(timer); clearTimeout(cueTimer);
        document.removeEventListener("fullscreenchange", onFull);
        document.removeEventListener("webkitfullscreenchange", onFull);
        if (isFull()) try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {}
        try { if (player && player.destroy) player.destroy(); } catch (e) {}
        host.innerHTML = "";
        host.classList.remove("ypp", "ypp-playing", "ypp-is-live", "ypp-full");
      }
    };
  }
  window.YPPlayer = { create, loadApi };
})();
