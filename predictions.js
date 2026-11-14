/* Kutumb Kundali: Predictions tab + "Ask your Kundali" chat.
   Everything is worked out in the browser from the chart's planets, Vimshottari dashas and the day's transits.
   Uses the astro helpers defined in index.html (SIGNS, computeChart output, dashaAt, planetVerdict, analyzeHouse, ...). */
(function () {
  "use strict";
  const NS = 360 / 27;
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const ord = (n) => n + (n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DAY = 86400000;
  const fmtDay = (ms) => new Date(ms).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const fmtShort = (ms) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const fmtMon = (ms) => new Date(ms).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
  const WEEKDAY_LORD = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];

  /* ---------------- reference text ---------------- */
  const LAGNA_TRAITS = [
    "Direct, energetic and quick to start things. You like to lead, act fast and learn by doing; patience is your life lesson.",
    "Steady, practical and loyal. You value comfort, security and the good things in life, and you finish what you begin; stubbornness can creep in.",
    "Curious, witty and adaptable. You think fast, talk well and enjoy variety; focusing on one thing at a time is the lesson.",
    "Caring, protective and intuitive. Home and family matter deeply to you; moods can swing, so emotional boundaries help.",
    "Warm, proud and generous, with natural presence. You like to shine and to lead from the front; ego needs watching.",
    "Analytical, helpful and detail-minded. You improve whatever you touch; worry and over-criticism are the traps.",
    "Charming, fair-minded and sociable. You seek balance and partnership and have good taste; decisions can take time.",
    "Intense, private and determined. You go deep, read people well and rarely give up; trust comes slowly.",
    "Optimistic, honest and freedom-loving. You are drawn to learning, travel and big ideas; follow-through is the lesson.",
    "Ambitious, disciplined and patient. You build steadily and take responsibility seriously; success often grows with age.",
    "Independent, inventive and humanitarian. You think differently and value friends and causes; you can seem detached.",
    "Gentle, imaginative and compassionate. You are intuitive and spiritual by nature; practical boundaries keep you strong.",
  ];
  const MOON_TRAITS = [
    "Your mind is quick and restless: you feel things fast and move on fast.",
    "Emotionally steady and content (the Moon is exalted here): comfort, good food and security calm you.",
    "A busy, curious mind that needs conversation, reading and variety.",
    "Deeply feeling and nurturing (the Moon's own sign): you need a secure home base.",
    "Proud, warm feelings: you need appreciation, loyalty and a little applause.",
    "A careful, analytical mind that can worry about details; routine settles you.",
    "You need harmony and good company; conflict unsettles you more than most.",
    "Intense, private emotions (the Moon is debilitated here): you feel deeply and remember everything, so letting go is the lesson.",
    "Optimistic and philosophical: you need freedom and a sense of meaning.",
    "Reserved and practical with feelings: you show love through duty and reliability.",
    "Detached and idealistic: you need space and like-minded friends.",
    "Sensitive, dreamy and empathetic: you absorb the moods around you, so quiet time recharges you.",
  ];
  const NAK_TRAITS = ["quick, healing, pioneering energy", "strong will, creativity and a sense of responsibility", "sharpness, determination and a protective streak", "charm, artistic taste and steady growth", "a searching, curious and gentle nature", "intensity and intelligence that transform through storms", "renewal, optimism and coming back stronger", "nourishing, dependable and devoted care", "perception, strategy and intensity", "dignity, respect for tradition and leadership", "pleasure, creativity and warmth", "loyalty, generosity and helpful partnerships", "skilful hands, wit and resourcefulness", "design sense, beauty and making things shine", "independence, flexibility and business sense", "goal-driven focus and ambition", "friendship, devotion and success through groups", "seniority, protectiveness and responsibility", "getting to the root of things, research and change", "conviction, energy and persuasion", "lasting victory through integrity", "listening, learning and connecting people", "rhythm, prosperity and success in groups", "healing, independence and research", "idealism, intensity and transformation", "depth, wisdom and calm self-control", "kindness, guidance and safe journeys"];
  const CAREER_FIELDS = {
    Sun: ["government and administration", "leadership and management", "medicine", "politics and public service"],
    Moon: ["hospitality and food", "nursing and care work", "public-facing roles", "travel, shipping and dairy/agriculture"],
    Mars: ["engineering", "defence, police and security", "surgery and sport", "real estate and construction"],
    Mercury: ["IT and software", "writing, media and communication", "accounting and trading", "teaching and analysis"],
    Jupiter: ["teaching and academia", "law", "banking, finance and advisory", "consulting and counselling"],
    Venus: ["arts, design and fashion", "entertainment and media", "beauty and luxury goods", "hospitality and events"],
    Saturn: ["operations and manufacturing", "infrastructure, mining and oil", "law and justice", "long-term, process-driven service roles"],
    Rahu: ["technology and new media", "aviation and foreign companies", "research", "unconventional or fast-changing fields"],
    Ketu: ["research and analysis", "programming and mathematics", "healing and alternative medicine", "spiritual work"],
  };
  const LUCKY = {
    Sun: { colour: "orange, gold and saffron", number: 1, day: "Sunday", gem: "Ruby" },
    Moon: { colour: "white, cream and silver", number: 2, day: "Monday", gem: "Pearl" },
    Mars: { colour: "red and coral", number: 9, day: "Tuesday", gem: "Red Coral" },
    Mercury: { colour: "green", number: 5, day: "Wednesday", gem: "Emerald" },
    Jupiter: { colour: "yellow and gold", number: 3, day: "Thursday", gem: "Yellow Sapphire (Pukhraj)" },
    Venus: { colour: "white, pink and pastel shades", number: 6, day: "Friday", gem: "Diamond or White Sapphire" },
    Saturn: { colour: "dark blue and black", number: 8, day: "Saturday", gem: "Blue Sapphire (Neelam)" },
  };
  const TARA = ["Janma", "Sampat", "Vipat", "Kshema", "Pratyak", "Sadhana", "Naidhana", "Mitra", "Param Mitra"];
  const TARA_MEANING = ["your birth star: a sensitive day, keep things simple", "wealth and gains", "obstacles and minor losses", "wellbeing and comfort", "hurdles and opposition", "achievement: effort pays off", "a weak, draining star: be careful", "a friendly, helpful star", "a very friendly, supportive star"];
  const TARA_SCORE = [48, 70, 32, 66, 36, 70, 25, 66, 72];

  const TOPICS = {
    general: { name: "your day", houses: [1], karaka: ["Moon"] },
    health: { name: "health", houses: [1, 6, 8], karaka: ["Sun", "Moon"] },
    wealth: { name: "money and wealth", houses: [2, 11], karaka: ["Jupiter", "Venus"] },
    career: { name: "career and work", houses: [10, 6], karaka: ["Saturn", "Sun", "Mercury"] },
    love: { name: "love and marriage", houses: [7, 5], karaka: ["Venus"] },
    education: { name: "studies and exams", houses: [4, 5], karaka: ["Mercury", "Jupiter"] },
    travel: { name: "travel", houses: [3, 9, 12], karaka: ["Rahu", "Moon"] },
    family: { name: "family and home", houses: [4, 2], karaka: ["Moon"] },
    children: { name: "children", houses: [5], karaka: ["Jupiter"] },
    property: { name: "property and vehicles", houses: [4], karaka: ["Mars", "Venus"] },
  };
  const TIPS = {
    general: ["A good day to act on plans, meet people and start things.", "An ordinary day: steady effort and routine work best.", "Take it slow, avoid big decisions and keep your temper cool."],
    health: ["Good for exercise, check-ups or starting a healthier routine.", "Keep a steady routine, eat on time and don't overdo it.", "Rest well, avoid risky activity and don't ignore any symptoms."],
    wealth: ["Favourable for planned financial steps, negotiations and collecting dues.", "Stick to your budget and review details before committing money.", "Avoid big purchases, lending money or speculative bets."],
    career: ["Good for interviews, pitching ideas and meeting seniors.", "Steady progress: finish pending work and keep commitments.", "Keep a low profile, double-check your work and avoid clashes with seniors."],
    love: ["Warm, open conversations and plans with your partner go well.", "Be patient and listen more than you speak.", "Avoid arguments and big relationship decisions for now."],
    education: ["Great for study, exams and learning something new.", "Revise steadily and break work into small parts.", "Focus may wander: revise basics and get proper rest."],
    travel: ["Journeys tend to go smoothly: a good time to set off.", "Fine for routine travel; keep some buffer in your plans.", "Delays are possible: avoid starting long journeys if you can."],
    family: ["Good for family time, gatherings and sorting home matters.", "Small differences may come up; a calm word fixes them.", "Tempers may run short at home: stay patient and avoid old arguments."],
    children: ["Good for time with children and decisions about their future.", "Be supportive but don't push too hard.", "Give children extra patience and attention."],
    property: ["Good for property paperwork, visits and vehicle decisions.", "Research more before signing anything.", "Postpone property or vehicle deals if you can."],
  };

  /* ---------------- astro helpers ---------------- */
  function sidLon(body, date) {
    const t = Astronomy.MakeTime(date), ay = ayanamsa(date);
    if (body === "Rahu") return norm360(meanNode(t) - ay);
    if (body === "Ketu") return norm360(meanNode(t) - ay + 180);
    return norm360(eclLon(body, t) - ay);
  }
  const nakOf = (lon) => { const i = Math.floor(lon / NS); return { i, name: NAKSHATRAS[i], lord: NAK_LORD_CYCLE[i % 9], pada: Math.floor((lon % NS) / (NS / 4)) + 1 }; };
  const houseFrom = (sign, from) => ((sign - from + 12) % 12) + 1;
  const scoreLabel = (s) => (s >= 58 ? "positive" : s <= 42 ? "negative" : "neutral");
  const scoreWord = (s) => (s >= 66 ? "very supportive" : s >= 58 ? "supportive" : s > 42 ? "mixed" : s > 34 ? "testing" : "quite testing");
  const tipFor = (t, s) => TIPS[t][s >= 58 ? 0 : s > 42 ? 1 : 2];
  const lordOfHouse = (c, h) => SIGN_LORDS[(c.ascSignIdx + h - 1) % 12];
  const dignity = (p, sign) => (EXALT[p] === sign ? "exalted" : DEBIL[p] === sign ? "debilitated" : OWN[p] && OWN[p].includes(sign) ? "in its own sign" : "");

  function linkOf(c, L, T) {
    const own = ownedHouses(c, L).filter((h) => T.houses.includes(h));
    if (own.length) return `${L} rules your ${own.map(ord).join(" & ")} house (${own.map((h) => HOUSE_MEANING[h]).join(", ")})`;
    const h = c.planets[L].house;
    if (T.houses.includes(h)) return `${L} sits in your ${ord(h)} house (${HOUSE_MEANING[h]})`;
    if (T.karaka.includes(L)) return `${L} is the natural significator of ${T.name}`;
    return null;
  }

  /* one calendar day, with all the factors we use */
  function dayInfo(c, y, m, d) {
    const ms = Date.UTC(y, m, d, 12), date = new Date(ms);
    const ds = dashaAt(c, ms);
    const moonLon = sidLon("Moon", date), moonSign = Math.floor(moonLon / 30), nak = nakOf(moonLon);
    const fromMoon = houseFrom(moonSign, c.planets.Moon.signIdx), fromLagna = houseFrom(moonSign, c.ascSignIdx);
    const tara = ((nak.i - c.moonNakIdx + 27) % 27) % 9;
    const wdLord = WEEKDAY_LORD[date.getUTCDay()];
    const tr = transitAt(c, date);
    const moonGood = FAV_MOON_HOUSES.includes(fromMoon);
    const moonScore = moonGood ? 68 : fromMoon === 8 ? 24 : 42;
    const dasha = compositeScore(c, ds);
    const score = dasha * 0.4 + moonScore * 0.3 + TARA_SCORE[tara] * 0.2 + planetVerdict(c, wdLord).score * 0.1;
    return { ms, ds, moonSign, nak, fromMoon, fromLagna, tara, wdLord, tr, moonGood, dasha, score };
  }
  function topicDay(c, t, di) {
    const T = TOPICS[t], why = [];
    let s = di.score;
    const nat = T.houses.reduce((a, h) => a + analyzeHouse(c, h).score, 0) / T.houses.length;
    s += (nat - 3) * 4;
    [[di.ds.maha.lord, 0.12, "Mahadasha"], [di.ds.antar.lord, 0.1, "Antardasha"], [di.ds.praty.lord, 0.06, "Pratyantardasha"]].forEach(([L, w, lvl]) => {
      const link = linkOf(c, L, T);
      if (link) { const v = planetVerdict(c, L); s += (v.score - 50) * w * 1.5; if (lvl !== "Pratyantardasha" || !why.length) why.push({ lvl, L, link, v }); }
    });
    if (T.houses.includes(di.fromLagna)) s += di.moonGood ? 4 : -4;
    if (t !== "general") {
      if ([2, 5, 7, 9, 11].includes(di.tr.jupFromMoon) && ["wealth", "love", "education", "career", "children"].includes(t)) s += 3;
      if ([12, 1, 2].includes(di.tr.satFromMoon) && ["health", "career", "wealth"].includes(t)) s -= 3;
      if (t === "health" && di.fromMoon === 8) s -= 5;
    }
    if (di.tara === 6) s -= 4;
    if (di.fromMoon === 8) s = Math.min(s, 44);
    return { score: Math.round(clampN(s, 6, 94)), natal: nat, why };
  }
  function dayReasons(c, t, di, td) {
    const T = TOPICS[t], out = [];
    out.push(`The Moon is in <b>${SIGNS[di.moonSign]}</b>, the ${ord(di.fromMoon)} from your natal Moon: ${di.fromMoon === 8 ? "<b>Chandrashtama</b>, the most sensitive Moon position of the month" : di.moonGood ? "a favourable position for day-to-day affairs" : "a less helpful position for daily affairs"}${T.houses.includes(di.fromLagna) && t !== "general" ? `. It also passes through your ${ord(di.fromLagna)} house (${HOUSE_MEANING[di.fromLagna]}), so ${T.name} is in focus` : ""}.`);
    out.push(`The Moon's star is <b>${di.nak.name}</b>, a <b>${TARA[di.tara]} tara</b> from your birth star ${c.moonNakshatra}: ${TARA_MEANING[di.tara]}.`);
    const v = (L) => wordFor(planetVerdict(c, L).label);
    out.push(`You are running <b>${di.ds.maha.lord} Mahadasha / ${di.ds.antar.lord} Antardasha</b> (sub-period ${di.ds.praty.lord}). In your chart ${di.ds.maha.lord} is ${v(di.ds.maha.lord)} and ${di.ds.antar.lord} is ${v(di.ds.antar.lord)}.`);
    if (t !== "general") {
      if (td.why.length) td.why.slice(0, 2).forEach((w) => out.push(`${w.lvl} lord ${w.link}, so this period brings ${T.name} into focus; ${w.L} is ${wordFor(w.v.label)} in your chart.`));
      else out.push(`None of your current dasha lords rules your ${T.name} houses, so this period doesn't put ${T.name} centre stage; day-to-day transits matter more.`);
      const n = Math.round(td.natal);
      out.push(`In your birth chart the ${T.houses.map(ord).join(" & ")} house${T.houses.length > 1 ? "s" : ""} score <b>${n}/5</b>: ${n >= 4 ? "a strong natural base" : n <= 2 ? "an area that needs extra care through life" : "a balanced base"}.`);
      if (["wealth", "love", "education", "career", "children"].includes(t) && [2, 5, 7, 9, 11].includes(di.tr.jupFromMoon)) out.push(`Jupiter's transit (${ord(di.tr.jupFromMoon)} from your Moon) adds a helpful background lift.`);
      if (["health", "career", "wealth"].includes(t) && [12, 1, 2].includes(di.tr.satFromMoon)) out.push(`Saturn's <b>Sade Sati</b> is running, which adds pressure in the background: slow and steady works best.`);
    }
    if (di.fromMoon === 8) out.push(`Because it's Chandrashtama, traditional advice is to avoid starting important things today and to keep calm.`);
    out.push(`It's ${new Date(di.ms).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" })}, ruled by ${di.wdLord}, which is ${wordFor(planetVerdict(c, di.wdLord).label)} for you.`);
    return out;
  }

  /* ---------------- chart-level analysis ---------------- */
  function yogas(c) {
    const P = c.planets, out = [];
    const jFromMoon = houseFrom(P.Jupiter.signIdx, P.Moon.signIdx);
    if ([1, 4, 7, 10].includes(jFromMoon)) out.push(["good", "Gajakesari Yoga", `Jupiter is in a kendra (${ord(jFromMoon)}) from the Moon: wisdom, respect and protection in difficult times.`]);
    if (P.Sun.signIdx === P.Mercury.signIdx) out.push(["good", "Budhaditya Yoga", "Sun and Mercury together: intelligence, good communication and a sharp business mind."]);
    if (P.Moon.signIdx === P.Mars.signIdx) out.push(["good", "Chandra-Mangal Yoga", "Moon and Mars together: drive and the ability to earn through your own effort."]);
    const MP = { Mars: "Ruchaka", Mercury: "Bhadra", Jupiter: "Hamsa", Venus: "Malavya", Saturn: "Sasa" };
    const MPT = { Mars: "courage, leadership and physical strength", Mercury: "intellect, eloquence and skill in business", Jupiter: "wisdom, respect and a righteous nature", Venus: "charm, comfort, art and a pleasant life", Saturn: "authority through hard work and influence over many people" };
    Object.keys(MP).forEach((p) => { if (KENDRA.includes(P[p].house) && (EXALT[p] === P[p].signIdx || (OWN[p] || []).includes(P[p].signIdx))) out.push(["good", `${MP[p]} Yoga (Pancha Mahapurusha)`, `${p} is strong in a kendra (house ${P[p].house}): ${MPT[p]}.`]); });
    const kl = [1, 4, 7, 10].map((h) => lordOfHouse(c, h)), tl = [5, 9].map((h) => lordOfHouse(c, h));
    let raj = null;
    kl.forEach((a) => tl.forEach((b) => { if (!raj && a !== b && P[a].house === P[b].house) raj = [a, b]; }));
    if (raj) out.push(["good", "Raja Yoga", `${raj[0]} (a kendra lord) and ${raj[1]} (a trikona lord) sit together in house ${P[raj[0]].house}: rise in status, especially in their dashas.`]);
    const dl = [2, 11].map((h) => lordOfHouse(c, h));
    let dhana = null;
    dl.forEach((a) => tl.forEach((b) => { if (!dhana && a !== b && P[a].house === P[b].house) dhana = [a, b]; }));
    if (dhana) out.push(["good", "Dhana Yoga", `${dhana[0]} (a wealth-house lord) joins ${dhana[1]} (a fortune-house lord) in house ${P[dhana[0]].house}: good earning potential.`]);
    const vr = [6, 8, 12].filter((h) => { const L = lordOfHouse(c, h); return [6, 8, 12].includes(P[L].house) && P[L].house !== h; });
    if (vr.length) out.push(["good", "Viparita Raja Yoga", `The lord of your ${vr.map(ord).join(" & ")} house sits in another difficult house: success that comes after setbacks, often unexpectedly.`]);
    if ([1, 2, 4, 7, 8, 12].includes(P.Mars.house)) {
      const mild = EXALT.Mars === P.Mars.signIdx || OWN.Mars.includes(P.Mars.signIdx);
      out.push(["tense", "Manglik (Kuja) Dosha", `Mars is in your ${ord(P.Mars.house)} house from the Ascendant${mild ? ", but in its own or exalted sign, which softens it a lot" : ""}. Traditionally checked before marriage; it is usually considered cancelled when both partners are Manglik.`]);
    }
    const rahu = P.Rahu.lonSid, side = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"].map((p) => norm360(P[p].lonSid - rahu) < 180);
    if (side.every((x) => x) || side.every((x) => !x)) out.push(["tense", "Kaal Sarp Yoga", "All seven planets fall on one side of the Rahu–Ketu axis: life can swing between highs and lows, and results come after sustained effort."]);
    const near = ["Mars", "Mercury", "Jupiter", "Venus", "Saturn"].filter((p) => [2, 12, 1].includes(houseFrom(P[p].signIdx, P.Moon.signIdx)));
    if (!near.length) out.push(["tense", "Kemadruma Yoga", "No planets on either side of the Moon: feelings of being on your own at times. Gajakesari or a strong Moon reduces it."]);
    PLANETS_ORDER.forEach((p) => { if (DEBIL[p] === P[p].signIdx) out.push(["neutral", `${p} debilitated`, `${p} is in its weakest sign (${SIGNS[P[p].signIdx]}): its themes (${DASHA_SHORT[p]}) need extra effort, especially during its dasha.`]); });
    return out;
  }
  function sadeSatiWindows(c, fromYear, toYear) {
    const moon = c.planets.Moon.signIdx, wins = [];
    let cur = null;
    for (let y = fromYear; y <= toYear; y++) for (let m = 0; m < 12; m++) {
      const ms = Date.UTC(y, m, 15), sat = Math.floor(sidLon("Saturn", new Date(ms)) / 30), h = houseFrom(sat, moon), on = [12, 1, 2].includes(h);
      if (on) { if (cur && ms - cur.end < 400 * DAY) cur.end = ms; else { cur = { start: ms, end: ms }; wins.push(cur); } }
    }
    return wins.filter((w) => w.end - w.start > 200 * DAY);
  }
  function sadeSatiNow(c) {
    const y = new Date().getUTCFullYear(), now = Date.now();
    const wins = sadeSatiWindows(c, y - 8, y + 30);
    const cur = wins.find((w) => now >= w.start - 20 * DAY && now <= w.end + 20 * DAY);
    const next = wins.find((w) => w.start > now);
    const tr = transitAt(c, new Date());
    return { cur, next, phase: tr.satFromMoon === 12 ? "rising (first) phase" : tr.satFromMoon === 1 ? "peak (second) phase" : tr.satFromMoon === 2 ? "setting (last) phase" : "", dhaiya: [4, 8].includes(tr.satFromMoon), tr };
  }
  function bestWindows(c, t, years) {
    const T = TOPICS[t], now = Date.now(), end = now + years * 365.25 * DAY, out = [];
    buildDasha(c).forEach((maha) => {
      if (maha.end < now || maha.start > end) return;
      buildAntardashas(maha).forEach((a) => {
        if (a.end < now || a.start > end) return;
        const from = Math.max(a.start, now), to = Math.min(a.end, end);
        if (to - from < 45 * DAY) return;
        let s = 50; const why = [];
        [[maha.lord, 0.4], [a.lord, 0.6]].forEach(([L, w]) => {
          const link = linkOf(c, L, T), v = planetVerdict(c, L).score;
          if (link) { s += ((v - 45) * 0.5 + 8) * w; why.push(link); } else s += (v - 50) * 0.15 * w;
        });
        const tr = transitAt(c, new Date((from + to) / 2)), jl = houseFrom(tr.jupSign, c.ascSignIdx);
        const touched = T.houses.filter((h) => [jl, ((jl + 3) % 12) + 1, ((jl + 5) % 12) + 1, ((jl + 7) % 12) + 1].includes(h));
        if (touched.length) { s += 6; why.push(`Jupiter's transit through ${SIGNS[tr.jupSign]} blesses your ${touched.map(ord).join(" & ")} house`); }
        if ([12, 1, 2].includes(tr.satFromMoon)) s -= 3;
        out.push({ maha: maha.lord, antar: a.lord, from, to, s: Math.round(s), why: [...new Set(why)] });
      });
    });
    return out;
  }

  /* ---------------- Predictions tab ---------------- */
  function renderPredictions(m) {
    const box = document.getElementById("predict-content");
    if (!box || !m) return;
    const c = m.chart, P = c.planets, now = Date.now();
    const d = dashaAt(c, now), antars = buildAntardashas(d.maha), ai = antars.indexOf(antars.find((a) => a.lord === d.antar.lord && a.start === d.antar.start));
    const nextA = antars[ai + 1] || buildAntardashas(buildDasha(c).find((x) => x.start >= d.maha.end) || d.maha)[0];
    const ss = sadeSatiNow(c);
    const lagLord = SIGN_LORDS[c.ascSignIdx], lucky = LUCKY[lagLord];
    const card = (title, body) => `<div class="pcard"><h4>${title}</h4>${body}</div>`;
    const dots = (n) => { let h = ""; for (let i = 1; i <= 5; i++) h += `<span class="${i <= n ? "on" : ""}"></span>`; return `<div class="meter">${h}</div>`; };

    // nature
    const nature = card("🪔 Your nature",
      `<p><b>Ascendant ${SIGNS[c.ascSignIdx]}</b> (ruled by ${lagLord}): ${LAGNA_TRAITS[c.ascSignIdx]}</p>
       <p><b>Moon in ${SIGNS[P.Moon.signIdx]}</b>: ${MOON_TRAITS[P.Moon.signIdx]}</p>
       <p><b>Birth star ${c.moonNakshatra}</b> (pada ${c.moonPada}, lord ${NAK_LORD_CYCLE[c.moonNakIdx % 9]}): ${NAK_TRAITS[c.moonNakIdx]}.</p>
       <p><b>Sun in ${SIGNS[P.Sun.signIdx]}</b>, house ${P.Sun.house}: your drive and sense of purpose are tied to ${HOUSE_KEYWORDS[P.Sun.house].join(", ").toLowerCase()}.</p>`);

    // now
    let ssText;
    if (ss.cur) ssText = `<b>Sade Sati is running</b> (${ss.phase || "edge of the window"}, roughly ${fmtMon(ss.cur.start)} – ${fmtMon(ss.cur.end)}). Saturn asks for patience, discipline and steady effort; results are slow but lasting.`;
    else if (ss.dhaiya) ssText = `Saturn is in a <b>Dhaiya</b> angle (${ord(ss.tr.satFromMoon)} from your Moon): extra responsibility and some friction in routine. ${ss.next ? `Next Sade Sati: around ${fmtMon(ss.next.start)} – ${fmtMon(ss.next.end)}.` : ""}`;
    else ssText = `No Sade Sati now. ${ss.next ? `The next one is due around <b>${fmtMon(ss.next.start)} – ${fmtMon(ss.next.end)}</b>.` : ""}`;
    const nowCard = card("⏳ Right now",
      `<div class="dd-chain"><div class="lvl"><span style="color:${planetVerdict(c, d.maha.lord).color}">Mahadasha</span><b>${d.maha.lord}</b><small>${fmtMon(d.maha.start)} – ${fmtMon(d.maha.end)}</small></div>
       <div class="lvl"><span style="color:${planetVerdict(c, d.antar.lord).color}">Antardasha</span><b>${d.antar.lord}</b><small>${fmtShort(d.antar.start)} – ${fmtShort(d.antar.end)}</small></div>
       <div class="lvl"><span style="color:${planetVerdict(c, d.praty.lord).color}">Pratyantar</span><b>${d.praty.lord}</b><small>until ${fmtShort(d.praty.end)}</small></div></div>
       <p>${dashaImpactText(d.maha.lord, d.antar.lord, d.praty.lord, c)}</p>
       ${nextA ? `<p><b>Next change:</b> ${nextA.lord} Antardasha from ${fmtShort(nextA.start)}, bringing ${DASHA_SHORT[nextA.lord]} (${wordFor(planetVerdict(c, nextA.lord).label)} for you).</p>` : ""}
       <p><b>Saturn:</b> ${ssText}</p>`);

    // yogas
    const ys = yogas(c);
    const yogaCard = card("✨ Yogas & doshas", ys.length ? ys.map(([tag, n, t]) => `<div class="relrow"><span class="tag ${tag}">${tag === "good" ? "yoga" : tag === "tense" ? "dosha" : "note"}</span><span><b>${n}</b>: ${t}</span></div>`).join("") : `<p>No major classical yogas or doshas stand out; the chart works mainly through house lords and dashas.</p>`);

    // areas
    const tenthSign = (c.ascSignIdx + 9) % 12, tenthLord = SIGN_LORDS[tenthSign], in10 = PLANETS_ORDER.filter((p) => P[p].house === 10);
    const strongest = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"].sort((a, b) => planetVerdict(c, b).score - planetVerdict(c, a).score)[0];
    const fieldPlanets = [...new Set([tenthLord, ...in10, strongest])];
    const fields = [...new Set(fieldPlanets.flatMap((p) => CAREER_FIELDS[p].slice(0, 2)))].slice(0, 6);
    const area = (key, label, houses, extra) => {
      const r = themeText(label, houses, c);
      const w = bestWindows(c, key, 6).filter((x) => x.s >= 56).sort((a, b) => b.s - a.s).slice(0, 1)[0];
      return `<div class="pcard"><h4>${label}${dots(r.score)}</h4><p>${extra || ""}${r.score >= 4 ? "A natural strength in your chart." : r.score <= 2 ? "This area needs conscious care and effort." : "A balanced, workable picture: effort pays off."}</p>
        ${w ? `<p class="small"><b>Best window ahead:</b> ${w.maha}–${w.antar} period, ${fmtMon(w.from)} – ${fmtMon(w.to)}${w.why.length ? ` (${w.why[0]})` : ""}.</p>` : ""}</div>`;
    };
    const careerExtra = `Your 10th house is ${SIGNS[tenthSign]}; its lord ${tenthLord} sits in house ${P[tenthLord].house}${dignity(tenthLord, P[tenthLord].signIdx) ? `, ${dignity(tenthLord, P[tenthLord].signIdx)}` : ""}${in10.length ? `, and ${in10.join(", ")} occupy the 10th` : ""}. Suited fields: <b>${fields.join(", ")}</b>. `;
    const v = planetVerdict(c, "Venus"), seventh = SIGNS[(c.ascSignIdx + 6) % 12];
    const loveExtra = `Your 7th house is ${seventh}, ruled by ${lordOfHouse(c, 7)}; Venus (love) is ${wordFor(v.label)} in ${SIGNS[P.Venus.signIdx]}. `;
    const wealthExtra = `Wealth houses: 2nd ruled by ${lordOfHouse(c, 2)}, 11th by ${lordOfHouse(c, 11)}${P.Jupiter.house === 2 || P.Jupiter.house === 11 ? "; Jupiter sits in a wealth house, a classic plus" : ""}. `;
    const healthExtra = `Ascendant lord ${lagLord} is ${wordFor(planetVerdict(c, lagLord).label)}; the 6th house (illness, recovery) is ruled by ${lordOfHouse(c, 6)}. `;
    const areas = `<div class="pgrid">${area("career", "💼 Career", [10, 2, 11], careerExtra)}${area("wealth", "💰 Wealth", [2, 11], wealthExtra)}${area("love", "💞 Marriage & love", [7, 5], loveExtra)}${area("health", "🩺 Health", [1, 6, 8], healthExtra)}</div>`;

    // next 12 months
    const y0 = new Date().getUTCFullYear(), m0 = new Date().getUTCMonth(), months = [];
    for (let k = 0; k < 12; k++) { const yy = y0 + Math.floor((m0 + k) / 12), mm = (m0 + k) % 12; months.push({ yy, mm, ...monthData(c, yy, mm) }); }
    const best = months.slice().sort((a, b) => b.score - a.score).slice(0, 3).sort((a, b) => a.start - b.start), worst = months.slice().sort((a, b) => a.score - b.score).slice(0, 2).sort((a, b) => a.start - b.start);
    const yearCard = card("📅 Next 12 months",
      `<div class="mstrip">${months.map((x) => `<div class="mcell ${x.label}"><b>${MONTHS[x.mm].slice(0, 3)}</b><small>${x.yy}</small><span>${x.d.antar.lord}/${x.d.praty.lord}</span></div>`).join("")}</div>
       <p><b>Best months:</b> ${best.map((x) => MONTHS[x.mm] + " " + x.yy).join(", ")}. <b>Go carefully in:</b> ${worst.map((x) => MONTHS[x.mm] + " " + x.yy).join(", ")}.</p>
       <p class="small">Green = supportive, amber = mixed, red = testing. Open <i>Dasha &amp; Transits</i> for day-by-day detail, or ask in the chat.</p>`);

    const luckyCard = lucky ? card("🍀 Lucky for you", `<p>From your Ascendant lord <b>${lagLord}</b>: colour <b>${lucky.colour}</b>, number <b>${lucky.number}</b>, day <b>${lucky.day}</b>. Traditional gemstone: <b>${lucky.gem}</b>. Please consult an experienced astrologer before wearing any gemstone.</p>`) : "";

    box.innerHTML = nowCard + nature + yogaCard + areas + yearCard + luckyCard +
      `<p class="hint" style="margin-top:14px">Predictions are generated from classical rules (house lords, dignity, yogas, Vimshottari dasha and Saturn/Jupiter transits). They are for guidance and cultural interest, not medical, financial or legal advice.</p>`;
  }

  /* ---------------- Chat: understanding the question ---------------- */
  const MONRE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
  const monIdx = (s) => ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(s.slice(0, 3));
  function todayYMD() { const n = new Date(); return { y: n.getFullYear(), m: n.getMonth(), d: n.getDate() }; }
  function addDays(o, k) { const t = new Date(Date.UTC(o.y, o.m, o.d + k)); return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate() }; }
  function mkDay(y, m, d, hadYear) {
    const t = new Date(Date.UTC(y, m, d)); let o = { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate() };
    const T = todayYMD();
    if (!hadYear && Date.UTC(o.y, o.m, o.d) < Date.UTC(T.y, T.m, T.d) - 30 * DAY) o = { ...o, y: o.y + 1 };
    return { kind: "day", ...o };
  }
  function parseWhen(q) {
    const t = " " + q.toLowerCase().replace(/[,?!]/g, " ").replace(/\s+/g, " ") + " ", T = todayYMD();
    let m;
    if ((m = t.match(/(\d{4})-(\d{1,2})-(\d{1,2})/))) return mkDay(+m[1], +m[2] - 1, +m[3], true);
    if ((m = t.match(/\b(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?\b/))) { const y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : T.y; return mkDay(y, +m[2] - 1, +m[1], !!m[3]); }
    if ((m = t.match(new RegExp("\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?" + MONRE + "\\b(?:\\s+(\\d{4}))?")))) return mkDay(m[3] ? +m[3] : T.y, monIdx(m[2]), +m[1], !!m[3]);
    if ((m = t.match(new RegExp("\\b" + MONRE + "\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:\\s+(\\d{4}))?")))) return mkDay(m[3] ? +m[3] : T.y, monIdx(m[1]), +m[2], !!m[3]);
    if (/day after tomorrow/.test(t)) return { kind: "day", ...addDays(T, 2) };
    if (/\btomorrow|\btmrw|\bkal\b/.test(t)) return { kind: "day", ...addDays(T, 1) };
    if (/\byesterday/.test(t)) return { kind: "day", ...addDays(T, -1) };
    if ((m = t.match(/\b(?:in|after) (\d{1,3}) days?\b|\b(\d{1,3}) days? (?:from now|later)\b/))) return { kind: "day", ...addDays(T, +(m[1] || m[2])) };
    if ((m = t.match(/\b(next |this |coming )?(sun|mon|tues|wednes|thurs|fri|satur)day\b/))) {
      const wd = ["sun", "mon", "tues", "wednes", "thurs", "fri", "satur"].indexOf(m[2]), cur = new Date(Date.UTC(T.y, T.m, T.d)).getUTCDay();
      let off = (wd - cur + 7) % 7; if (m[1] === "next " && off === 0) off = 7;
      return { kind: "day", ...addDays(T, off) };
    }
    if (/\bweekend\b/.test(t)) { const cur = new Date(Date.UTC(T.y, T.m, T.d)).getUTCDay(); const off = cur === 0 ? -1 : 6 - cur; return { kind: "range", start: addDays(T, off), n: 2, label: "this weekend" }; }
    if (/\bnext week|\bcoming week/.test(t)) { const cur = new Date(Date.UTC(T.y, T.m, T.d)).getUTCDay(); return { kind: "range", start: addDays(T, ((8 - cur) % 7) || 7), n: 7, label: "next week" }; }
    if (/\bthis week|\bweek\b|\b7 days|\bseven days/.test(t)) return { kind: "range", start: T, n: 7, label: "the next 7 days" };
    if (/\bnext month/.test(t)) { const mm = (T.m + 1) % 12; return { kind: "month", y: T.y + (T.m === 11 ? 1 : 0), m: mm }; }
    if (/\bthis month|\bmonth\b/.test(t)) return { kind: "month", y: T.y, m: T.m };
    if ((m = t.match(new RegExp("\\b(?:in|during|for|of|this|next|by)\\s+" + MONRE + "\\b(?:\\s+(\\d{4}))?"))) || (m = t.match(new RegExp("\\b" + MONRE + "\\s+(\\d{4})\\b")))) {
      const mi = monIdx(m[1]); let y = m[2] ? +m[2] : T.y; if (!m[2] && mi < T.m) y++;
      return { kind: "month", y, m: mi };
    }
    if (/\bnext year/.test(t)) return { kind: "year", y: T.y + 1 };
    if (/\bthis year/.test(t)) return { kind: "year", y: T.y };
    if ((m = t.match(/\b(19\d\d|20\d\d|21\d\d)\b/))) return { kind: "year", y: +m[1] };
    if (/\btoday|\btonight|\bnow\b|\baaj\b/.test(t)) return { kind: "day", ...T };
    return null;
  }
  const KW = [
    ["property", /\bproperty|\bhouse\b.*\b(buy|purchase|sell)|\b(buy|purchase|sell)\b.*\b(house|flat|home|land|plot|car)|\bflat\b|apartment|\bland\b|\bplot\b|\bcar\b|vehicle|real estate/],
    ["health", /health|\bill\b|illness|sick|disease|fitness|\bbody\b|energy|doctor|hospital|surgery|operation|medical|stress|sleep|\bpain\b|recover|tabiyat|sehat/],
    ["wealth", /money|wealth|financ|income|salary|invest|stock|shares|crypto|profit|\bloss\b|\brich\b|lottery|\bloan|\bdebt|savings|business|paisa|\bdhan\b|earning/],
    ["career", /career|\bjob|\bwork\b|promotion|\bboss|office|interview|appraisal|naukri|employ|resign|\bhire|profession/],
    ["love", /love|marri|relationship|partner|spouse|\bwife|husband|girlfriend|boyfriend|wedding|shaadi|shadi|romance|propos|divorce|engag|\bcrush/],
    ["education", /study|studies|\bexam|education|college|school|universit|\bresult|admission|learn|\bcourse/],
    ["travel", /travel|\btrip|journey|abroad|flight|\bvisa|foreign|relocat|holiday|vacation|yatra/],
    ["children", /\bchild|children|\bkids?\b|\bson\b|daughter|\bbaby|pregnan/],
    ["family", /family|mother|father|parents|\bhome\b|sibling|brother|sister|\bmom\b|\bdad\b/],
  ];
  function topicOf(q) { const t = q.toLowerCase(); const hit = KW.find(([, re]) => re.test(t)); return hit ? hit[0] : null; }

  /* ---------------- Chat: building answers ---------------- */
  const H = (title, label, s) => `<div class="ans-head ${label}"><b>${title}</b><span>${scoreWord(s)} · ${s}/100</span></div>`;
  const UL = (arr) => `<ul>${arr.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  const NOTE = { health: `<p class="ans-note">Astrological guidance only: please see a doctor for any health worry.</p>`, wealth: `<p class="ans-note">Astrological guidance only, not financial advice.</p>`, property: `<p class="ans-note">Astrological guidance only, not financial or legal advice.</p>` };
  const TNAME = (t) => (t === "general" ? "Your day" : capFirst(TOPICS[t].name));

  function answerDay(c, t, w) {
    const di = dayInfo(c, w.y, w.m, w.d), td = topicDay(c, t, di);
    const title = `${TNAME(t)} on ${fmtDay(di.ms)}`;
    return H(title, scoreLabel(td.score), td.score) + UL(dayReasons(c, t, di, td)) + `<p><b>Tip:</b> ${tipFor(t, td.score)}</p>` + (NOTE[t] || "");
  }
  function answerRange(c, t, startYMD, n, label) {
    const days = [];
    for (let k = 0; k < n; k++) { const o = addDays(startYMD, k), di = dayInfo(c, o.y, o.m, o.d); days.push({ di, s: topicDay(c, t, di).score }); }
    const avg = Math.round(days.reduce((a, b) => a + b.s, 0) / n);
    const best = days.slice().sort((a, b) => b.s - a.s)[0], worst = days.slice().sort((a, b) => a.s - b.s)[0];
    const rows = days.map((x) => `<div class="mini ${scoreLabel(x.s)}"><span>${fmtDay(x.di.ms).replace(/ \d{4}$/, "")}</span><span>${scoreWord(x.s)} (${x.s})</span><span class="small">Moon ${x.di.fromMoon}${x.di.fromMoon === 8 ? " ⚠" : ""} · ${TARA[x.di.tara]}</span></div>`).join("");
    const d0 = days[0].di.ds;
    return H(`${TNAME(t)}: ${label}`, scoreLabel(avg), avg) + `<div class="minis">${rows}</div>` +
      UL([`Best day: <b>${fmtDay(best.di.ms)}</b>. Most careful day: <b>${fmtDay(worst.di.ms)}</b>${worst.di.fromMoon === 8 ? " (Chandrashtama)" : ""}.`, `Running period: <b>${d0.maha.lord}/${d0.antar.lord}</b>, ${wordFor(labelFor(compositeScore(c, d0)))} overall for you.`]) +
      `<p><b>Tip:</b> ${tipFor(t, avg)}</p>` + (NOTE[t] || "");
  }
  function answerMonth(c, t, y, m) {
    const n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), days = [];
    for (let d = 1; d <= n; d++) { const di = dayInfo(c, y, m, d); days.push({ di, s: topicDay(c, t, di).score }); }
    const avg = Math.round(days.reduce((a, b) => a + b.s, 0) / n);
    const best = days.slice().sort((a, b) => b.s - a.s).slice(0, 4).sort((a, b) => a.di.ms - b.di.ms);
    const worst = days.slice().sort((a, b) => a.s - b.s).slice(0, 3).sort((a, b) => a.di.ms - b.di.ms);
    const ds = dashaAt(c, Date.UTC(y, m, 1, 12)), de = dashaAt(c, Date.UTC(y, m, n, 12));
    const tr = days[14].di.tr;
    const lines = [
      `Dasha: <b>${ds.maha.lord}/${ds.antar.lord}</b>${ds.antar.lord !== de.antar.lord ? `, changing to <b>${de.maha.lord}/${de.antar.lord}</b> during the month` : ""}.`,
      `Best days: <b>${best.map((x) => new Date(x.di.ms).getUTCDate()).join(", ")}</b>. Go carefully on <b>${worst.map((x) => new Date(x.di.ms).getUTCDate()).join(", ")}</b> ${MONTHS[m]}.`,
      `Jupiter is ${ord(tr.jupFromMoon)} and Saturn ${ord(tr.satFromMoon)} from your Moon${[12, 1, 2].includes(tr.satFromMoon) ? " (Sade Sati)" : ""}.`,
    ];
    const td = topicDay(c, t, days[14].di);
    if (t !== "general" && td.why.length) lines.push(`${td.why[0].lvl} lord ${td.why[0].link}, so this month brings ${TOPICS[t].name} into focus.`);
    return H(`${TNAME(t)} in ${MONTHS[m]} ${y}`, scoreLabel(avg), avg) + UL(lines) + `<p><b>Tip:</b> ${tipFor(t, avg)}</p>` + (NOTE[t] || "");
  }
  function answerYear(c, t, y) {
    const months = [];
    for (let m = 0; m < 12; m++) {
      const sc = [5, 15, 25].map((d) => topicDay(c, t, dayInfo(c, y, m, d)).score);
      months.push({ m, s: Math.round((sc[0] + sc[1] + sc[2]) / 3), d: dashaAt(c, Date.UTC(y, m, 15, 12)) });
    }
    const avg = Math.round(months.reduce((a, b) => a + b.s, 0) / 12);
    const best = months.slice().sort((a, b) => b.s - a.s).slice(0, 3).sort((a, b) => a.m - b.m), worst = months.slice().sort((a, b) => a.s - b.s).slice(0, 2).sort((a, b) => a.m - b.m);
    const tr = transitAt(c, new Date(Date.UTC(y, 6, 1)));
    const antars = []; months.forEach((x) => { const k = x.d.maha.lord + "/" + x.d.antar.lord; if (!antars.includes(k)) antars.push(k); });
    return H(`${TNAME(t)} in ${y}`, scoreLabel(avg), avg) +
      `<div class="mstrip">${months.map((x) => `<div class="mcell ${scoreLabel(x.s)}"><b>${MONTHS[x.m].slice(0, 3)}</b><span>${x.s}</span></div>`).join("")}</div>` +
      UL([`Periods running: <b>${antars.join(" → ")}</b>.`, `Strongest months: <b>${best.map((x) => MONTHS[x.m]).join(", ")}</b>. Most demanding: <b>${worst.map((x) => MONTHS[x.m]).join(", ")}</b>.`,
        `Jupiter in ${SIGNS[tr.jupSign]} (${ord(tr.jupFromMoon)} from your Moon) lifts ${HOUSE_MEANING[tr.jupFromMoon]}. Saturn in ${SIGNS[tr.satSign]} is ${ord(tr.satFromMoon)} from your Moon${[12, 1, 2].includes(tr.satFromMoon) ? ": Sade Sati, so patience pays" : [4, 8].includes(tr.satFromMoon) ? ": a Dhaiya angle, so expect extra responsibility" : ""}.`]) +
      `<p><b>Tip:</b> ${tipFor(t, avg)}</p>` + (NOTE[t] || "");
  }
  function answerWhen(c, t) {
    const T = TOPICS[t], all = bestWindows(c, t, 6);
    const top = all.filter((x) => x.s >= 55).sort((a, b) => b.s - a.s).slice(0, 3).sort((a, b) => a.from - b.from);
    const intro = { love: "Marriage and relationship timing", career: "Career growth and job-change timing", wealth: "Timing for gains and wealth", health: "Periods of better health and recovery", education: "Good periods for studies and exams", travel: "Travel and relocation timing", children: "Timing related to children", property: "Timing for property and vehicles", family: "Good periods for family matters", general: "The most supportive periods ahead" }[t];
    if (!top.length) return `<div class="ans-head neutral"><b>${intro}</b><span>next 6 years</span></div><p>No single period stands out strongly for ${T.name} in the next six years: results come through steady effort, and day-to-day transits matter more. Ask about a specific month or year to see the details.</p>`;
    return `<div class="ans-head positive"><b>${intro}</b><span>next 6 years</span></div>` +
      UL(top.map((x) => `<b>${fmtMon(x.from)} – ${fmtMon(x.to)}</b>: ${x.maha} Mahadasha / ${x.antar} Antardasha (strength ${x.s}/100). ${x.why.length ? capFirst(x.why.slice(0, 2).join("; ")) + "." : ""}`)) +
      `<p class="small">These windows come from which dasha lords connect to your ${T.houses.map(ord).join(" & ")} house${T.houses.length > 1 ? "s" : ""}, how strong those planets are in your chart, and Jupiter's transits. They show <i>supportive timing</i>, not certainty.</p>` + (NOTE[t] || "");
  }
  function answerDasha(c, w) {
    const ms = w && w.kind === "day" ? Date.UTC(w.y, w.m, w.d, 12) : Date.now();
    const d = dashaAt(c, ms);
    return `<div class="ans-head neutral"><b>Your dasha on ${fmtDay(ms)}</b><span>Vimshottari</span></div>` +
      UL([`<b>Mahadasha:</b> ${d.maha.lord} (${fmtShort(d.maha.start)} – ${fmtShort(d.maha.end)})`, `<b>Antardasha:</b> ${d.antar.lord} (${fmtShort(d.antar.start)} – ${fmtShort(d.antar.end)})`, `<b>Pratyantardasha:</b> ${d.praty.lord} (${fmtShort(d.praty.start)} – ${fmtShort(d.praty.end)})`]) +
      `<p>${dashaImpactText(d.maha.lord, d.antar.lord, d.praty.lord, c)}</p>`;
  }
  function answerSadeSati(c) {
    const s = sadeSatiNow(c);
    if (s.cur) return `<div class="ans-head negative"><b>Sade Sati is running</b><span>${s.phase}</span></div><p>Saturn is ${ord(s.tr.satFromMoon)} from your Moon. This window runs roughly <b>${fmtMon(s.cur.start)} – ${fmtMon(s.cur.end)}</b>. It brings responsibility, slower results and life lessons, and often lasting achievements built through discipline. Simple remedies people follow: routine, honesty, helping the elderly or needy, and Saturday prayers to Shani or Hanuman ji.</p>`;
    return `<div class="ans-head positive"><b>No Sade Sati right now</b><span>Saturn ${ord(s.tr.satFromMoon)} from Moon</span></div><p>${s.dhaiya ? "Saturn is in a <b>Dhaiya</b> angle (4th or 8th from your Moon), so there's some extra responsibility. " : ""}${s.next ? `Your next Sade Sati is due around <b>${fmtMon(s.next.start)} – ${fmtMon(s.next.end)}</b>.` : "No Sade Sati in the next 30 years."}</p>`;
  }
  function answerLucky(c) {
    const L = SIGN_LORDS[c.ascSignIdx], k = LUCKY[L], nl = NAK_LORD_CYCLE[c.moonNakIdx % 9];
    return `<div class="ans-head positive"><b>Lucky for you</b><span>Ascendant lord ${L}</span></div>` +
      UL([`Colour: <b>${k.colour}</b>`, `Number: <b>${k.number}</b>`, `Day: <b>${k.day}</b>`, `Traditional gemstone: <b>${k.gem}</b> (please consult an astrologer before wearing one)`, `Your birth-star lord is ${nl}${LUCKY[nl] ? `, so ${LUCKY[nl].day}s and ${LUCKY[nl].colour} also suit you` : ""}.`]);
  }
  function answerYogas(c) { const ys = yogas(c); return `<div class="ans-head neutral"><b>Yogas & doshas in your chart</b><span>${ys.length} found</span></div>` + (ys.length ? UL(ys.map(([, n, t]) => `<b>${n}</b>: ${t}`)) : "<p>No major classical yogas or doshas stand out.</p>"); }
  function answerNature(c) { const P = c.planets; return `<div class="ans-head neutral"><b>Your nature, by the chart</b><span>${SIGNS[c.ascSignIdx]} Ascendant</span></div>` + UL([`<b>Ascendant ${SIGNS[c.ascSignIdx]}:</b> ${LAGNA_TRAITS[c.ascSignIdx]}`, `<b>Moon in ${SIGNS[P.Moon.signIdx]}:</b> ${MOON_TRAITS[P.Moon.signIdx]}`, `<b>Birth star ${c.moonNakshatra}:</b> ${NAK_TRAITS[c.moonNakIdx]}.`]); }
  function answerCareerFields(c) {
    const P = c.planets, tl = lordOfHouse(c, 10), in10 = PLANETS_ORDER.filter((p) => P[p].house === 10);
    const strongest = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"].sort((a, b) => planetVerdict(c, b).score - planetVerdict(c, a).score)[0];
    const lines = [`10th-house lord <b>${tl}</b> (in house ${P[tl].house}): ${CAREER_FIELDS[tl].join(", ")}.`];
    in10.forEach((p) => lines.push(`<b>${p}</b> in your 10th: ${CAREER_FIELDS[p].join(", ")}.`));
    if (strongest !== tl && !in10.includes(strongest)) lines.push(`Your strongest planet, <b>${strongest}</b>, adds: ${CAREER_FIELDS[strongest].join(", ")}.`);
    return `<div class="ans-head positive"><b>Careers that suit your chart</b><span>10th house ${SIGNS[(c.ascSignIdx + 9) % 12]}</span></div>` + UL(lines) + `<p class="small">Combine this with your real interests and skills; the chart shows inclinations, not limits.</p>`;
  }
  function helpText(m) {
    return `<p>Namaste${m ? ", " + esc(m.name.split(" ")[0]) : ""}! 🙏 Ask me about your kundali, for example:</p>` +
      UL(["<i>How's my day today?</i> or <i>How is tomorrow?</i>", "<i>How is my health this week?</i>", "<i>Money on 25 December</i> or <i>wealth next month</i>", "<i>Career in 2027</i>, <i>When will I get a promotion?</i>", "<i>When will I get married?</i>", "<i>Is Friday good for travel?</i>", "<i>My current dasha</i>, <i>Am I in Sade Sati?</i>, <i>lucky colour</i>, <i>yogas in my chart</i>"]) +
      `<p class="small">Every answer is worked out from this person's chart: dasha periods, the Moon's daily transit and tara, and Jupiter and Saturn's transits.</p>`;
  }
  function answer(m, q) {
    const c = m.chart, t = q.toLowerCase().trim();
    if (!t || /^(hi|hello|hey|namaste|help|\?)\b/.test(t) && t.length < 25) return helpText(m);
    const w = parseWhen(q);
    if (/sade ?sati|sadesati|shani|dhaiya|panoti/.test(t)) return answerSadeSati(c);
    if (/dasha|dasa|antar|maha ?dasha|period running|which period/.test(t)) return answerDasha(c, w);
    if (/lucky|gem ?stone|\bgem\b|ratna|colou?r|lucky number/.test(t)) return answerLucky(c);
    if (/yoga|dosha|manglik|mangal dosh|kaal ?sarp|kalsarp/.test(t)) return answerYogas(c);
    if (/personality|nature|who am i|about me|my strengths|my character|swabhav/.test(t)) return answerNature(c);
    if (/(which|what|best|suit|right|good).*(career|job|field|profession|line of work)|(career|job|profession).*(suit|right for me|good for me)/.test(t) && !w) return answerCareerFields(c);
    const topic = topicOf(q) || "general";
    if (/\bwhen\b|which year|what age|kab\b/.test(t) && !(w && w.kind === "day")) return answerWhen(c, topic);
    const when = w || { kind: "day", ...todayYMD() };
    let html;
    if (when.kind === "day") html = answerDay(c, topic, when);
    else if (when.kind === "range") html = answerRange(c, topic, when.start, when.n, when.label);
    else if (when.kind === "month") html = answerMonth(c, topic, when.y, when.m);
    else html = answerYear(c, topic, when.y);
    if (!w && topic !== "general") html += `<p class="small">I answered for today. Add a date for another day, e.g. <i>"${topic === "love" ? "love" : TOPICS[topic].name.split(" ")[0]} on 1 January"</i>, <i>"next month"</i> or <i>"in 2027"</i>.</p>`;
    if (!topicOf(q) && !/day|today|tomorrow|week|month|year|\d/.test(t)) html = `<p class="small">I wasn't sure which part of life you meant, so here's the overall picture. You can ask about health, money, career, love, studies, travel, family or property.</p>` + html;
    return html;
  }

  /* ---------------- Chat UI ---------------- */
  const CHIPS = ["How's my day today?", "Health this week", "Money next month", "Career in " + (new Date().getFullYear() + 1), "When will I get married?", "Is tomorrow good for travel?", "Which career suits me?", "My current dasha", "Am I in Sade Sati?", "Lucky colour and number"];
  const chatKey = (m) => "kk_chat_" + m.id;
  function loadChat(m) { try { return JSON.parse(localStorage.getItem(chatKey(m))) || []; } catch (e) { return []; } }
  function saveChat(m, log) { try { localStorage.setItem(chatKey(m), JSON.stringify(log.slice(-40))); } catch (e) {} }
  let chatFor = null;
  function renderChat(m) {
    const logEl = document.getElementById("chatlog");
    if (!logEl || !m) return;
    chatFor = m.id;
    const log = loadChat(m);
    document.getElementById("askwho").textContent = m.name;
    logEl.innerHTML = `<div class="bubble bot">${helpText(m)}</div>` + log.map((x) => `<div class="bubble me">${esc(x.q)}</div><div class="bubble bot">${x.a}</div>`).join("");
    logEl.scrollTop = logEl.scrollHeight;
    document.getElementById("askchips").innerHTML = CHIPS.map((c) => `<button type="button" class="askchip">${esc(c)}</button>`).join("");
  }
  function ask(q) {
    const m = (typeof currentMember === "function") && currentMember();
    q = String(q || "").trim();
    if (!m || !q) return;
    let a;
    try { a = answer(m, q); } catch (e) { console.error(e); a = "<p>Sorry, I couldn't work that one out. Try asking with a topic and a date, e.g. <i>health on 5 March</i>.</p>"; }
    const log = loadChat(m); log.push({ q, a, t: Date.now() }); saveChat(m, log);
    const logEl = document.getElementById("chatlog");
    logEl.insertAdjacentHTML("beforeend", `<div class="bubble me">${esc(q)}</div><div class="bubble bot">${a}</div>`);
    const bots = logEl.querySelectorAll(".bubble.me"); const last = bots[bots.length - 1];
    logEl.scrollTop = last ? last.offsetTop - logEl.offsetTop - 8 : logEl.scrollHeight;
  }
  function wire() {
    const form = document.getElementById("askform");
    if (!form || form.dataset.wired) return;
    form.dataset.wired = "1";
    form.addEventListener("submit", (e) => { e.preventDefault(); const i = document.getElementById("askinput"); ask(i.value); i.value = ""; });
    document.getElementById("askchips").addEventListener("click", (e) => { const b = e.target.closest(".askchip"); if (b) ask(b.textContent); });
    document.getElementById("askclear").addEventListener("click", () => { const m = currentMember(); if (!m) return; saveChat(m, []); renderChat(m); });
  }

  window.KKX = {
    render(m) { try { wire(); renderPredictions(m); renderChat(m); } catch (e) { console.error("KKX", e); } },
    answer, parseWhen, topicOf, ask, yogas, bestWindows, sadeSatiNow, nakOf,
  };
})();
