/* Calendar: next events from private iCal (ICS) links. Handles all-day events, UTC and local
 * times, simple repeats (daily / weekly with days / monthly / yearly, interval, count, until)
 * and skipped dates. Times with a TZID are read as this PC's time zone.
 */
window.ICS = (() => {
  const unfold = t => t.replace(/\r?\n[ \t]/g, "");
  const unescape = v => v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1");
  function date(v, params) {
    const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);
    if (!m) return null;
    const [, y, mo, d, h, mi, s, z] = m;
    if (!h) return { t: new Date(+y, mo - 1, +d), allDay: true };
    return { t: z ? new Date(Date.UTC(+y, mo - 1, +d, +h, +mi, +s)) : new Date(+y, mo - 1, +d, +h, +mi, +s), allDay: /VALUE=DATE(;|$)/.test(params) };
  }
  function parse(text, color) {
    const out = [];
    let ev = null;
    for (const line of unfold(text).split(/\r?\n/)) {
      if (line === "BEGIN:VEVENT") { ev = { ex: [] }; continue; }
      if (line === "END:VEVENT") { if (ev && ev.start) out.push({ ...ev, color }); ev = null; continue; }
      if (!ev) continue;
      const i = line.indexOf(":"); if (i < 0) continue;
      const [name, ...p] = line.slice(0, i).split(";"), params = p.join(";"), v = line.slice(i + 1);
      if (name === "DTSTART") { const d = date(v, params); if (d) { ev.start = d.t; ev.allDay = d.allDay; } }
      else if (name === "DTEND") { const d = date(v, params); if (d) ev.end = d.t; }
      else if (name === "SUMMARY") ev.summary = unescape(v);
      else if (name === "LOCATION") ev.location = unescape(v);
      else if (name === "RRULE") ev.rrule = Object.fromEntries(v.split(";").map(kv => kv.split("=")));
      else if (name === "EXDATE") v.split(",").forEach(x => { const d = date(x, params); if (d) ev.ex.push(+d.t); });
      else if (name === "STATUS" && v === "CANCELLED") ev.cancelled = true;
    }
    return out.filter(e => !e.cancelled);
  }
  const DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  /** Occurrences that end after `from`, up to `to`. */
  function expand(e, from, to) {
    const len = (e.end || e.start) - e.start, res = [];
    const push = s => { if (!e.ex.includes(+s) && +s + len > +from && s <= to) res.push({ ...e, start: s, end: new Date(+s + len) }); };
    if (!e.rrule) { push(e.start); return res; }
    const r = e.rrule, every = +r.INTERVAL || 1, until = r.UNTIL ? date(r.UNTIL, "").t : null, count = +r.COUNT || Infinity;
    const byday = r.BYDAY ? r.BYDAY.split(",").map(d => DAYS.indexOf(d.slice(-2))) : null;
    let n = 0, cur = new Date(e.start);
    for (let guard = 0; guard < 2000 && cur <= to && n < count; guard++) {
      if (until && cur > until) break;
      if (r.FREQ === "WEEKLY" && byday) {
        const wk = new Date(cur); wk.setDate(wk.getDate() - wk.getDay());
        for (const d of byday.slice().sort()) {
          const s = new Date(wk); s.setDate(wk.getDate() + d); s.setHours(e.start.getHours(), e.start.getMinutes(), e.start.getSeconds());
          if (s < e.start || (until && s > until) || n >= count) continue;
          n++; push(s);
        }
        cur.setDate(cur.getDate() + 7 * every); continue;
      }
      n++; push(new Date(cur));
      if (r.FREQ === "DAILY") cur.setDate(cur.getDate() + every);
      else if (r.FREQ === "WEEKLY") cur.setDate(cur.getDate() + 7 * every);
      else if (r.FREQ === "MONTHLY") cur.setMonth(cur.getMonth() + every);
      else if (r.FREQ === "YEARLY") cur.setFullYear(cur.getFullYear() + every);
      else break;
    }
    return res;
  }
  return { parse, expand };
})();

Widgets.calendar = {
  name: "Calendar",
  description: "Your next events from Google or Outlook iCal links.",
  icon: "calendar",
  defaultWidth: 360, minWidth: 280, maxWidth: 700,
  options: [
    { key: "title", label: "Panel title", type: "text", default: "Up next" },
    { key: "icsUrls", label: "iCal links", type: "textarea", default: "", help: "Private iCal (ICS) links, one per line. Google: Settings › your calendar › Secret address in iCal format. Outlook: Settings › Calendar › Shared calendars › Publish." },
    { key: "maxEvents", label: "Events shown", type: "range", min: 1, max: 5, step: 1, default: 3 },
    { key: "days", label: "Look ahead", type: "range", min: 1, max: 30, step: 1, unit: "days", default: 14 },
  ],

  mount(el, o, env) {
    const COLORS = ["var(--primary)", "var(--chart-4)", "var(--chart-3)", "var(--chart-5)", "var(--chart-2)"];
    const urls = o.icsUrls.split(/\s+/).map(u => u.trim().replace(/^webcal:/i, "https:")).filter(u => /^https:\/\//i.test(u));
    el.innerHTML = `<div class="label"><span class="dot"></span>${esc(o.title) || "Up next"}</div><div class="events"></div><div class="note"></div>`;
    const list = el.querySelector(".events"), note = el.querySelector(".note");

    const when = e => {
      const now = new Date(), d = e.start, today = d.toDateString() === now.toDateString();
      const tmr = new Date(now); tmr.setDate(now.getDate() + 1);
      const day = today ? "" : d.toDateString() === tmr.toDateString() ? "Tomorrow " : d.toLocaleDateString("en-GB", { weekday: "short", day: d - now > 6 * 864e5 ? "numeric" : undefined, month: d - now > 6 * 864e5 ? "short" : undefined }) + " ";
      if (e.allDay) return `${day || "Today "}· all day`;
      const t = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
      if (d <= now && e.end > now) return `Now · until ${e.end.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
      const mins = Math.round((d - now) / 60000);
      return today && mins < 120 ? `${t} · in ${mins} min` : `${day}${t}`;
    };
    const draw = evs => {
      list.innerHTML = evs.slice(0, o.maxEvents).map((e, i) => `
        <div class="ev ${i === 0 ? "next" : ""}"><div class="bar" style="background:${e.color}"></div>
          <div style="min-width:0"><div class="when">${esc(when(e))}</div><div class="what">${esc(e.summary || "Busy")}</div>${e.location ? `<div class="where">${esc(e.location)}</div>` : ""}</div></div>`).join("")
        || `<div class="empty-state"><b>Nothing coming up</b><p>No events in the next ${o.days} days.</p></div>`;
    };

    const demo = () => {
      const at = (d, h, m) => { const t = new Date(); t.setDate(t.getDate() + d); t.setHours(h, m, 0, 0); return t; };
      const soon = new Date(Date.now() + 43 * 60000);
      return [[soon, "Ranked with the squad", "Discord · #gaming", COLORS[0]], [at(1, 11, 0), "Brunch", "Borough Market", COLORS[3]],
        [at(2, 9, 30), "Stand-up", "Google Meet", COLORS[2]], [at(2, 19, 0), "Gym", "", COLORS[4]], [at(3, 18, 30), "Five-a-side", "Powerleague", COLORS[1]]]
        .map(([start, summary, location, color]) => ({ start, end: new Date(+start + 3600e3), summary, location, color }));
    };

    let events = [];
    async function load() {
      if (!urls.length) {
        if (Feed.isApp) { list.innerHTML = `<div class="empty-state"><b>No calendar yet</b><p>Add a private iCal link in Settings to see your next events here.</p></div>`; return; }
        events = demo(); note.textContent = "Demo events. Add an iCal link in Settings."; return draw(events);
      }
      const from = new Date(), to = new Date(Date.now() + o.days * 864e5), all = [], errors = [];
      await Promise.all(urls.map(async (u, i) => {
        try { ICS.parse(await Feed.text(u, { ttl: 600 }), COLORS[i % COLORS.length]).forEach(e => all.push(...ICS.expand(e, from, to))); }
        catch (e) { errors.push(e.message); }
      }));
      events = all.sort((a, b) => a.start - b.start);
      if (errors.length && !all.length && !Feed.isApp) { events = demo(); note.textContent = "The browser preview cannot read iCal links. The app can."; }
      else note.textContent = errors.length ? `${errors.length} calendar link${errors.length > 1 ? "s" : ""} failed to load.` : "";
      draw(events);
    }
    load();
    env.every(10 * 60 * 1000, load);
    env.every(30 * 1000, () => { events = events.filter(e => e.end > new Date()); if (events.length || urls.length) draw(events); });
  },
};
