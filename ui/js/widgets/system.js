/* System: CPU/GPU load and temperatures from the feed:system event.
 * Load and RAM come from Windows; GPU from NVIDIA's driver (NVML) or LibreHardwareMonitor;
 * temperatures and power from LibreHardwareMonitor's web server when it is running.
 */
Widgets.system = {
  name: "System",
  description: "CPU and GPU gauges, load history, RAM and power.",
  icon: "gauge",
  defaultWidth: 480, minWidth: 380, maxWidth: 800,
  options: [
    { key: "tempUnit", label: "Temperature", type: "select", choices: [["C", "°C"], ["F", "°F"]], default: "C" },
    { key: "showGraph", label: "Load history graph", type: "toggle", default: true },
    { key: "showPower", label: "GPU power draw", type: "toggle", default: true },
    { key: "lhmNote", type: "note", html: "<b>Temperatures and AMD/Intel GPUs</b> come from LibreHardwareMonitor. Run it, then turn on <b>Options › Remote Web Server</b> (port 8085). NVIDIA load works without it." },
  ],

  mount(el, o, env) {
    const C = 2 * Math.PI * 105, ARC = 0.75;
    const gauge = (id, color, name) => `<div class="gauge" data-g="${id}">
      <svg viewBox="0 0 250 250"><circle class="track" cx="125" cy="125" r="105"/><circle class="bar" cx="125" cy="125" r="105" stroke="${color}"/></svg>
      <div class="center"><div class="val"><span>--</span><small>%</small></div><div class="name">${name}</div></div>
      <div class="temp mono"></div></div>`;
    el.innerHTML = `
      <div class="label"><span class="dot"></span>System</div>
      <div class="gauges">${gauge("cpu", "var(--primary)", "CPU")}${gauge("gpu", "var(--chart-4)", "GPU")}</div>
      ${o.showGraph ? `<div class="spark"><svg viewBox="0 0 540 120" preserveAspectRatio="none"></svg></div>` : `<div style="flex:1"></div>`}
      <div class="row">
        <div class="chip"><div class="k ramk">RAM</div><div class="v ramv">--</div><div class="ram"><i></i></div></div>
        <div class="chip pwrc" style="display:none"><div class="k">GPU power</div><div class="v pwr"></div></div>
      </div>`;
    el.querySelectorAll(".gauge circle").forEach(c => { c.style.strokeDasharray = `${C * ARC} ${C}`; c.style.strokeDashoffset = C * ARC; });

    const q = s => el.querySelector(s);
    const hist = { cpu: [], gpu: [] };
    const temp = c => c == null ? "" : o.tempUnit === "F" ? `${Math.round(c * 9 / 5 + 32)}°F` : `${Math.round(c)}°C`;
    const setGauge = (id, v, t) => {
      const g = q(`[data-g="${id}"]`);
      g.querySelector(".bar").style.strokeDashoffset = C * ARC * (1 - (v || 0) / 100);
      g.querySelector(".val span").textContent = v == null ? "--" : Math.round(v);
      g.querySelector(".temp").textContent = temp(t);
    };
    const line = (arr, color, fill) => {
      if (arr.length < 2) return "";
      const n = 60, off = n - arr.length;
      const pts = arr.map((v, i) => `${((off + i) / (n - 1) * 540).toFixed(1)},${(118 - v / 100 * 112).toFixed(1)}`).join(" ");
      const x0 = (off / (n - 1) * 540).toFixed(1);
      return `<polygon points="${x0},120 ${pts} 540,120" fill="${fill}"/><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`;
    };

    env.on("feed:system", f => {
      setGauge("cpu", f.cpu, f.cpuTemp);
      setGauge("gpu", f.gpu, f.gpuTemp);
      if (f.gpuName) q('[data-g="gpu"] .name').textContent = f.gpuName.replace(/^(NVIDIA |AMD |Intel\(R\) )/, "").replace(/GeForce |Radeon /, "").slice(0, 14);
      hist.cpu.push(f.cpu || 0); if (hist.cpu.length > 60) hist.cpu.shift();
      if (f.gpu != null) { hist.gpu.push(f.gpu); if (hist.gpu.length > 60) hist.gpu.shift(); }
      if (o.showGraph) q(".spark svg").innerHTML =
        line(hist.gpu, "var(--chart-4)", "color-mix(in oklch, var(--chart-4) 10%, transparent)") +
        line(hist.cpu, "var(--primary)", "color-mix(in oklch, var(--primary) 12%, transparent)");
      const used = f.ramUsed / 2 ** 30, total = f.ramTotal / 2 ** 30;
      q(".ramk").innerHTML = `RAM &middot; ${Math.round(total)} GB`;
      q(".ramv").innerHTML = `${used.toFixed(1)} <small>GB</small>`;
      q(".ram i").style.width = (total ? used / total * 100 : 0) + "%";
      const showPwr = o.showPower && f.gpuPower != null;
      q(".pwrc").style.display = showPwr ? "" : "none";
      if (showPwr) q(".pwr").innerHTML = `${Math.round(f.gpuPower)} <small>W</small>`;
    });
  },
};
