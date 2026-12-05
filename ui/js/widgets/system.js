/* System: CPU/GPU load and temperatures. Demo values until the Rust sensor feed is wired in. */
Widgets.system = {
  name: "System",
  description: "CPU and GPU gauges, load history, RAM, FPS and power.",
  icon: "gauge",
  defaultWidth: 480, minWidth: 380, maxWidth: 800,
  options: [
    { key: "tempUnit", label: "Temperature", type: "select", choices: [["C", "°C"], ["F", "°F"]], default: "C" },
    { key: "showGraph", label: "Load history graph", type: "toggle", default: true },
    { key: "showFps", label: "FPS", type: "toggle", default: true },
    { key: "showPower", label: "Power draw", type: "toggle", default: true },
  ],

  mount(el, o, env) {
    const C = 2 * Math.PI * 105, ARC = 0.75;
    const gauge = (id, color, name) => `<div class="gauge" data-g="${id}">
      <svg viewBox="0 0 250 250"><circle class="track" cx="125" cy="125" r="105"/><circle class="bar" cx="125" cy="125" r="105" stroke="${color}"/></svg>
      <div class="center"><div class="val"><span>0</span><small>%</small></div><div class="name">${name}</div></div>
      <div class="temp mono">--</div></div>`;
    el.innerHTML = `
      <div class="label"><span class="dot"></span>System</div>
      <div class="gauges">${gauge("cpu", "var(--primary)", "CPU")}${gauge("gpu", "var(--chart-4)", "GPU")}</div>
      ${o.showGraph ? `<div class="spark"><svg viewBox="0 0 540 120" preserveAspectRatio="none"></svg></div>` : `<div style="flex:1"></div>`}
      <div class="row">
        <div class="chip"><div class="k">RAM &middot; 32 GB</div><div class="v ramv">0</div><div class="ram"><i></i></div></div>
        ${o.showFps ? `<div class="chip"><div class="k">FPS</div><div class="v fps">0</div></div>` : ""}
        ${o.showPower ? `<div class="chip"><div class="k">Power</div><div class="v pwr">0</div></div>` : ""}
      </div>`;
    el.querySelectorAll(".gauge circle").forEach(c => { c.style.strokeDasharray = `${C * ARC} ${C}`; });

    const q = s => el.querySelector(s);
    const walk = (v, lo, hi, s) => Math.max(lo, Math.min(hi, v + (Math.random() - .5) * s));
    const seed = (v, lo, hi, st) => Array.from({ length: 60 }, () => (v = walk(v, lo, hi, st)));
    const hist = { cpu: seed(30, 8, 95, 14), gpu: seed(70, 40, 99, 10) };
    let cpu = 34, gpu = 71, ram = 18.4;
    const temp = c => o.tempUnit === "F" ? `${Math.round(c * 9 / 5 + 32)}°F` : `${Math.round(c)}°C`;
    const setGauge = (id, v, t) => {
      const g = q(`[data-g="${id}"]`);
      g.querySelector(".bar").style.strokeDashoffset = C * ARC * (1 - v / 100);
      g.querySelector(".val span").textContent = Math.round(v);
      g.querySelector(".temp").textContent = temp(t);
    };
    const line = (arr, color, fill) => {
      const pts = arr.map((v, i) => `${(i / (arr.length - 1) * 540).toFixed(1)},${(118 - v / 100 * 112).toFixed(1)}`).join(" ");
      return `<polygon points="0,120 ${pts} 540,120" fill="${fill}"/><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`;
    };
    const tick = () => {
      cpu = walk(cpu, 8, 95, 14); gpu = walk(gpu, 40, 99, 10); ram = walk(ram, 14, 26, 0.6);
      setGauge("cpu", cpu, 42 + cpu * 0.35); setGauge("gpu", gpu, 48 + gpu * 0.25);
      hist.cpu.push(cpu); hist.cpu.shift(); hist.gpu.push(gpu); hist.gpu.shift();
      if (o.showGraph) q(".spark svg").innerHTML =
        line(hist.gpu, "var(--chart-4)", "color-mix(in oklch, var(--chart-4) 10%, transparent)") +
        line(hist.cpu, "var(--primary)", "color-mix(in oklch, var(--primary) 12%, transparent)");
      q(".ramv").innerHTML = `${ram.toFixed(1)} <small>GB</small>`;
      q(".ram i").style.width = (ram / 32 * 100) + "%";
      if (o.showFps) q(".fps").textContent = Math.round(130 + Math.random() * 30);
      if (o.showPower) q(".pwr").innerHTML = `${Math.round(180 + gpu * 2)} <small>W</small>`;
    };
    env.every(1000, tick); tick();
  },
};
