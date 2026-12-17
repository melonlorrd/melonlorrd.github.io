// The look: one fixed melon identity, lit by the visitor's real sky.
// Nothing here is random. The same moment and place always give the same page,
// and it drifts slowly through the day the way light in a room does.
// Inputs come from the timezone only, never geolocation. ?at= and ?tz= override them for testing.
(() => {
  const q = new URLSearchParams(location.search);
  const root = document.documentElement;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rad = Math.PI / 180;
  const f = (x, d = 3) => +x.toFixed(d);

  // Where and when
  const now = q.get("at") ? new Date(q.get("at")) : new Date();
  let tz = q.get("tz") || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const offsetMin = (d) => {
    const p = {};
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(d).forEach((x) => (p[x.type] = x.value));
    return Math.round((Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - d.getTime()) / 60000);
  };
  try { offsetMin(now); } catch { tz = "UTC"; }
  const yr = now.getUTCFullYear();
  const stdOff = Math.min(offsetMin(new Date(Date.UTC(yr, 0, 1))), offsetMin(new Date(Date.UTC(yr, 6, 1))));
  const lon = (stdOff / 60) * 15;

  // Rough latitude of the zone's city.
  const LAT = "Kolkata 22.6 Calcutta 22.6 Mumbai 19 Dhaka 23.8 Karachi 24.9 Kathmandu 27.7 Colombo 6.9 Dubai 25.2 Riyadh 24.7 Tehran 35.7 Baghdad 33.3 Istanbul 41 Jerusalem 31.8 Beirut 33.9 Kabul 34.5 Tashkent 41.3 Almaty 43.2 Bangkok 13.8 Ho_Chi_Minh 10.8 Saigon 10.8 Jakarta -6.2 Makassar -5.1 Singapore 1.3 Kuala_Lumpur 3.1 Manila 14.6 Hong_Kong 22.3 Shanghai 31.2 Taipei 25 Seoul 37.6 Tokyo 35.7 Yangon 16.8 Ulaanbaatar 47.9 Vladivostok 43.1 Novosibirsk 55 Yekaterinburg 56.8 Moscow 55.8 London 51.5 Dublin 53.3 Lisbon 38.7 Madrid 40.4 Paris 48.9 Brussels 50.8 Amsterdam 52.4 Berlin 52.5 Zurich 47.4 Rome 41.9 Vienna 48.2 Prague 50.1 Warsaw 52.2 Stockholm 59.3 Oslo 59.9 Copenhagen 55.7 Helsinki 60.2 Reykjavik 64.1 Athens 38 Kiev 50.5 Kyiv 50.5 Bucharest 44.4 Cairo 30 Lagos 6.5 Nairobi -1.3 Johannesburg -26.2 Casablanca 33.6 Algiers 36.8 Accra 5.6 Addis_Ababa 9 New_York 40.7 Toronto 43.7 Chicago 41.9 Denver 39.7 Phoenix 33.4 Los_Angeles 34 Vancouver 49.3 Anchorage 61.2 Honolulu 21.3 Mexico_City 19.4 Bogota 4.7 Lima -12 Caracas 10.5 Santiago -33.4 Sao_Paulo -23.5 Buenos_Aires -34.6 Montevideo -34.9 Halifax 44.6 St_Johns 47.6 Havana 23.1 Sydney -33.9 Melbourne -37.8 Brisbane -27.5 Perth -32 Adelaide -34.9 Darwin -12.5 Hobart -42.9 Auckland -36.8 Fiji -18 Noumea -22".split(" ");
  const REGION = { Europe: 50, Asia: 30, Africa: 5, America: 25, Australia: -30, Pacific: -10, Atlantic: 35, Indian: -10, Antarctica: -75, Arctic: 78 };
  const city = tz.split("/").pop();
  const ci = LAT.indexOf(city);
  const lat = ci >= 0 ? +LAT[ci + 1] : tz.includes("Argentina") ? -35 : REGION[tz.split("/")[0]] ?? 20;

  // Sun
  const doy = (now - Date.UTC(yr, 0, 0)) / 864e5;
  const decl = 23.44 * Math.sin(2 * Math.PI * (284 + doy) / 365);
  const utcH = now.getUTCHours() + now.getUTCMinutes() / 60;
  const ha = ((15 * (utcH + lon / 15 - 12)) % 360 + 540) % 360 - 180; // -180..180, 0 at solar noon
  const elev = Math.asin(Math.sin(lat * rad) * Math.sin(decl * rad) + Math.cos(lat * rad) * Math.cos(decl * rad) * Math.cos(ha * rad)) / rad;
  const peak = 90 - Math.abs(lat - decl);

  // The dials. Everything visual is derived from these few numbers.
  const day = smooth(-10, 35, elev);                  // 0 deep night, 1 high sun
  const warm = Math.exp(-(((elev - 3) / 9) ** 2));    // golden hour and twilight
  const ripe = (1 + Math.sin(ha * rad)) / 2;          // pale at sunrise, deep at sunset, eases back overnight
  const summer = Math.cos(2 * Math.PI * (doy - 172) / 365) * Math.sign(lat || 1) * clamp(Math.abs(lat) / 25);

  // Per post: a small, stable nudge from the slug, so each post keeps its own face.
  const slug = root.dataset.slug || "";
  let h = 2166136261;
  for (const c of slug) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rnd = () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), h | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const nudge = slug ? rnd() * 2 - 1 : 0;

  // Colour: OKLCH to sRGB with gamut reduction
  const oklch = (L, C, H) => {
    for (;;) {
      const a = C * Math.cos(H * rad), b = C * Math.sin(H * rad);
      const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
      const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
      const k = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
      const lin = [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * k,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * k,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * k,
      ];
      if (C <= 0 || lin.every((v) => v >= -1e-4 && v <= 1.0001)) return lin.map((v) => clamp(v));
      C -= 0.004;
    }
  };
  const hex = (lin) => "#" + lin.map((v) => Math.round(255 * clamp(v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0")).join("");
  const lum = (lin) => 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  const contrast = (x, y) => { const a = lum(x), b = lum(y); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
  const fit = (bg, L, C, H, min, dir) => {
    let c = oklch(L, C, H);
    while (contrast(c, bg) < min && L > 0.02 && L < 0.99) c = oklch((L += dir * 0.01), C, H);
    return c;
  };

  // Paper drifts from warm cream (sun) toward a pale rind grey (night).
  // Flesh red ripens through the day. Rind and seed stay put.
  const cool = smooth(-2, -12, elev); // only after the sun is down, so daytime paper stays cream
  const fleshH = 34 - 10 * ripe + 5 * nudge;
  const palette = (dark) => {
    const bgL = dark ? 0.175 + 0.035 * day + 0.015 * warm : 0.948 + 0.034 * day - 0.012 * warm;
    const bgC = dark ? 0.008 + 0.011 * warm : 0.006 + 0.028 * warm + 0.006 * day * (1 + summer) / 2;
    const bgH = dark ? 158 - 90 * warm : 85 + 70 * cool;
    const bg = oklch(bgL, bgC, bgH);
    const dir = dark ? 1 : -1;
    return {
      bg,
      text: fit(bg, dark ? 0.92 : 0.25, 0.014, 155, 12, dir),
      muted: fit(bg, dark ? 0.68 : 0.5, 0.016, 150, 4.6, dir),
      accent: fit(bg, dark ? 0.73 - 0.03 * ripe : 0.58 - 0.05 * ripe, (dark ? 0.11 : 0.13) + 0.06 * ripe, fleshH, 4.5, dir),
      rind: fit(bg, dark ? 0.76 : 0.5, 0.085 + 0.025 * Math.max(0, summer), 152, 4.5, dir),
      soft: oklch(dark ? bgL + 0.1 : bgL - 0.07, 0.05, fleshH),
      border: oklch(dark ? bgL + 0.07 : bgL - 0.07, bgC * 1.3, bgH),
      code: oklch(dark ? bgL + 0.03 : bgL - 0.028, bgC * 1.1, bgH),
    };
  };
  const light = palette(false), dark = palette(true);

  // Type: headings are full and square at midday, and get lighter and narrower
  // (Plex Sans width axis) as the light goes. Body text only thins a little.
  const hush = clamp(0.06 + 0.55 * (1 - day) + 0.2 * warm);

  // Melon seeds: list bullets and the section break, tilted per post.
  const svgUrl = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  const SEED = "M5 1C7.6 3.4 8.2 6.6 5 9.2C1.8 6.6 2.4 3.4 5 1Z";
  const tilt = f(slug ? nudge * 25 : 0, 1);
  const seeds = svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 10' width='48' height='10'>${[0, 1, 2].map((i) => `<path d='${SEED}' transform='translate(${i * 19 - 1} 0) rotate(${f(tilt + (slug ? rnd() * 50 - 25 : (i - 1) * 18), 1)} 5 5)'/>`).join("")}</svg>`);

  const css = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(";");
  const block = (p, isDark) => ({
    "--bg": hex(p.bg), "--text": hex(p.text), "--muted": hex(p.muted), "--accent": hex(p.accent),
    "--accent-soft": hex(p.soft), "--rind": hex(p.rind), "--border": hex(p.border), "--code-bg": hex(p.code),
    "--img-bg": isDark ? hex(light.bg) : "transparent",
    "--wght": Math.round((isDark ? 385 : 410) - 30 * (1 - day)),
  });
  const vars = {
    "--head-wght": Math.round(620 - 90 * hush), "--head-wdth": f(100 - 12 * hush, 1) + "%",
    "--seed-tilt": tilt + "deg", "--seeds": seeds,
  };
  const style = document.createElement("style");
  style.id = "look";
  style.textContent = `:root:root{${css(vars)};${css(block(light, false))}}@media (prefers-color-scheme: dark){:root:root{${css(block(dark, true))}}}`;
  document.head.appendChild(style);
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    m.content = hex((m.media.includes("dark") ? dark : light).bg);
  });

  // Say where the light comes from, so the mood reads as intentional.
  const phase =
    elev < -12 ? (ha < 0 ? "small hours" : "night") :
    elev < -0.8 ? (ha < 0 ? "first light" : "dusk") :
    elev < 10 ? (ha < 0 ? "early morning" : "golden hour") :
    Math.abs(ha) < 25 ? "midday" : ha < 0 ? "morning" : "afternoon";
  const place = tz === "UTC" ? "UTC" : city.replace(/_/g, " ");
  const sky = () => {
    const el = document.querySelector(".sky");
    if (!el) return;
    // A tiny arc: the sun's path, with the sun (or a hollow moon at night) on it.
    const up = elev >= 0;
    const a = clamp((up ? ha : ((ha + 360) % 360) - 180) / 180 + 0.5) * Math.PI;
    const r = clamp(Math.abs(elev) / Math.max(peak, 10)) * 9;
    const x = f(12 - 10 * Math.cos(a), 2), y = f(11 - Math.max(1.5, r), 2);
    el.querySelector("svg").innerHTML =
      `<path d="M1 11.5H23" stroke="currentColor" stroke-width="1"/>` +
      `<path d="M2 11A10 9 0 0 1 22 11" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="1.5 2"/>` +
      `<circle cx="${x}" cy="${y}" r="2.4" ${up ? 'fill="var(--accent)"' : 'fill="var(--bg)" stroke="currentColor" stroke-width="1.2"'}/>`;
    el.querySelector("span").textContent = `${phase} in ${place}`;
    el.hidden = false;
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", sky);
  else sky();

  const pal = (p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, hex(v)]));
  window.__look = {
    light: pal(light), dark: pal(dark),
    body: '"IBM Plex Sans", system-ui, sans-serif',
    dials: { day, warm, ripe, summer, hush, nudge },
    sky: { tz, lat, lon, elev, ha, phase },
  };
})();
