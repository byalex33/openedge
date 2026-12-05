/* Smart lights (no Home Assistant): Philips Hue rooms, Nanoleaf, LIFX and Govee. Scene
 * buttons, on / off, a brightness slider and a colour wheel. Keys stay in the credential
 * store (Rust side: lights_list, lights_set, lights_scene, lights_pair).
 */
Widgets.lights = {
  name: "Smart lights",
  description: "Scenes, on/off, brightness and colour for Philips Hue, Nanoleaf, LIFX and Govee.",
  icon: "bulb",
  defaultWidth: 520, minWidth: 360, maxWidth: 1000,
  defaultEnabled: false,
  options: [
    { key: "hueHost", label: "Hue bridge address", type: "text", default: "", help: "The bridge's IP address (Hue app › Settings › Bridges › i)." },
    { key: "huePair", type: "action", label: "Pair Hue", help: "Press the round button on the bridge, then tap Pair within 30 seconds.", command: "lights_pair", args: { vendor: "hue" }, secret: "hue_user", unpair: "lights_unpair" },
    { key: "nanoHost", label: "Nanoleaf address", type: "text", default: "", help: "The panels' IP address (Nanoleaf app › device › Settings › Device info)." },
    { key: "nanoPair", type: "action", label: "Pair Nanoleaf", help: "Hold the power button 5-7 seconds until the light flashes, then tap Pair within 30 seconds.", command: "lights_pair", args: { vendor: "nanoleaf" }, secret: "nanoleaf_token", unpair: "lights_unpair" },
    { key: "lifxToken", label: "LIFX token", type: "secret", secret: "lifx_token", help: "From cloud.lifx.com › Settings › Personal access tokens." },
    { key: "goveeKey", label: "Govee API key", type: "secret", secret: "govee_key", help: "Govee Home app › Profile › Settings › Apply for API key (sent by email)." },
    { key: "only", label: "Show only", type: "textarea", default: "", help: "Room or light names to show, one per line. Empty shows all." },
  ],

  mount(el, o, env) {
    el.classList.add("lgw");
    el.innerHTML = `<div class="label"><span class="dot"></span>Lights</div><div class="lgbody"></div><div class="lgpick" hidden></div>`;
    const body = el.querySelector(".lgbody"), pick = el.querySelector(".lgpick");
    let d = null, err = "", sel = null;
    const empty = (t, p) => `<div class="empty-state"><b>${esc(t)}</b><p>${esc(p)}</p></div>`;
    const only = String(o.only || "").split("\n").map(s => s.trim().toLowerCase()).filter(Boolean);
    const VEND = { hue: "Hue", nanoleaf: "Nanoleaf", lifx: "LIFX", govee: "Govee" };

    function draw() {
      if (err && !d) return body.innerHTML = empty("Lights unavailable", err);
      if (!d) return body.innerHTML = empty("Loading…", "");
      if (d.setup) return body.innerHTML = empty("Connect your lights", "Pair a Hue bridge or Nanoleaf, or add a LIFX token or Govee key in Settings › Smart lights.");
      const lights = d.lights.filter(l => !only.length || only.includes(String(l.name).toLowerCase()));
      body.innerHTML = `${d.scenes.length ? `<div class="lgscenes">${d.scenes.slice(0, 10).map((s, i) => `<button type="button" class="chip-btn" data-sc="${i}">${esc(s.name)}</button>`).join("")}</div>` : ""}
        <div class="lglist">${lights.map((l, i) => `<div class="lgl ${l.on ? "on" : ""} ${l.offline ? "off" : ""}" data-i="${d.lights.indexOf(l)}">
          <button type="button" class="lgsw" data-t aria-label="Turn ${esc(l.name)} ${l.on ? "off" : "on"}"><svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/></svg></button>
          <div class="grow"><div class="t1">${esc(l.name)}</div><div class="t2">${VEND[l.vendor]}${l.bri != null && l.on ? ` · ${l.bri}%` : l.on === null ? " · tap to set" : ""}</div>
            <input type="range" min="1" max="100" value="${l.bri ?? 50}" data-b aria-label="${esc(l.name)} brightness"></div>
          ${l.color ? `<button type="button" class="lgc" data-c aria-label="${esc(l.name)} colour"></button>` : ""}</div>`).join("") || `<p class="pm">No lights match the names in Settings.</p>`}</div>
        ${d.errors.length ? `<p class="pm error">${d.errors.map(esc).join("<br>")}</p>` : ""}`;
      body.querySelectorAll("[data-sc]").forEach(b => b.onclick = () => { const s = d.scenes[+b.dataset.sc]; run("lights_scene", { vendor: s.vendor, id: s.id }); });
      body.querySelectorAll(".lgl").forEach(row => {
        const l = d.lights[+row.dataset.i];
        row.querySelector("[data-t]").onclick = () => { l.on = !l.on; row.classList.toggle("on", l.on); run("lights_set", { vendor: l.vendor, id: l.id, on: l.on }); };
        row.querySelector("[data-b]").onchange = e => { l.bri = +e.target.value; l.on = true; row.classList.add("on"); run("lights_set", { vendor: l.vendor, id: l.id, bri: l.bri }); };
        const c = row.querySelector("[data-c]"); if (c) c.onclick = () => openPick(l);
      });
    }

    // Colour wheel: tap anywhere on the ring (hue = angle, saturation = distance from the centre).
    function openPick(l) {
      sel = l; pick.hidden = false;
      pick.innerHTML = `<div class="tkbh"><b>${esc(l.name)}</b><button type="button" class="chip-btn" data-x>Done</button></div>
        <div class="wheel"><i class="dotsel" hidden></i></div>
        <div class="lgsw-row">${[["Warm", 30, 60], ["Daylight", 45, 10], ["Red", 0, 100], ["Purple", 280, 90], ["Blue", 220, 100], ["Green", 130, 100]].map(([n, h, s]) => `<button type="button" class="chip-btn" data-h="${h}" data-s="${s}">${n}</button>`).join("")}</div>`;
      const wheel = pick.querySelector(".wheel"), dot = pick.querySelector(".dotsel");
      const set = (h, s) => { run("lights_set", { vendor: l.vendor, id: l.id, hue: h, sat: s, on: true }); dot.hidden = false; const a = (h - 90) * Math.PI / 180; dot.style.left = 50 + Math.cos(a) * s / 2 + "%"; dot.style.top = 50 + Math.sin(a) * s / 2 + "%"; };
      wheel.onclick = e => {
        const r = wheel.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        const h = (Math.atan2(y, x) * 180 / Math.PI + 90 + 360) % 360, s = Math.min(100, Math.hypot(x, y) / (r.width / 2) * 100);
        set(Math.round(h), Math.round(s));
      };
      pick.querySelectorAll("[data-h]").forEach(b => b.onclick = () => set(+b.dataset.h, +b.dataset.s));
      pick.querySelector("[data-x]").onclick = () => { pick.hidden = true; sel = null; };
    }

    async function run(cmd, args) {
      if (env.preview) return;
      try { await Feed.invoke(cmd, args); err = ""; setTimeout(() => load(true), 1200); }
      catch (e) { err = String(e.message || e); if (d) { d.errors = [err]; draw(); } }
    }
    async function load(fresh) {
      if (sel) return;   // do not redraw under the colour wheel
      try { d = await Feed.invoke("lights_list", { fresh: !!fresh }); err = ""; } catch (e) { err = String(e.message || e); }
      draw();
    }
    draw(); load(false);
    env.every(30000, () => load(false));
  },
};
