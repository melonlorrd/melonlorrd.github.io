// Procedural look. Runs before first paint and derives every visual value from
// the visitor's local sky (sun elevation, season, estimated climate, from the
// timezone only, never geolocation) plus per-load noise. There are no presets:
// any familiar atmosphere is just a region of the continuous latent space below.
(() => {
  const q = new URLSearchParams(location.search);

  // Noise
  let s = (+q.get("seed") || crypto.getRandomValues(new Uint32Array(1))[0]) >>> 0;
  const seed = s;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) / 0.577;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sig = (x) => 1 / (1 + Math.exp(-x));
  const rad = Math.PI / 180;
  const f = (x, d = 3) => +x.toFixed(d);

  // Time and place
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
  let off;
  try { off = offsetMin(now); } catch { tz = "UTC"; off = 0; }
  const yr = now.getUTCFullYear();
  const stdOff = Math.min(offsetMin(new Date(Date.UTC(yr, 0, 1))), offsetMin(new Date(Date.UTC(yr, 6, 1))));
  const lon = (stdOff / 60) * 15;

  // Approximate latitude of the zone's city: input data about the visitor, not design.
  const LAT = "Kolkata 22.6 Calcutta 22.6 Mumbai 19 Dhaka 23.8 Karachi 24.9 Kathmandu 27.7 Colombo 6.9 Dubai 25.2 Riyadh 24.7 Tehran 35.7 Baghdad 33.3 Istanbul 41 Jerusalem 31.8 Beirut 33.9 Kabul 34.5 Tashkent 41.3 Almaty 43.2 Bangkok 13.8 Ho_Chi_Minh 10.8 Saigon 10.8 Jakarta -6.2 Makassar -5.1 Singapore 1.3 Kuala_Lumpur 3.1 Manila 14.6 Hong_Kong 22.3 Shanghai 31.2 Taipei 25 Seoul 37.6 Tokyo 35.7 Yangon 16.8 Ulaanbaatar 47.9 Vladivostok 43.1 Novosibirsk 55 Yekaterinburg 56.8 Moscow 55.8 London 51.5 Dublin 53.3 Lisbon 38.7 Madrid 40.4 Paris 48.9 Brussels 50.8 Amsterdam 52.4 Berlin 52.5 Zurich 47.4 Rome 41.9 Vienna 48.2 Prague 50.1 Warsaw 52.2 Stockholm 59.3 Oslo 59.9 Copenhagen 55.7 Helsinki 60.2 Reykjavik 64.1 Athens 38 Kiev 50.5 Kyiv 50.5 Bucharest 44.4 Cairo 30 Lagos 6.5 Nairobi -1.3 Johannesburg -26.2 Casablanca 33.6 Algiers 36.8 Accra 5.6 Addis_Ababa 9 New_York 40.7 Toronto 43.7 Chicago 41.9 Denver 39.7 Phoenix 33.4 Los_Angeles 34 Vancouver 49.3 Anchorage 61.2 Honolulu 21.3 Mexico_City 19.4 Bogota 4.7 Lima -12 Caracas 10.5 Santiago -33.4 Sao_Paulo -23.5 Buenos_Aires -34.6 Montevideo -34.9 Halifax 44.6 St_Johns 47.6 Havana 23.1 Sydney -33.9 Melbourne -37.8 Brisbane -27.5 Perth -32 Adelaide -34.9 Darwin -12.5 Hobart -42.9 Auckland -36.8 Fiji -18 Noumea -22".split(" ");
  const REGION = { Europe: 50, Asia: 30, Africa: 5, America: 25, Australia: -30, Pacific: -10, Atlantic: 35, Indian: -10, Antarctica: -75, Arctic: 78 };
  const city = tz.split("/").pop();
  const ci = LAT.indexOf(city);
  let lat = ci >= 0 ? +LAT[ci + 1] : tz.includes("Argentina") ? -35 : REGION[tz.split("/")[0]] ?? 20 + gauss() * 8;

  // Sky
  const doy = (now - Date.UTC(yr, 0, 0)) / 864e5;
  const decl = 23.44 * Math.sin(2 * Math.PI * (284 + doy) / 365);
  const utcH = now.getUTCHours() + now.getUTCMinutes() / 60;
  const ha = 15 * (utcH + lon / 15 - 12);
  const elev = Math.asin(Math.sin(lat * rad) * Math.sin(decl * rad) + Math.cos(lat * rad) * Math.cos(decl * rad) * Math.cos(ha * rad)) / rad;
  const local = new Date(now.getTime() + off * 60000);
  const hour = local.getUTCHours() + local.getUTCMinutes() / 60;
  const weekend = [0, 6].includes(local.getUTCDay()) ? 1 : 0;

  const night = clamp((3 - elev) / 15);
  const golden = Math.exp(-(((elev - 5) / 7) ** 2));
  const noon = clamp(elev / 60);
  const al = Math.abs(lat);
  const summer = Math.cos(2 * Math.PI * (doy - 172) / 365) * Math.sign(lat || 1) * clamp(al / 30);
  const temp = 27 - 0.004 * al * al - 0.1 * al + 12 * Math.sin(clamp(al / 70) * Math.PI / 2) * summer + 5 * (noon - night * 0.6) + gauss() * 3;
  const haze = clamp(0.6 * sig((25 - al) / 10) + 0.25 * summer + 0.15 * gauss() + 0.1);
  const lonPhase = lon * rad * 2;

  // Latent atmosphere, each axis in [0,1]
  const heat = sig((temp - 17) / 7 + 0.5 * gauss());
  const tech = sig(1.8 * night - 0.9 * golden - 0.5 * weekend + 0.6 * Math.sin(lonPhase) + 1.3 * gauss() - 0.75);
  const decay = sig(-0.45 + 1.2 * haze * heat + 0.7 * Math.cos(lonPhase + doy / 58) + 1.4 * gauss());
  const ornament = sig(1.2 * golden + 0.8 * (1 - tech) + 0.4 * weekend - 0.75 + 1.3 * gauss());
  const glow = sig(2.4 * night + 0.8 * tech - 1.6 + 1.1 * gauss());
  const scale = sig(1.6 * (1 - haze) + 0.6 * Math.cos(lonPhase) - 0.8 + 1.3 * gauss());
  const casual = clamp(sig((hour - 18) / 2) * 0.6 + 0.4 * weekend + 0.25 * gauss() - 0.2 * tech);

  // Colour: OKLCH to sRGB with gamut reduction, hex out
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

  const phosphor = decay * tech;
  const hue = (250 - heat * 215 + lon * 0.4 + 30 * gauss() + glow * tech * 120 * Math.sign(gauss()) + 720) % 360;
  const harmony = gauss() * lerp(35, 170, tech * 0.6 + ornament * 0.4);
  const accentH = (hue + harmony * (1 - phosphor) + 360) % 360;
  const rindH = (hue + harmony * -0.5 + 25 * gauss() + 360) % 360;
  const vivid = clamp((0.35 + 0.45 * heat + 0.35 * glow + 0.25 * summer) * (1 - 0.45 * haze) * (1 - 0.3 * decay));
  const tintL = 0.006 + 0.03 * heat * (1 - haze * 0.4) + 0.012 * decay + 0.01 * golden;
  const tintH = lerp(hue, golden > night ? 60 : 255, 0.35 * Math.max(golden, night * 0.6));

  const palette = (dark) => {
    const bgL = dark ? 0.13 + 0.07 * (1 - night) * (1 - glow * 0.5) + 0.03 * decay : 0.945 + 0.04 * (1 - decay) - 0.015 * night;
    const bg = oklch(bgL, dark ? tintL * 0.9 + 0.015 * glow : tintL, tintH);
    const dir = dark ? 1 : -1;
    const text = fit(bg, dark ? 0.9 - 0.05 * decay : 0.2 + 0.08 * decay, 0.012 + 0.05 * phosphor + 0.01 * heat, phosphor > 0.3 ? accentH : hue, 10, dir);
    const muted = fit(bg, dark ? 0.66 : 0.52, 0.02 + 0.04 * phosphor, hue, 4.6, dir);
    const accent = fit(bg, dark ? 0.72 + 0.06 * glow : 0.55 - 0.04 * scale, 0.05 + 0.17 * vivid, accentH, 4.6, dir);
    const rind = fit(bg, dark ? 0.7 : 0.5, 0.03 + 0.1 * vivid, rindH, 3.2, dir);
    const soft = oklch(dark ? bgL + 0.09 : bgL - 0.07, 0.02 + 0.05 * vivid, accentH);
    const border = oklch(dark ? bgL + 0.08 : bgL - 0.09, tintL * 1.4, tintH);
    const code = oklch(dark ? bgL + 0.03 : bgL - 0.025, tintL * 1.2, tintH);
    return { bg, text, muted, accent, rind, soft, border, code };
  };
  const light = palette(false), dark = palette(true);

  // Generated shapes, all as SVG
  const svgUrl = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  const wave = ornament * (1 - tech * 0.5), step = tech * (1 - ornament * 0.5), jit = decay;
  const wiggle = Math.max(wave, step, jit) ** 1.5;
  const ruleH = Math.round(3 + 12 * wiggle);
  const strokeW = f(0.9 + 1.4 * heat * (1 - scale * 0.5), 2);
  const rule = (() => {
    const W = 240, periods = 1 + Math.round(lerp(1, 7, tech) * (0.6 + rnd() * 0.8));
    const K = 24, nz = Array.from({ length: K }, () => rnd() * 2 - 1);
    const amp = (ruleH - strokeW) / 2, sum = wave + step + jit + 1e-3;
    let d = "";
    for (let x = 0; x <= W; x += 2) {
      const ph = (x / W) * periods * 2 * Math.PI;
      const sn = Math.sin(ph), sq = Math.tanh(sn * (2 + 10 * tech));
      const u = (x / W) * K, i = Math.floor(u) % K, nn = lerp(nz[i], nz[(i + 1) % K], u % 1);
      const y = ruleH / 2 - amp * wiggle * (wave * sn + step * sq + jit * nn) / sum;
      d += (x ? "L" : "M") + x + " " + f(y, 2);
    }
    const cap = ornament > tech ? "round" : "butt";
    return svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${ruleH}'><path d='${d}' fill='none' stroke='#000' stroke-width='${strokeW}' stroke-linecap='${cap}' stroke-linejoin='${cap === "round" ? "round" : "miter"}'/></svg>`);
  })();

  const sides = 3 + Math.round(5 * clamp(tech * (1 - ornament) + rnd() * 0.4));
  const inner = 1 - 0.6 * ornament;
  const rot = rnd() * 360;
  const markerPts = [];
  for (let i = 0; i < sides * 2; i++) {
    const r = (i % 2 ? 4.5 * inner : 4.5) * (1 - decay * 0.35 * rnd());
    const a = (rot + (i * 180) / sides) * rad;
    markerPts.push(f(5 + r * Math.cos(a), 2) + "," + f(5 + r * Math.sin(a), 2));
  }
  const marker = (c) => svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='10' height='10'><polygon points='${markerPts.join(" ")}' fill='${hex(c)}'/></svg>`);

  const grainImg = svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${f(0.55 + 0.4 * rnd())}' numOctaves='2' seed='${seed % 997}'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`);

  // The logo is the one fixed thing: its colours are never touched, and its corner
  // shape only varies mildly so the artwork is never cropped.
  const blob = Array.from({ length: 8 }, () => Math.round(lerp(lerp(24, 12, tech), 16 + 18 * rnd(), ornament * (1 - tech * 0.6))) + "%");
  const avatarR = blob.slice(0, 4).join(" ") + " / " + blob.slice(4).join(" ");

  // Type: a pool of Google Fonts, each placed in the same latent space as the look
  // (tech, ornament, heat, scale, decay). Each role takes the family nearest to this
  // load's atmosphere, with Gumbel noise so neighbours get a turn too.
  // Fields: name : weights (range "a..b" or list "a,b") : kind (s serif, a sans, m mono, d display) : traits
  const FONTS = `Source Serif 4:200..900:s:.35 .35 .45 .6 .15|Literata:200..900:s:.3 .4 .5 .5 .2|Newsreader:200..800:s:.25 .5 .5 .65 .2|Lora:400..700:s:.2 .6 .75 .4 .25|Crimson Pro:200..900:s:.15 .65 .5 .6 .35|EB Garamond:400..800:s:.05 .8 .55 .55 .55|Spectral:300,400,600,700:s:.3 .55 .35 .8 .15|Alegreya:400..900:s:.1 .85 .7 .45 .55|Fraunces:100..900:s:.15 .9 .8 .45 .3|Libre Caslon Text:400,700:s:.1 .75 .6 .5 .6|Gelasio:400..700:s:.25 .55 .6 .45 .3|Zilla Slab:300,400,600,700:s:.55 .35 .55 .4 .5|Roboto Slab:100..900:s:.65 .2 .45 .5 .3|Bitter:100..900:s:.5 .35 .6 .4 .45|Vollkorn:400..900:s:.1 .8 .75 .35 .6|Cardo:400,700:s:.05 .85 .5 .6 .7|Lato:300,400,700:a:.4 .3 .6 .55 .2|Work Sans:100..900:a:.55 .25 .55 .7 .2|Manrope:200..800:a:.75 .15 .4 .75 .1|DM Sans:100..1000:a:.6 .25 .55 .6 .1|Figtree:300..900:a:.5 .3 .75 .55 .1|Outfit:100..900:a:.75 .3 .55 .8 .05|Atkinson Hyperlegible:400,700:a:.55 .2 .5 .45 .35|Public Sans:100..900:a:.65 .1 .4 .6 .1|Nunito:200..1000:a:.35 .5 .9 .45 .1|Karla:200..800:a:.5 .35 .5 .4 .45|Space Grotesk:300..700:a:.9 .35 .45 .6 .3|Archivo:100..900:a:.7 .15 .45 .4 .35|Instrument Sans:400..700:a:.65 .3 .5 .65 .1|Libre Franklin:100..900:a:.5 .2 .5 .5 .3|Rubik:300..900:a:.6 .35 .75 .45 .15|Sora:100..800:a:.85 .2 .45 .85 .05|Red Hat Text:300..700:a:.6 .2 .55 .55 .15|Mulish:200..1000:a:.45 .2 .6 .7 .1|Recursive:300..1000:a:.7 .4 .65 .5 .3|Hanken Grotesk:100..900:a:.6 .2 .45 .65 .1|Onest:100..900:a:.7 .2 .5 .6 .1|JetBrains Mono:100..800:m:.9 .15 .4 .5 .3|IBM Plex Mono:300,400,600,700:m:.85 .25 .35 .55 .35|Space Mono:400,700:m:.95 .4 .5 .5 .65|Fira Code:300..700:m:.85 .2 .45 .45 .3|Source Code Pro:200..900:m:.8 .15 .4 .6 .2|DM Mono:300,400,500:m:.8 .3 .5 .65 .2|Martian Mono:100..800:m:1 .2 .4 .85 .2|Courier Prime:400,700:m:.6 .45 .55 .4 .95|Red Hat Mono:300..700:m:.85 .2 .5 .55 .2|Victor Mono:100..700:m:.75 .7 .45 .5 .3|Azeret Mono:100..900:m:.95 .15 .35 .7 .25|Spline Sans Mono:300..700:m:.85 .25 .6 .55 .2|Instrument Serif:400:d:.15 .7 .45 .85 .3|DM Serif Display:400:d:.15 .8 .7 .55 .3|Playfair Display:400..900:d:.1 .95 .6 .6 .25|Cormorant Garamond:300..700:d:.05 .9 .45 .95 .4|Bricolage Grotesque:200..800:d:.55 .6 .75 .55 .3|Syne:400..800:d:.8 .55 .55 .85 .2|Unbounded:200..900:d:.95 .35 .65 .75 .15|Chakra Petch:300,400,600,700:d:1 .3 .45 .5 .55|Orbitron:400..900:d:1 .4 .4 .8 .2|Young Serif:400:d:.15 .75 .85 .45 .4|Cinzel:400..900:d:.05 1 .5 1 .5|IM Fell English:400:d:0 .95 .6 .5 1|Big Shoulders Display:100..900:d:.75 .2 .35 .25 .5|Oswald:200..700:d:.65 .2 .5 .3 .45|Tenor Sans:400:d:.45 .35 .3 1 .1|Marcellus:400:d:.2 .8 .5 .9 .35|Gloock:400:d:.2 .8 .75 .6 .3|Epilogue:100..900:d:.7 .3 .55 .6 .2|VT323:400:d:1 .2 .4 .4 1`
    .split("|").map((row) => {
      const [name, w, kind, t] = row.split(":");
      const range = w.includes("..") ? w.split("..").map(Number) : null;
      const list = range ? null : w.split(",").map(Number);
      return { name, kind, range, list, spec: range ? w : list.join(";"), traits: t.split(" ").map(Number) };
    });
  const here = [tech, ornament, heat, scale, decay];
  const gumbel = () => -Math.log(-Math.log(rnd() * 0.9998 + 0.0001));
  const pick = (kinds, bias = () => 0) => {
    let best, bestScore = -Infinity;
    for (const ft of FONTS) {
      if (!kinds.includes(ft.kind)) continue;
      const d2 = ft.traits.reduce((a, v, i) => a + (v - here[i]) ** 2, 0);
      const score = -d2 / 0.1 + bias(ft) + gumbel();
      if (score > bestScore) (bestScore = score), (best = ft);
    }
    return best;
  };
  // Monospace body text only when the atmosphere is strongly machined.
  const bodyFont = pick("sam", (ft) => (ft.kind === "m" ? -1.5 - 10 * Math.max(0, 0.82 - tech) : 0));
  const headFont = pick("sadm", (ft) => (ft === bodyFont ? 1.2 : 0));
  const codeFont = pick("m");
  const labelFont = tech * 0.8 + 0.3 * gauss() > 0.5 ? codeFont : bodyFont;
  const FALLBACK = { s: "ui-serif, Georgia, serif", a: "system-ui, -apple-system, sans-serif", m: "ui-monospace, Menlo, monospace", d: "system-ui, sans-serif" };
  const stack = (ft) => `"${ft.name}", ${FALLBACK[ft.kind]}`;
  const weight = (ft, w) => ft.range ? Math.round(clamp(w, ft.range[0], ft.range[1])) : ft.list.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a));

  // Heading size is a ratio of body text; style.css caps it by viewport width so phones stay sane.
  const h1k = f(lerp(1.35, 2, scale * 0.75 + rnd() * 0.25), 2);
  const headW = weight(headFont, lerp(lerp(720, 320, scale), 850, heat * 0.4));
  const bodyW = weight(bodyFont, lerp(340, 450, heat * 0.5 + tech * 0.3 + decay * 0.2));
  const labelUpper = tech * 0.6 + scale * 0.6 + 0.2 * gauss() > 0.7;
  const glowC = (c, k) => (glow * tech > 0.15 ? `0 0 ${f(4 + 14 * glow * k, 1)}px ${hex(c)}${Math.round(90 * glow * k).toString(16).padStart(2, "0")}` : "none");
  const cpl = Math.round(lerp(60, 72, tech * 0.4 + rnd() * 0.6));

  // Scene: a strip of terrain drawn on canvas. One generator, continuous knobs:
  // ridge (sharp crests), swell (smooth rolls), terrace (terraces with hard edges),
  // water (flat lines toward a horizon). Mountains, dunes, shorelines or something
  // built are only regions of these knobs, never drawn as such.
  const relief = sig(1.6 * scale + 1.3 * decay - 1.1 + 1.1 * gauss());
  const ridge = clamp(0.2 + decay * 0.5 + (1 - ornament) * 0.3 - casual * 0.2 + 0.2 * gauss());
  const swell = clamp(ornament * (1 - tech) * 1.3 + 0.15 * gauss());
  const terrace = clamp(tech * tech * 1.2 - 0.3 + 0.15 * gauss());
  const water = clamp(haze * 0.6 + heat * 0.35 + 0.3 * gauss() - 0.45);
  const layers = 2 + Math.round(3 * clamp(scale * 0.7 + rnd() * 0.3));
  const fillK = clamp(1 - tech * 0.8 + 0.2 * gauss());
  const freq = lerp(1.2, 5, clamp(1 - scale * 0.6 + 0.3 * gauss()));
  const levels = Math.round(lerp(3, 9, rnd()));
  const blockW = lerp(34, 9, terrace * rnd() + terrace * 0.3);
  const starsN = Math.round(80 * night * (1 - haze * 0.7) * (0.4 + glow * 0.6));
  const sceneH = Math.round(lerp(70, 170, clamp(scale * 0.5 + relief * 0.5)));
  const NOISE = Array.from({ length: 512 }, () => rnd());
  const noise1 = (u) => {
    const i = Math.floor(u), t = u - i, k = t * t * (3 - 2 * t);
    return lerp(NOISE[((i % 512) + 512) % 512], NOISE[(((i + 1) % 512) + 512) % 512], k);
  };
  const fbm = (u) => {
    let v = 0, a = 0.5, fr = 1, norm = 0;
    const pers = lerp(0.35, 0.62, ridge);
    for (let o = 0; o < 5; o++) { v += a * noise1(u * fr + o * 31.7); norm += a; a *= pers; fr *= 2.03; }
    return v / norm;
  };
  const synodic = ((now - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588) % 1;
  const moonHa = ha - synodic * 360;
  const moonElev = Math.asin(Math.sin(lat * rad) * Math.sin(-decl * Math.cos(2 * Math.PI * synodic) * rad) + Math.cos(lat * rad) * Math.cos(-decl * Math.cos(2 * Math.PI * synodic) * rad) * Math.cos(moonHa * rad)) / rad;
  const skyX = (h) => 0.5 + (lat >= 0 ? 1 : -1) * (((h + 540) % 360) - 180) / 240;

  const drawScene = (cv) => {
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const cs = getComputedStyle(document.documentElement);
    const col = (k) => cs.getPropertyValue(k).trim();
    const bg = col("--bg"), muted = col("--muted"), rindC = col("--rind"), accentC = col("--accent");
    const horizon = water > 0.15 ? H * lerp(0.62, 0.48, water) : H * 0.9;

    // Sky: stars, sun or moon where they really are for this visitor.
    for (let i = 0; i < starsN; i++) {
      const x = NOISE[(i * 7) % 512] * W, y = NOISE[(i * 13 + 5) % 512] * H * 0.55;
      g.globalAlpha = 0.25 + 0.55 * NOISE[(i * 3 + 1) % 512];
      g.fillStyle = muted;
      g.fillRect(x, y, 1 + NOISE[i % 512], 1 + NOISE[i % 512]);
    }
    const disc = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fill(); };
    const r = lerp(5, 10, scale);
    if (elev > -3) {
      const x = W * clamp(skyX(ha), 0.06, 0.94), y = lerp(H * 0.62, H * 0.12, clamp(elev / 70));
      g.globalAlpha = 0.85; g.fillStyle = accentC; disc(x, y, r);
      if (golden > 0.3) { g.globalAlpha = 0.25 * golden; g.strokeStyle = accentC; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r * 2.2, 0, 2 * Math.PI); g.stroke(); }
    } else if (moonElev > 0) {
      const x = W * clamp(skyX(moonHa), 0.06, 0.94), y = lerp(H * 0.62, H * 0.12, clamp(moonElev / 70));
      const lit = (1 - Math.cos(2 * Math.PI * synodic)) / 2;
      g.globalAlpha = 0.9; g.fillStyle = muted; disc(x, y, r * 0.9);
      g.globalAlpha = 1; g.fillStyle = bg; disc(x + (synodic < 0.5 ? -1 : 1) * r * 0.9 * 2 * lit * (lat >= 0 ? 1 : -1), y, r * 0.9);
    }

    // Terrain, back to front.
    const inks = [muted, rindC, rindC, accentC];
    for (let L = 0; L < layers; L++) {
      const depth = (L + 1) / layers;
      // Terrain lives in the lower part of the band; the top third is sky.
      const base = water > 0.15 ? horizon : H * lerp(0.62, 0.98, depth);
      const amp = Math.min(base - H * 0.3, (water > 0.15 ? horizon * 0.5 : H * 0.6) * lerp(0.25, 1, relief) * (1.15 - depth * 0.55));
      const fq = freq * (1 + (1 - depth) * 1.4);
      const ink = inks[Math.min(inks.length - 1, Math.floor(depth * inks.length * 0.75))];
      const height = (x) => {
        const u = (x / W) * fq + L * 13.7;
        let n = fbm(u);
        n = lerp(n, 1 - Math.abs(2 * n - 1), ridge);
        n = lerp(n, 0.5 + 0.5 * Math.sin(u * Math.PI + L * 1.9), swell);
        n = lerp(n, Math.round(n * levels) / levels, terrace);
        return base - amp * n;
      };
      g.beginPath();
      g.moveTo(0, H);
      let py = height(0);
      g.lineTo(0, py);
      const dx = terrace > 0.35 ? blockW : 2;
      for (let x = dx; x <= W + dx; x += dx) {
        const y = height(x);
        if (terrace > 0.35) g.lineTo(x, py);
        g.lineTo(x, y);
        py = y;
      }
      g.lineTo(W + dx, H);
      g.closePath();
      g.globalAlpha = lerp(0.04, 0.14, depth) * fillK;
      g.fillStyle = ink; g.fill();
      g.globalAlpha = lerp(0.18, 0.6, depth);
      g.strokeStyle = ink; g.lineWidth = lerp(0.7, 1.4, depth);
      g.lineJoin = ornament > tech ? "round" : "miter";
      g.stroke();
      if (water > 0.15) { g.globalAlpha = 1; g.fillStyle = bg; g.fillRect(0, horizon + 0.5, W, H); }
    }

    // Water: flat broken lines, closer together toward the horizon.
    if (water > 0.15) {
      const lines = 3 + Math.round(8 * water);
      g.strokeStyle = muted; g.lineWidth = 1;
      for (let i = 0; i < lines; i++) {
        const t = (i + 1) / (lines + 1), y = horizon + (H - horizon) * t ** 1.6;
        g.globalAlpha = lerp(0.18, 0.5, t);
        let x = -NOISE[(i * 11) % 512] * 40;
        while (x < W) {
          const len = lerp(20, 140, NOISE[Math.floor(x + i * 97) & 511]) * lerp(0.5, 1.3, t);
          g.beginPath();
          g.moveTo(x, y + Math.sin(x * 0.03 + i) * swell);
          g.lineTo(x + len, y + Math.sin((x + len) * 0.03 + i) * swell);
          g.stroke();
          x += len + lerp(8, 60, NOISE[Math.floor(x * 1.7 + i * 31) & 511]) * (1.2 - t);
        }
      }
    }
    g.globalAlpha = 1;
  };
  const sceneUp = () => {
    const cv = document.querySelector("canvas.scene");
    if (!cv || !cv.getContext) return;
    let raf = 0;
    const redraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => drawScene(cv)); };
    redraw();
    if (window.ResizeObserver) new ResizeObserver(redraw).observe(cv);
    matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", redraw);
  };

  const vars = {
    "--body": stack(bodyFont),
    "--head": stack(headFont),
    "--label": stack(labelFont),
    "--mono": stack(codeFont),
    "--body-w": bodyW, "--head-w": headW, "--label-w": weight(labelFont, lerp(400, 600, tech * 0.5 + heat * 0.3)),
    // Normalise x-height so every family reads at the same apparent size.
    "--xh": f(lerp(0.49, 0.53, rnd()), 3),
    "--body-k": f(lerp(0.97, 1.03, scale * 0.5 + rnd() * 0.5), 3),
    "--lh": f(lerp(1.5, 1.74, haze * 0.5 + scale * 0.3 + rnd() * 0.2), 2),
    // First guess in ch; replaced by a measured value once the font is in (see below).
    "--measure": f(cpl * (bodyFont.kind === "m" ? 1 : 0.85), 1) + "ch",
    "--h1-k": h1k,
    "--head-track": f(lerp(-0.035, 0.05, scale * tech * 0.7 + (1 - heat) * 0.2 - (headFont.kind === "s" || headFont.kind === "d" ? 0.15 : 0)), 3) + "em",
    "--label-track": f(labelUpper ? lerp(0.06, 0.22, scale) : lerp(0, 0.04, tech), 3) + "em",
    "--label-case": labelUpper ? "uppercase" : "none",
    "--label-size": f(labelUpper ? 0.72 : 0.82, 2) + "rem",
    "--space": f(lerp(0.8, 1.7, scale), 2),
    "--indent": f(lerp(0, 3.5, scale * rnd()), 2) + "rem",
    "--radius": f(lerp(0, 14, clamp(heat * 0.5 + ornament * 0.6 - tech * 0.5 + 0.2)), 1) + "px",
    "--ul-thick": f(lerp(1, 3, heat * 0.5 + rnd() * 0.5), 2) + "px",
    "--ul-off": f(lerp(0.12, 0.36, scale * 0.5 + rnd() * 0.5), 2) + "em",
    "--ul-style": ornament > 0.68 ? "wavy" : decay > 0.7 ? "dotted" : "solid",
    "--rule": rule, "--rule-h": ruleH + "px",
    "--hr-w": f(lerp(18, 100, scale * 0.7 + rnd() * 0.3), 0) + "%",
    "--quote-w": f(lerp(1, 6, heat * 0.5 + ornament * 0.5), 1) + "px",
    "--code-border": f(clamp(1 - phosphor * 1.4 + 0.3 * gauss()) > 0.4 ? 1 : 0) + "px",
    "--avatar-r": avatarR,
    "--avatar-rot": f(gauss() * 7 * ornament, 1) + "deg",
    "--peek-dur": f(lerp(0.45, 1.3, ornament * 0.6 + rnd() * 0.4), 2) + "s",
    "--peek-bounce": f(lerp(1, 1.9, ornament * (1 - tech)), 2),
    "--grain-img": grainImg,
    "--scene-h": sceneH + "px",
  };

  const block = (p, isDark) => ({
    "--bg": hex(p.bg), "--text": hex(p.text), "--muted": hex(p.muted), "--accent": hex(p.accent),
    "--accent-soft": hex(p.soft), "--rind": hex(p.rind), "--border": hex(p.border), "--code-bg": hex(p.code),
    "--img-bg": isDark ? hex(light.bg) : "transparent",
    "--marker": marker(p.rind),
    "--glow": isDark ? glowC(p.accent, 1) : "none",
    "--code-shadow": phosphor > 0.25 || (tech > 0.6 && decay > 0.4) ? `${f(2 + 3 * decay, 1)}px ${f(2 + 3 * decay, 1)}px 0 ${hex(p.border)}` : "none",
    "--grain": f(decay * (isDark ? 0.09 : 0.07)),
    "--scan": f(isDark ? glow * tech * 0.06 : tech * decay * 0.025),
  });

  const css = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(";");
  const style = document.createElement("style");
  style.id = "look";
  style.textContent = `:root:root{${css(vars)};${css(block(light, false))}}@media (prefers-color-scheme: dark){:root:root{${css(block(dark, true))}}}`;
  document.head.appendChild(style);

  const families = [...new Set([bodyFont, headFont, codeFont, labelFont])];
  const font = document.createElement("link");
  font.rel = "stylesheet";
  font.href = "https://fonts.googleapis.com/css2?" + families
    .map((ft) => "family=" + ft.name.replace(/ /g, "+") + (ft.spec === "400" ? "" : ":wght@" + ft.spec))
    .join("&") + "&display=swap";
  document.head.appendChild(font);

  // Fit the column to a character count, measured in the real font once it has loaded.
  const SAMPLE = "The quick brown fox jumps over the lazy dog while the leader replicates its log to every follower.";
  const fitMeasure = () => {
    const wrap = document.querySelector(".wrap");
    if (!wrap) return;
    const probe = document.createElement("span");
    probe.textContent = SAMPLE;
    probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap";
    wrap.appendChild(probe);
    const perChar = probe.getBoundingClientRect().width / SAMPLE.length / parseFloat(getComputedStyle(wrap).fontSize);
    probe.remove();
    if (perChar > 0) document.documentElement.style.setProperty("--measure", f(cpl * perChar, 2) + "em");
  };
  document.addEventListener("DOMContentLoaded", () => {
    sceneUp();
    fitMeasure();
    document.fonts.load(`${bodyW} 16px "${bodyFont.name}"`).then(fitMeasure, () => {});
  });

  const isDark = matchMedia("(prefers-color-scheme: dark)").matches;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    m.content = hex((m.media.includes("dark") ? dark : light).bg);
  });

  const pal = (p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, hex(v)]));
  window.__look = {
    light: pal(light), dark: pal(dark), isDark,
    body: stack(bodyFont),
    fonts: { body: bodyFont.name, head: headFont.name, code: codeFont.name, label: labelFont.name },
    axes: { heat, tech, decay, ornament, glow, scale, casual },
    sky: { tz, lat, lon, elev, temp, haze, seed },
    scene: { relief, ridge, swell, terrace, water, layers, starsN },
  };
})();
