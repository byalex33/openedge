/* Aircraft icon set for openedge.
 * Original top-down silhouettes, drawn in a 0,0-centred space with the nose pointing up (-y).
 * Each icon returns SVG markup; the caller wraps it in <g transform="rotate(heading)">.
 */
(function () {
  const f = n => +n.toFixed(2);

  // Fuselage: a capsule with a pointed-ish nose and a tapered tail.
  function fuselage(len, w) {
    const h = len / 2, r = w / 2;
    return `<path d="M0,${f(-h)} C${f(r)},${f(-h)} ${f(r)},${f(-h + w * 1.6)} ${f(r)},${f(-h + w * 2)}
      L${f(r)},${f(h - w * 2.2)} L${f(r * 0.35)},${f(h)} L${f(-r * 0.35)},${f(h)} L${f(-r)},${f(h - w * 2.2)}
      L${f(-r)},${f(-h + w * 2)} C${f(-r)},${f(-h + w * 1.6)} ${f(-r)},${f(-h)} 0,${f(-h)} Z"/>`;
  }
  // Mirrored wing (or tailplane) from root at fuselage edge to tip.
  function wing(halfW, span, rootY, rootChord, sweep, tipChord) {
    const side = s => `M${f(s * halfW)},${f(rootY)} L${f(s * span)},${f(rootY + sweep)}
      L${f(s * span)},${f(rootY + sweep + tipChord)} L${f(s * halfW)},${f(rootY + rootChord)} Z`;
    return `<path d="${side(1)} ${side(-1)}"/>`;
  }
  const engines = (xs, y, w, h) =>
    xs.map(x => `<rect class="eng" x="${f(x - w / 2)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(w / 2)}"/>`).join("");
  // Underwing engines: placed so the nacelle pokes out ahead of the wing's leading edge, like a real silhouette.
  function podEngines(xs, wingArgs, w, h) {
    const [halfW, span, rootY, , sweep] = wingArgs;
    return engines(xs, 0, w, h).replace(/y="0"/g, "Y").split("Y").map((part, i) => {
      if (i === 0) return part;
      const x = Math.abs(xs[i - 1]);
      const le = rootY + sweep * (x - halfW) / (span - halfW);
      return `y="${f(le - h * 0.62)}"` + part;
    }).join("");
  }
  const props = (xs, y, span) =>
    xs.map(x => `<rect class="prop" x="${f(x - span / 2)}" y="${f(y)}" width="${f(span)}" height="0.9" rx="0.45"/>`).join("");

  const ICONS = {
    jumbo: {
      label: "Four-engine jumbo", eg: "A380, 747",
      svg: () => { const W = [3.2, 23, -6, 12, 11, 3.2];
        return wing(...W) + wing(2.4, 9.5, 14, 5, 4, 1.8) + podEngines([-8.4, 8.4], W, 3.4, 6.2) +
          podEngines([-15, 15], W, 3.1, 5.6) + fuselage(44, 6.4); },
    },
    wide: {
      label: "Widebody twin", eg: "787, A350, 777, A330",
      svg: () => { const W = [2.8, 21.5, -5, 10.5, 10, 2.6];
        return wing(...W) + wing(2.1, 8.6, 13.5, 4.6, 3.8, 1.6) + podEngines([-8.8, 8.8], W, 4, 7) + fuselage(42, 5.6); },
    },
    narrow: {
      label: "Narrowbody twin", eg: "A320, 737, A220",
      svg: () => { const W = [2.2, 16.5, -3.5, 8.5, 7, 2.2];
        return wing(...W) + wing(1.6, 7, 11, 3.8, 3, 1.4) + podEngines([-6.6, 6.6], W, 3, 5.4) + fuselage(34, 4.4); },
    },
    b757: {
      label: "Long narrowbody", eg: "757, A321",
      svg: () => { const W = [2.2, 17, -4, 8.5, 7.5, 2.2];
        return wing(...W) + wing(1.6, 7.2, 12.8, 3.8, 3, 1.4) + podEngines([-6.8, 6.8], W, 3.1, 5.8) + fuselage(38, 4.4); },
    },
    regional: {
      label: "Regional jet", eg: "CRJ, E-Jet",
      svg: () => wing(1.9, 13.5, -2, 6.5, 5, 2) + fuselage(30, 3.8) +
        engines([-3.7, 3.7], 5.6, 2.7, 5.2) + wing(0.6, 6.4, 12.2, 2.6, 2.4, 1.3) +
        `<rect x="-0.6" y="10" width="1.2" height="4.8" rx="0.6"/>`,
    },
    bizjet: {
      label: "Business jet", eg: "Gulfstream, Citation",
      svg: () => wing(1.6, 11, -0.8, 5, 4.4, 1.6) + fuselage(24, 3.2) +
        engines([-3.1, 3.1], 4.4, 2.3, 4.2) + wing(0.5, 5.2, 9.6, 2.2, 2.2, 1.1),
    },
    turboprop: {
      label: "Turboprop", eg: "ATR 72, Dash 8",
      svg: () => wing(1.9, 15.5, -3.5, 4.4, 0.4, 3.2) + fuselage(28, 3.8) +
        engines([-6, 6], -6.2, 2.5, 7.6) + props([-6, 6], -6.9, 7.2) +
        wing(0.6, 6.2, 10.4, 3, 1.2, 2),
    },
    light: {
      label: "Light aircraft", eg: "Cessna 172, PA-28",
      svg: () => fuselage(17, 2.8) + wing(1.4, 10.5, -3, 3.4, 0, 3) +
        wing(0.5, 4.2, 5.4, 2.2, 0.4, 1.8) + props([0], -9.1, 5.6),
    },
    glider: {
      label: "Glider", eg: "ASK 21, Duo Discus",
      svg: () => fuselage(16, 1.9) + wing(0.95, 18, -2.2, 2.4, 0.6, 1.3) + wing(0.4, 3.6, 6.4, 1.4, 0.6, 1),
    },
    heli: {
      label: "Helicopter", eg: "AW139, EC135",
      svg: () => `<ellipse cx="0" cy="-2" rx="3.4" ry="5.6"/>
        <rect x="-0.7" y="2" width="1.4" height="10.5" rx="0.7"/>
        <rect x="-2.6" y="11.6" width="5.2" height="1.1" rx="0.55"/>
        <g class="rotor"><rect x="-11" y="-2.55" width="22" height="1.1" rx="0.55"/>
        <rect x="-0.55" y="-13" width="1.1" height="22" rx="0.55" transform="translate(0,0)"/></g>`,
      spin: true,
    },
    fighter: {
      label: "Fast jet", eg: "F-35, Typhoon",
      // F-35 style: chined nose, trapezoid wings, twin canted tails, single nozzle.
      svg: () => `<path d="M0,-16.5 C0.9,-14 2.2,-9.5 3.1,-6.2 L3.9,-3.2 L3.9,1.2
          L11.6,6.4 L11.6,8.3 L3.8,8.6 L8.4,11.9 L8.4,13.6 L2.2,13.4 L1.5,14.6 L-1.5,14.6 L-2.2,13.4
          L-8.4,13.6 L-8.4,11.9 L-3.8,8.6 L-11.6,8.3 L-11.6,6.4 L-3.9,1.2 L-3.9,-3.2 L-3.1,-6.2
          C-2.2,-9.5 -0.9,-14 0,-16.5 Z"/>
        <path class="eng" d="M2.3,5.2 L4.6,9.6 L4.8,11.6 L2.6,10.6 Z M-2.3,5.2 L-4.6,9.6 L-4.8,11.6 L-2.6,10.6 Z"/>
        <path class="cut" d="M0,-12.6 C0.9,-11.4 1.2,-9.6 1.1,-8.2 L-1.1,-8.2 C-1.2,-9.6 -0.9,-11.4 0,-12.6 Z"/>`,
    },
    balloon: {
      label: "Balloon", eg: "Hot-air balloon",
      svg: () => `<circle cx="0" cy="-1.5" r="7.5"/>
        <path class="cut" d="M0,-9 C-3.6,-6 -3.6,3 0,6 M0,-9 C3.6,-6 3.6,3 0,6" fill="none" stroke-width="0.8"/>
        <rect x="-1.6" y="7.6" width="3.2" height="2.6" rx="0.5"/>`,
      noRotate: true,
    },
    drone: {
      label: "Drone", eg: "UAV",
      svg: () => `<path d="M-6,-6 L6,6 M6,-6 L-6,6" stroke-width="1.8" stroke-linecap="round" class="arm"/>
        <rect x="-2.2" y="-2.6" width="4.4" height="5.2" rx="1.2"/>
        ${[[-6, -6], [6, -6], [-6, 6], [6, 6]].map(([x, y]) =>
          `<circle class="rotor-ring" cx="${x}" cy="${y}" r="3.6" fill="none" stroke-width="1.1"/>`).join("")}`,
    },
  };

  // ICAO type designator -> icon class (common UK/EU traffic first; extend freely).
  const TYPE_RULES = [
    [/^(A38\d|B74\d|B74[R8S]|A124|A225|IL96|B52)$/, "jumbo"],
    [/^(B78\d|B77\d|B77[LW]|A33\d|A34\d|A35[0-9K]|A30[06B]|A310|B76\d|MD11|DC10|A3ST|IL76|C17|A400)$/, "wide"],
    [/^(B75\d|A321|A21N)$/, "b757"],
    [/^(A31\d|A32\d|A3[12]N|A20N|A19N|A318|B73\d|B3[789]M|B3XM|BCS[13]|C919|MD8\d|MD90|B712|B717)$/, "narrow"],
    [/^(CRJ\d|CRJX|E1[3-9]\d|E17\d|E19\d|E75[LS]|E290|E295|E2\d\d|RJ\d\d|RJ1H|BA46|F70|F100|SU95|AJ27)$/, "regional"],
    [/^(GLF\d|GLEX|GL5T|GL7T|GA\dC|CL\d\d|C25[ABCM]|C5[0-9]\d|C56X|C68A|C700|LJ\d\d|FA\d\w|F2TH|F900|E55P|E50P|PC24|HDJT|H25B|PRM1|BE40|G150|G280|ASTR)$/, "bizjet"],
    [/^(AT\d\d|AT\d[0-9A-Z]|DH8[A-D]|DHC\d|SF34|SB20|JS\d\d|D228|D328|F50|E120|L410|C130|C30J|C208|PC12|BE20|BE9L|B350|SW4|TBM\d|P180|AN\d\d|Q400)$/, "turboprop"],
    [/^(C1[5-9]\d|C2[0-9]\d|C17\d|P28\w|PA\d\d|SR2\d|DA\d\d|DA4\d|DR40|RV\d+|BE\d\d|M20P|TB\d\d|AA5|C42|EV97|AT3|P92|PIVI|SIRA|ULAC|CTSW|TOBA)$/, "light"],
    [/^(EC\d\d|H1\d\d|H\d\d|AS\d\d|A1\d\d|AW\d\d\d|A139|A169|A189|B06|B407|B429|R22|R44|R66|S76|S92|EH10|LYNX|MRLX|H60|H64|CH47|EXPL|NH90|GAZL)$/, "heli"],
    [/^(F35|EUFI|F16|F15|F18|FA18|F22|TOR|HAWK|GRIF|RFAL|M2KC|TEX2|T38|A10|SB39)$/, "fighter"],
    [/^(BALL|BALN)$/, "balloon"],
    [/^(GLID|AS\d\dG|DG\d+|LS\d|DISC|DUOD|ASK\d\d|ARCP|VENT)$/, "glider"],
  ];
  // ADS-B emitter category fallback (DO-260B).
  const CATEGORY = { A1: "light", A2: "turboprop", A3: "narrow", A4: "b757", A5: "wide", A6: "fighter",
    A7: "heli", B1: "glider", B2: "balloon", B4: "light", B6: "drone" };
  // Relative size so a jumbo reads bigger than a Cessna.
  const SCALE = { jumbo: 1, wide: 0.92, b757: 0.82, narrow: 0.78, regional: 0.68, bizjet: 0.6, turboprop: 0.68,
    light: 0.6, glider: 0.6, heli: 0.66, fighter: 0.62, balloon: 0.62, drone: 0.55 };

  function iconFor(type, category) {
    const t = (type || "").toUpperCase();
    for (const [re, k] of TYPE_RULES) if (re.test(t)) return k;
    return CATEGORY[category] || "narrow";
  }

  window.AircraftIcons = { ICONS, SCALE, iconFor };
})();
