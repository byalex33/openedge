/* Discord voice: who is in your voice channel, who is talking, and big mute / deafen buttons.
 * Talks to the Discord desktop app over its local RPC socket (Rust side, feed:discord).
 * Discord only allows this for apps you make yourself and are a tester of: see the steps below.
 */
Widgets.discord = {
  name: "Discord voice",
  description: "Your voice channel, who is speaking, and mute / deafen buttons.",
  icon: "voice",
  defaultWidth: 420, minWidth: 320, maxWidth: 800,
  defaultEnabled: false,
  options: [
    { key: "setup", type: "note", html: `<b>One-time setup</b> (Discord only lets the RPC voice API talk to your own app):<ol>
      <li>Open <b>discord.com/developers/applications</b> and make a <b>New Application</b> (any name).</li>
      <li>In <b>OAuth2</b>, add the redirect <code>http://localhost</code> and save.</li>
      <li>In <b>App Testers</b>, add your own Discord account and accept the invite.</li>
      <li>Copy the <b>Client ID</b> and <b>Client Secret</b> into the fields below.</li>
      <li>Keep the Discord desktop app open. The first time, Discord asks you to <b>Authorize</b>.</li></ol>` },
    { key: "clientId", label: "Client ID", type: "text", default: "" },
    { key: "clientSecret", label: "Client Secret", type: "secret", secret: "discord_client_secret", help: "Stored in the Windows Credential Manager, never in the settings file." },
    { key: "showNames", label: "Names under avatars", type: "toggle", default: true },
  ],

  mount(el, o, env) {
    el.classList.add("discw");
    el.innerHTML = `<div class="label"><span class="dot"></span>Discord voice<span class="chan"></span></div><div class="dbody"></div>
      <div class="dctl">
        <button class="btn dbtn" data-k="mute" aria-label="Mute"><svg viewBox="0 0 24 24"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="slash" d="M4 4l16 16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg><span>Mute</span></button>
        <button class="btn dbtn" data-k="deaf" aria-label="Deafen"><svg viewBox="0 0 24 24"><path d="M4 14v-2a8 8 0 0 1 16 0v2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="3" y="13" width="5" height="7" rx="2"/><rect x="16" y="13" width="5" height="7" rx="2"/><path class="slash" d="M4 4l16 16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg><span>Deafen</span></button>
      </div>`;
    const body = el.querySelector(".dbody"), chan = el.querySelector(".chan"), ctl = el.querySelector(".dctl");
    let state = {};
    ctl.querySelectorAll("[data-k]").forEach(b => b.onclick = () => {
      if (state.state !== "ready") return;
      const k = b.dataset.k;
      Feed.invoke("discord_set", k === "mute" ? { mute: !state.mute } : { deaf: !state.deaf }).catch(e => console.warn(e));
    });
    const empty = (t, p) => `<div class="empty-state"><b>${esc(t)}</b><p>${esc(p)}</p></div>`;
    env.on("feed:discord", d => {
      state = d || {};
      ctl.style.display = state.state === "ready" ? "" : "none";
      chan.textContent = state.state === "ready" && state.channel ? state.channel : "";
      if (state.state === "setup") return body.innerHTML = empty("Set up Discord", state.message || "Add your Client ID and Client Secret in Settings.");
      if (state.state === "offline") return body.innerHTML = empty("Discord is closed", state.message || "Open the Discord desktop app.");
      if (state.state === "authorize") return body.innerHTML = empty("Check Discord", state.message || "Discord is asking you to authorize openedge.");
      if (state.state === "error") return body.innerHTML = empty("Discord error", state.message || "Something went wrong. Trying again soon.");
      if (state.state !== "ready") return body.innerHTML = empty("Connecting…", "Looking for the Discord app.");
      ctl.querySelector('[data-k="mute"]').classList.toggle("on", !!state.mute);
      ctl.querySelector('[data-k="deaf"]').classList.toggle("on", !!state.deaf);
      if (!state.channel) return body.innerHTML = empty("Not in a voice channel", "Join a channel in Discord and it shows up here.");
      const people = (state.members || []).slice().sort((a, b) => (b.speaking - a.speaking) || a.name.localeCompare(b.name));
      body.innerHTML = `<div class="people">${people.map(m => {
        const av = Feed.safeUrl(m.avatar);
        return `<div class="person ${m.speaking ? "speaking" : ""} ${m.muted || m.deafened ? "muted" : ""}">
          <div class="av">${av ? `<img src="${esc(av)}" alt="">` : `<span>${esc((m.name || "?").slice(0, 1).toUpperCase())}</span>`}
            ${m.deafened || m.muted ? `<i class="badge"><svg viewBox="0 0 24 24">${m.deafened ? '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/>' : '<path d="M12 4v9"/>'}<path d="M5 5l14 14"/></svg></i>` : ""}</div>
          ${o.showNames ? `<div class="pn">${esc(m.name)}</div>` : ""}</div>`;
      }).join("")}</div>`;
    });
  },
};
