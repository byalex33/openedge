/* Now playing: Windows media session (Spotify, browsers, any app). Demo track until wired in. */
Widgets.media = {
  name: "Now playing",
  description: "Album art, track, progress and big touch controls.",
  icon: "music",
  defaultWidth: 480, minWidth: 400, maxWidth: 800,
  options: [
    { key: "showSource", label: "Show source app", type: "toggle", default: true },
    { key: "showVolume", label: "Volume slider", type: "toggle", default: true },
    { key: "artGlow", label: "Album colour glow", type: "toggle", default: true },
  ],

  mount(el, o, env) {
    el.classList.add("media");
    el.innerHTML = `
      ${o.artGlow ? `<div class="media-bg"></div>` : ""}
      <div class="label"><span class="dot"></span>Now playing</div>
      <div class="np"><div class="art"></div>
        <div class="track-info">${o.showSource ? `<div class="src">Spotify</div>` : ""}
          <div class="title">Midnight Runway</div><div class="artist">Neon Atlas</div></div></div>
      <div class="progress"><div class="pbar"><i></i></div><div class="ptime"><span class="cur">1:12</span><span>3:58</span></div></div>
      <div class="controls">
        <div class="btn"><svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg></div>
        <div class="btn play"><svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg></div>
        <div class="btn"><svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg></div>
      </div>
      ${o.showVolume ? `<div class="vol"><svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4z"/></svg><div class="pbar"><i></i></div></div>` : ""}`;
    let t = 72; const dur = 238;
    const tick = () => {
      t = (t + 1) % dur;
      el.querySelector(".progress i").style.width = (t / dur * 100) + "%";
      el.querySelector(".cur").textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
    };
    env.every(1000, tick); tick();
  },
};
