/* Now playing: the Windows media session (Spotify, browsers, any app in the Windows volume
 * flyout) from feed:media, with play/pause, skip and the master volume.
 */
Widgets.media = {
  name: "Now playing",
  description: "Album art, track, progress, big touch controls and volume.",
  icon: "music",
  defaultWidth: 480, minWidth: 400, maxWidth: 800,
  options: [
    { key: "showSource", label: "Show source app", type: "toggle", default: true },
    { key: "showVolume", label: "Volume slider", type: "toggle", default: true },
    { key: "artGlow", label: "Album colour glow", type: "toggle", default: true },
  ],

  mount(el, o, env) {
    const ICON = {
      prev: '<path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/>', next: '<path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/>',
      pause: '<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>', play: '<path d="M7 4.5v15l12.5-7.5z"/>',
    };
    el.classList.add("media");
    el.innerHTML = `
      ${o.artGlow ? `<div class="media-bg"></div>` : ""}
      <div class="label"><span class="dot"></span>Now playing</div>
      <div class="np"><div class="art"><img alt="" hidden></div>
        <div class="track-info">${o.showSource ? `<div class="src"></div>` : ""}
          <div class="title">Nothing playing</div><div class="artist">Play something in Spotify, a browser or any media app.</div></div></div>
      <div class="progress"><div class="pbar"><i style="width:0"></i></div><div class="ptime"><span class="cur">0:00</span><span class="dur">0:00</span></div></div>
      <div class="controls">
        <button class="btn" data-a="prev" aria-label="Previous"><svg viewBox="0 0 24 24">${ICON.prev}</svg></button>
        <button class="btn play" data-a="playpause" aria-label="Play or pause"><svg viewBox="0 0 24 24">${ICON.play}</svg></button>
        <button class="btn" data-a="next" aria-label="Next"><svg viewBox="0 0 24 24">${ICON.next}</svg></button>
      </div>
      ${o.showVolume ? `<div class="vol"><svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4z"/></svg><div class="pbar vbar"><i style="width:0"></i></div></div>` : ""}`;

    const q = s => el.querySelector(s);
    let cur = null, dragging = false, lastArt = "";
    const act = (action, value) => Feed.invoke("media_control", { action, value }).catch(e => console.warn(e));
    el.querySelectorAll("[data-a]").forEach(b => b.onclick = () => act(b.dataset.a));

    // Volume: tap or drag along the bar.
    const vbar = q(".vbar");
    if (vbar) {
      const setFrom = e => {
        const r = vbar.getBoundingClientRect(), v = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        vbar.querySelector("i").style.width = v * 100 + "%";
        return v;
      };
      let pending = null, sendTimer = null;
      const send = v => { pending = v; if (!sendTimer) sendTimer = setTimeout(() => { act("volume", pending); sendTimer = null; }, 60); };
      vbar.parentElement.addEventListener("pointerdown", e => { dragging = true; vbar.parentElement.setPointerCapture(e.pointerId); send(setFrom(e)); });
      vbar.parentElement.addEventListener("pointermove", e => { if (dragging) send(setFrom(e)); });
      ["pointerup", "pointercancel"].forEach(t => vbar.parentElement.addEventListener(t, () => { dragging = false; }));
    }

    env.on("feed:media", f => {
      cur = f;
      el.classList.toggle("idle", !f.available);
      if (q(".src")) q(".src").textContent = f.available ? f.source : "";
      q(".title").textContent = f.available ? (f.title || "Unknown track") : "Nothing playing";
      q(".artist").textContent = f.available ? (f.artist || f.album || "") : (Feed.isApp ? "Play something in Spotify, a browser or any media app." : "");
      q(".progress i").style.width = f.duration ? Math.min(100, f.position / f.duration * 100) + "%" : "0";
      q(".cur").textContent = Feed.fmt.dur(f.position);
      q(".dur").textContent = Feed.fmt.dur(f.duration);
      q(".play svg").innerHTML = f.playing ? ICON.pause : ICON.play;
      if (vbar && !dragging && f.volume != null) vbar.querySelector("i").style.width = f.volume * 100 + "%";
      const art = f.available && f.art && f.art.startsWith("data:image/") ? f.art : "";
      if (art !== lastArt) {
        lastArt = art;
        const img = q(".art img");
        img.hidden = !art; if (art) img.src = art;
        q(".art").classList.toggle("has-art", !!art);
        const bg = q(".media-bg");
        if (bg) bg.style.background = art ? `center / cover url("${art}")` : "";
      }
    });
  },
};
