/* Calendar: next events from private iCal links (demo events until the Rust ICS fetch is wired in). */
Widgets.calendar = {
  name: "Calendar",
  description: "Your next events from Google or Outlook iCal links.",
  icon: "calendar",
  defaultWidth: 360, minWidth: 280, maxWidth: 700,
  options: [
    { key: "title", label: "Panel title", type: "text", default: "Up next" },
    { key: "icsUrls", label: "iCal links", type: "textarea", default: "", help: "Private iCal (ICS) links, one per line. Google: Settings > your calendar > Secret address in iCal format." },
    { key: "maxEvents", label: "Events shown", type: "range", min: 1, max: 5, step: 1, default: 3 },
  ],

  mount(el, o) {
    const demo = [
      ["22:30 · in 43 min", "Ranked with the squad", "Discord · #gaming", "var(--primary)"],
      ["Sun 11:00", "Brunch", "Borough Market", "var(--chart-4)"],
      ["Mon 09:30", "Stand-up", "Google Meet", "var(--chart-3)"],
      ["Mon 19:00", "Gym", "PureGym", "var(--chart-5)"],
      ["Tue 18:30", "Five-a-side", "Powerleague", "var(--chart-2)"],
    ].slice(0, o.maxEvents);
    el.innerHTML = `
      <div class="label"><span class="dot"></span>${esc(o.title) || "Up next"}</div>
      <div class="events">${demo.map(([when, what, where, c], i) => `
        <div class="ev ${i === 0 ? "next" : ""}"><div class="bar" style="background:${c}"></div>
          <div><div class="when">${when}</div><div class="what">${what}</div><div class="where">${where}</div></div></div>`).join("")}</div>
      ${o.icsUrls.trim() ? "" : `<div class="note">Demo events. Add an iCal link in Settings.</div>`}`;
  },
};
