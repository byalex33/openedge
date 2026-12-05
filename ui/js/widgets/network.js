/* Network: live download / upload speed of this PC and the ping to a host, from feed:network.
 * Ping is a TCP connect time (port 443), so it works without admin rights.
 */
Widgets.network = {
  name: "Network",
  description: "Ping, live download and upload speed, and a one-minute graph.",
  icon: "network",
  defaultWidth: 380, minWidth: 300, maxWidth: 700,
  defaultEnabled: false,
  options: [
    { key: "pingHost", label: "Ping host", type: "text", default: "1.1.1.1", help: "A name or IP address. openedge times a connection to port 443." },
    { key: "showGraph", label: "Speed graph", type: "toggle", default: true },
  ],

  mount(el, o, env) {
    el.classList.add("netw");
    el.innerHTML = `
      <div class="label"><span class="dot"></span>Network</div>
      <div class="ping"><span class="pv">--</span><small>ms</small><div class="ph"></div></div>
      <div class="rates">
        <div class="chip"><div class="k">↓ Download</div><div class="v dn">--</div></div>
        <div class="chip"><div class="k">↑ Upload</div><div class="v up">--</div></div>
      </div>
      ${o.showGraph ? `<div class="spark"><svg viewBox="0 0 400 120" preserveAspectRatio="none"></svg></div>` : ""}`;
    const q = s => el.querySelector(s), hist = { down: [], up: [], ping: [] };
    const line = (arr, max, color, fill) => {
      if (arr.length < 2) return "";
      const off = 60 - arr.length, pts = arr.map((v, i) => `${((off + i) / 59 * 400).toFixed(1)},${(118 - v / max * 110).toFixed(1)}`).join(" ");
      return `<polygon points="${(off / 59 * 400).toFixed(1)},120 ${pts} 400,120" fill="${fill}"/><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`;
    };
    env.on("feed:network", n => {
      const p = n.ping;
      q(".pv").textContent = p == null ? "--" : Math.round(p);
      q(".ping").className = "ping " + (p == null ? "bad" : p < 40 ? "good" : p < 100 ? "ok" : "bad");
      q(".ph").textContent = p == null ? `${n.pingHost} not reachable` : `to ${n.pingHost}`;
      q(".dn").innerHTML = Feed.fmt.rate(n.down).replace(/ (\S+)$/, " <small>$1</small>");
      q(".up").innerHTML = Feed.fmt.rate(n.up).replace(/ (\S+)$/, " <small>$1</small>");
      for (const k of ["down", "up"]) { hist[k].push(n[k] || 0); if (hist[k].length > 60) hist[k].shift(); }
      if (o.showGraph) {
        const max = Math.max(125000, ...hist.down, ...hist.up) * 1.1;
        q(".spark svg").innerHTML = line(hist.up, max, "var(--chart-4)", "color-mix(in oklch, var(--chart-4) 10%, transparent)") +
          line(hist.down, max, "var(--primary)", "color-mix(in oklch, var(--primary) 12%, transparent)");
      }
    });
  },
};
