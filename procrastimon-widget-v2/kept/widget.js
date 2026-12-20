// Procrastimon : le petit monstre de l'appli grandit quand tu fais tes tâches, et perd des PV quand tu les laisses expirer.
const M = Modifier, P = ColorProvider, middle = Alignment.CenterVertically;
// Couleurs de l'appli : ciel #DBE6F2, encre #2C4B73, cartes blanches, menthe et violet.
const K = { ground: P("#DBE6F2", "#172338"), ink: P("#2C4B73", "#E6EEF8"), soft: P("#46618A", "#AFC0D8"), box: P("#FFFFFF", "#22324D"), line: P("#B4C6DE", "#3A4E70"), accent: P("#3A6FC4", "#8FB8FF"), onAccent: P("#FFFFFF", "#172338"), track: P("#FFFFFF", "#2C3E5E"), hp: P("#16A877", "#3FE3A8"), xp: P("#A34FD6", "#DE8DFB") };
// Règles du jeu, comme dans l'app : [nom, exp gagnée, PV gagnés, PV perdus si la tâche expire]
const DIFF = [["Facile", 5, 3, 1], ["Moyen", 10, 6, 2], ["Difficile", 20, 12, 4], ["Extrême", 35, 20, 7]];
const WORDS = ["En forme", "Ça va", "Épuisé", "Content", "Évolue !", "Grrr !", "Fâché", "Bonjour", "Coucou", "K.O.", "Retraité"];

const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

// SYSTEM : Roboto Condensed, comme l'appli.
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, fontFamily: FontFamily.Condensed, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-zà-ÿ .,:]/.test(c) ? 0.47 : c > '\u2E7F' ? 1 : 0.55), 0) * s <= room * 0.92) ?? 20;
const pill = (text, onClick, fill, ink, m = M, high = 40) => Button(m.height(high), { onClick, shape: CircleShape, colors: ButtonDefaults.buttonColors({ containerColor: fill, contentColor: ink }), contentPadding: PaddingValues({ horizontal: 14 }) }, say(text, 15, FontWeight.Bold));
const disc = (icon, says, onClick, fill, ink, m = M, size = 40, enabled = true) => FilledIconButton(m.size(size), { onClick, enabled, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));
const tick = (done, ring, fill, mark) => Box(done ? M.size(22).background(fill, CircleShape) : M.size(22).border(2, ring, CircleShape), { contentAlignment: Alignment.Center }, done ? Icon("check", M.size(14), { tint: mark, bold: true }) : null);
const paint = (d, parts) => parts.flat(20).forEach(part => part && part(d));
const oval = (x, y, w, h, color, more) => d => d.drawOval({ color, topLeft: Offset(x, y), size: Size(w, h), ...more });
const rect = (x, y, w, h, color, r = 0, more) => d => d.drawRoundRect({ color, topLeft: Offset(x, y), size: Size(w, h), cornerRadius: CornerRadius(Math.min(r, w / 2, h / 2)), ...more });
const stroke = (steps, color, width) => d => d.drawPath({ path: Path(steps), color, style: Stroke({ width, cap: StrokeCap.Round }) });
const fillP = (steps, color) => d => d.drawPath({ path: Path(steps), color });
const ring = width => ({ style: Stroke({ width }) });

// LE PROCRASTIMON, dessiné comme les sprites de l'appli : un bébé crème cerné de noir avec son antenne,
// puis 3 lignées (flamme, goutte, pousse) en 2 évolutions. En 100 x 100, posé sur son ombre.
const OUT = "#262626", CREAM = "#FFFDE4", BLUSH = "#F7B5D0", GREY = "#C3C7CE", SHADE = Color("#141937").copy({ alpha: 0.18 });
const LINES = [
  { ball: "#F4EA45", body: "#F9BAB5", rim: "#E98680", body3: "#FFCB8C", rim3: "#EE9068", shape: "flame" },
  { ball: "#8EE2F2", body: "#C8E4FB", rim: "#86BEEC", body3: "#ABD3F8", rim3: "#62A6E4", shape: "drop" },
  { ball: "#8FE39B", body: "#C2F3CC", rim: "#74D292", body3: "#B0EEBF", rim3: "#5CC07D", shape: "sprout" },
];
const SHAPES = {
  flame: ["M50 6 C56 20 70 24 72 42 C78 38 80 30 78 24 C88 36 90 56 84 70 C78 86 66 94 50 94 C34 94 20 86 16 70 C12 56 16 42 26 34 C26 44 30 48 34 50 C32 32 40 18 50 6 Z"],
  drop: ["M50 6 C58 26 82 44 82 66 C82 84 68 94 50 94 C32 94 18 84 18 66 C18 44 42 26 50 6 Z"],
  sprout: ["M50 26 C44 12 28 12 24 20 C32 28 44 28 50 26 Z", "M50 26 C56 12 72 12 76 20 C68 28 56 28 50 26 Z", "M50 36 C70 36 84 52 84 68 C84 86 68 94 50 94 C32 94 16 86 16 68 C16 52 30 36 50 36 Z"],
};
const T = (k, dx, dy) => ({ p: s => s.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => (+a * k + dx).toFixed(1) + " " + (+b * k + dy).toFixed(1)), o: (x, y, w, h, c, more) => oval(x * k + dx, y * k + dy, w * k, h * k, c, more) });
const babyFace = face => [
  face === "ko" ? null : [oval(20, 70, 11, 5, BLUSH), oval(69, 70, 11, 5, BLUSH)],
  face === "happy" ? [stroke("M34 66 Q38.5 58 43 66", OUT, 3), stroke("M57 66 Q61.5 58 66 66", OUT, 3), fillP("M43 73 Q50 85 57 73 Z", "#F27B9C"), stroke("M43 73 Q50 85 57 73 Z", OUT, 2.5)]
  : face === "angry" ? [stroke("M33 58 L44 63", OUT, 3), stroke("M67 58 L56 63", OUT, 3), oval(37, 63, 6, 6, OUT), oval(57, 63, 6, 6, OUT), fillP("M45 75 Q50 82 55 75 Z", "#F27B9C"), stroke("M40 74 Q45 78 50 74 Q55 78 60 74", OUT, 2.5)]
  : face === "tired" ? [stroke("M34 65 L43 65", OUT, 3), stroke("M57 65 L66 65", OUT, 3), stroke("M44 76 Q50 73 56 76", OUT, 2.5)]
  : face === "ko" ? [stroke("M34 60 L42 68 M42 60 L34 68", OUT, 3), stroke("M58 60 L66 68 M66 60 L58 68", OUT, 3)]
  : [oval(36, 59, 6, 10, OUT), oval(58, 59, 6, 10, OUT), stroke("M38 74 Q44 80 50 73 Q56 80 62 74", OUT, 2.5)],
];
const bigFace = (face, t, stage) => [
  [31.5, 51.5].map(x => face === "happy" ? stroke(t.p(`M${x + 2} 64 Q${x + 8.5} 55 ${x + 15} 64`), OUT, 3)
    : [t.o(x, 53.5, 17, 17, "#FFFFFF"), t.o(x, 53.5, 17, 17, OUT, ring(2)), face === "tired" ? t.o(x + 5, 63, 7, 4, OUT) : t.o(x + 5.5, 59, 6, 6, OUT)]),
  face === "angry" ? [stroke(t.p("M31 50 L47 55"), OUT, 3), stroke(t.p("M69 50 L53 55"), OUT, 3)] : null,
  face === "happy" || stage >= 3 ? [fillP(t.p("M43 76 Q50 85 57 76 Z"), "#FFFFFF"), stroke(t.p("M43 76 Q50 85 57 76 Z"), OUT, 2)] : stroke(t.p("M47 77 Q50 74 53 77"), OUT, 2),
];
const mon = (line, stage, face, m, says, ghost) => Canvas(says ? m.semantics({ contentDescription: says }) : m, { viewport: [100, 100] }, d => {
  const L = LINES[(line ?? 0) % 3], g = ghost;
  if (stage === 1 || face === "ko") return paint(d, [g ? null : oval(22, 88, 56, 9, SHADE),
    stroke("M54 42 Q53 22 36 18", g || OUT, 3), oval(25, 9, 17, 17, g || (face === "ko" ? GREY : L.ball)), g ? null : [oval(25, 9, 17, 17, OUT, ring(3)), oval(29.5, 12.5, 5, 4, "#FFFFFF")],
    oval(14, 40, 72, 52, g || (face === "ko" ? GREY : CREAM)), g ? null : [oval(14, 40, 72, 52, OUT, ring(3.5)), babyFace(face)]]);
  const t = stage >= 3 ? T(0.8, 10, -2) : T(1, 0, 0), fill = g || (stage >= 3 ? L.body3 : L.body), rim = g || (stage >= 3 ? L.rim3 : L.rim);
  paint(d, [g ? null : oval(22, 88, 56, 9, SHADE),
    stage >= 3 ? [40, 52].map(x => [rect(x, 66, 8, 26, rim, 4), rect(x - (x < 50 ? 3 : 0), 88, 11, 6, rim, 3)]) : null,
    SHAPES[L.shape].map(sp => [fillP(t.p(sp), fill), g ? null : stroke(t.p(sp), rim, 2.5)]),
    !g && stage >= 3 && L.shape === "flame" ? fillP(t.p("M50 44 C58 54 66 58 66 72 C66 84 58 90 50 90 C42 90 34 84 34 72 C34 60 44 54 50 44 Z"), "#FFE08A") : null,
    g ? null : bigFace(face, t, stage)]);
});

// LE JEU
const total = s => (s.lv - 1) * 100 + s.exp;
const setTotal = (s, t) => { t = Math.max(0, t); s.lv = Math.min(4, 1 + Math.floor(t / 100)); s.exp = s.lv >= 4 ? 0 : t % 100; };
const note = (s, word, face, now) => { s.say = word; s.face = face; s.sayAt = now; };
// Les tâches des jours passés disparaissent ; celles qui n'ont pas été faites coûtent des PV.
const settle = (s, day, now) => {
  const old = s.tasks.filter(t => t.day < day);
  if (!old.length) return s;
  const live = s.hp > 0 && s.lv < 4, lost = live ? old.filter(t => !t.done).reduce((n, t) => n + DIFF[t.diff - 1][3], 0) : 0;
  s.tasks = s.tasks.filter(t => t.day >= day);
  if (lost) { s.hp = Math.max(0, s.hp - lost); note(s, "Fâché", "angry", now); }
  return s;
};
const isFull = s => s.tasks.length >= 40 || unescape(encodeURIComponent(JSON.stringify(s))).length > 50000;
const todayOf = ctx => dayOf(ctx.now, ctx.timeZone);
const start = ctx => settle(ctx.state, todayOf(ctx), ctx.now);

widget = {
  initialState: { hp: 100, exp: 0, lv: 1, tasks: [], next: 1, say: "", face: "", sayAt: 0, pk: 0, pkAt: 0, gen: 1, days: {}, line: 0 },
  refreshMinutes: 720,
  leftOut: { small: ["poke"], wide: [] },
  async load(ctx) { start(ctx); },
  timeline(ctx) { const out = midnights(ctx.now); if (ctx.state.sayAt + 61000 > ctx.now) out.unshift({ at: ctx.state.sayAt + 61000, state: {} }); return out; },
  actions: {
    add(ctx, a) {
      const s = start(ctx);
      if (isFull(s)) throw new Error("full");
      const text = String(a.text ?? "").trim(), bangs = (text.match(/!+$/) ?? [""])[0].length, words = text.replace(/\s*!+$/, "").trim() || text;
      s.tasks = [{ id: s.next++, t: words, diff: Math.min(4, 1 + bangs), day: todayOf(ctx), done: false }, ...s.tasks];
    },
    done(ctx, a) {
      const s = start(ctx), t = s.tasks.find(t => t.id === a.id), day = todayOf(ctx);
      if (!t || s.hp <= 0 || s.lv >= 4) return;
      if (!t.done) {
        const [, exp, hp] = DIFF[t.diff - 1], before = total(s), lv = s.lv, hp0 = s.hp;
        setTotal(s, before + exp); s.hp = Math.min(100, s.hp + hp);
        t.dx = total(s) - before; t.dh = s.hp - hp0; t.done = true;
        s.days[day] = (s.days[day] ?? 0) + 1;
        s.days = Object.fromEntries(Object.entries(s.days).filter(([k]) => +k > day - 30));
        note(s, s.lv > lv ? "Évolue !" : "Content", "happy", ctx.now);
      } else {
        setTotal(s, total(s) - (t.dx ?? 0)); s.hp = Math.max(1, s.hp - (t.dh ?? 0)); t.done = false;
        s.days[day] = Math.max(0, (s.days[day] ?? 1) - 1);
        s.say = "";
      }
    },
    poke(ctx) {
      const s = start(ctx);
      if (s.hp <= 0 || s.lv >= 4) return;
      s.pk = ctx.now - s.pkAt < 5000 ? s.pk + 1 : 1; s.pkAt = ctx.now;
      s.pk >= 5 ? note(s, "Grrr !", "angry", ctx.now) : note(s, "Coucou", "happy", ctx.now);
    },
    reborn(ctx) {
      const s = start(ctx);
      if (s.hp > 0 && s.lv < 4) return;
      s.hp = 100; s.exp = 0; s.lv = 1; s.gen += 1; s.pk = 0; s.line = ((s.line ?? 0) + 1) % 3;
      s.tasks = s.tasks.filter(t => !t.done);
      note(s, "Bonjour", "happy", ctx.now);
    },
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height - 10, f = ctx.size, E = edge(ctx), fs = ctx.fontScale;
    const s = settle(JSON.parse(JSON.stringify(ctx.state)), todayOf(ctx), ctx.now);
    const dead = s.hp <= 0, old = s.lv >= 4, over = dead || old, fresh = !over && s.say && ctx.now - s.sayAt < 60000;
    const word = dead ? "K.O." : old ? "Retraité" : fresh ? s.say : s.hp >= 60 ? "En forme" : s.hp >= 30 ? "Ça va" : "Épuisé";
    const face = dead ? "ko" : old ? "happy" : fresh ? s.face : s.hp < 30 ? "tired" : "regular";
    const stage = Math.min(3, s.lv), tasks = s.tasks, full = isFull(s), says = "Procrastimon niveau " + s.lv + ", " + word + ". Niv. " + s.lv + " · " + s.hp + " PV";
    const add = disc("add", full ? "Liste pleine" : "Ajouter une tâche", action("add"), K.accent, K.onAccent, over ? M.alpha(0) : M, 40, !full && !over);
    const pet = (m, tap = true) => mon(s.line, stage, face, tap && !over ? m.clickable(action("poke")) : m, says);
    const heroT = (room, most) => say(word, Math.min(...WORDS.map(w => heroSize(w, room, most))), FontWeight.Bold, K.ink);
    const lbl = (room, pv) => say(pv ? (room >= 115 * fs ? "Niv. " + s.lv + " · " : "") + s.hp + " PV" : room >= 160 * fs ? "Procrastimon · niv. " + s.lv : "Niv. " + s.lv, 15, FontWeight.Normal, K.soft);
    const bar = (name, value, frac, color, m = M) => Column(m, { verticalArrangement: Arrangement.spacedBy(4) }, say(name + " " + value, 13, FontWeight.Bold, K.soft, M, { fontFeatureSettings: "tnum" }),
      Box(M.fillMaxWidth().height(8).clip(CircleShape).background(K.track), frac > 0 ? Box(M.fillMaxHeight().fillMaxWidth(Math.min(1, frac)).background(color)) : null));
    const bars = (m, stack) => (stack ? Column : Row)(m, stack ? { verticalArrangement: Arrangement.spacedBy(8) } : { horizontalArrangement: Arrangement.spacedBy(12) },
      bar("PV", s.hp, s.hp / 100, K.hp, stack ? M.fillMaxWidth() : M.weight(1)), bar("XP", old ? "max" : s.exp, old ? 1 : s.exp / 100, K.xp, stack ? M.fillMaxWidth() : M.weight(1)));
    const meta = t => DIFF[t.diff - 1][0] + " · +" + DIFF[t.diff - 1][1] + " XP", card = W >= 250;
    const row = (t, i, k, two) => Row(M.fillMaxWidth().fillParentMaxHeight(1 / k).toggleable(t.done, action("done", { id: t.id }), { role: Role.Checkbox })
      .semantics({ contentDescription: "Tâche " + (i + 1) + " sur " + tasks.length + ", " + t.t + ", " + (t.done ? "faite" : "à faire") }), { verticalAlignment: middle },
      Box(M.width(34), { contentAlignment: Alignment.CenterStart }, tick(t.done, K.ink, K.accent, K.onAccent)),
      Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(6) }, say(t.t, 15, FontWeight.Bold, t.done ? K.soft : K.ink, M, { maxLines: two && card ? 1 : 2 }),
        two && card ? say(meta(t), 15, FontWeight.Normal, K.soft) : null));
    const list = (m, room) => { const two = room >= 50 * Math.min(fs, 1.2), k = fits(room, two ? 52 : 44, ctx);
      return Column(card ? m.fillMaxWidth().background(K.box, RoundedCornerShape(16)).padding({ horizontal: 12 }) : m.fillMaxWidth(), LazyColumn(M.weight(1), itemsIndexed(tasks, { key: (i, t) => t.id }, (i, t) => row(t, i, k, two)))); };
    const stages = (sz, up) => (up ? Column : Row)(up ? { verticalArrangement: Arrangement.spacedBy(8) } : { horizontalArrangement: Arrangement.spacedBy(8) }, [1, 2, 3].map(i => mon(s.line, i, i === stage ? face : "regular", M.size(sz), null, i === stage ? null : K.line)));
    const panel = (m, pad, ...kids) => Column(m.fillMaxWidth().background(K.box, RoundedCornerShape(16)).padding({ horizontal: 12, vertical: pad }), { verticalArrangement: Arrangement.spacedBy(8, Alignment.CenterVertically), horizontalAlignment: Alignment.CenterHorizontally }, ...kids);
    const end = (m, room) => room < 72 * fs ? Box(m.fillMaxWidth(), { contentAlignment: Alignment.BottomCenter }, pill("Rejouer", action("reborn"), K.accent, K.onAccent, M.fillMaxWidth(), 40))
      : panel(m, 12, say(dead ? "Plus de PV" : "Évolution finale", 15, FontWeight.Bold, K.ink, M, { maxLines: 2, textAlign: TextAlign.Center }), pill("Rejouer", action("reborn"), K.accent, K.onAccent, M.fillMaxWidth(), 40));
    const empty = (m, room) => {
      const up = W < 250, free = room - 24 - 16 - 44 * fs - (up ? 16 : 0);
      const sz = Math.floor(up ? Math.min(72, W - 2 * E - 24, free / 3) : Math.min(f === "large" ? 96 : 64, (W - 2 * E - 24 - 16) / 3, free));
      return panel(m, room < 60 ? 6 : 12, sz >= 24 ? stages(sz, up) : null, say("Rien à faire", 15, FontWeight.Bold, K.ink, M, { maxLines: 2, textAlign: TextAlign.Center }),
        room >= 96 * fs ? say("100 XP par niveau", 13, FontWeight.Normal, K.soft, M, { maxLines: 2, textAlign: TextAlign.Center }) : null);
    };
    const body = (m, room) => (over ? end(m, room) : tasks.length ? list(m, room) : empty(m, room));
    // Le sol de l'appli court le long du bas.
    const root = kid => Surface({ color: K.ground, contentColor: K.ink }, Column(M.fillMaxSize(), Box(M.weight(1).fillMaxWidth(), kid),
      Canvas(M.fillMaxWidth().height(10).clip(RectangleShape), d => paint(d, [rect(0, 0, 1200, 10, K.line)]))));

    if (f === "small") {
      const tight = H < 200 * fs, ps = tight ? 40 : 48, most = tight ? 20 : 28, heroH = Math.min(...WORDS.map(w => heroSize(w, W - 2 * E, most))) * 1.25 * fs, base = H - 12 - ps - 4 - heroH - 8 - E, info = base - 18 * fs >= 52 * Math.min(fs, 1.2);
      return root(Column(M.fillMaxSize().padding({ horizontal: E, top: 12, bottom: E }),
        Row(M.fillMaxWidth().height(ps), { verticalAlignment: middle }, pet(M.size(ps), false), Spacer(M.weight(1)), add),
        Spacer(M.height(4)), heroT(W - 2 * E, most),
        info ? say("Niv. " + s.lv + " · " + s.hp + " PV", 13, FontWeight.Bold, K.soft) : null,
        Spacer(M.height(8)),
        over ? end(M.weight(1), 0) : tasks.length ? list(M.weight(1), base - (info ? 18 * fs : 0)) : base >= 64 * fs ? panel(M.weight(1), 6, say("Rien à faire", 15, FontWeight.Bold, K.ink, M, { maxLines: 2, textAlign: TextAlign.Center })) : Spacer(M.weight(1))));
    }
    if (f === "wide" && H < 160) {
      const ps = Math.min(H - 2 * 12, 72);
      return root(Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(12) },
        pet(M.size(ps)), Column(M.weight(1), lbl(W - 2 * E - ps - 140), heroT(W - 2 * E - ps - 24 - 110, 28)),
        over ? pill("Rejouer", action("reborn"), K.accent, K.onAccent) : add));
    }
    // wide, tall, large : en-tête (le Procrastimon, son humeur, PV et XP), puis les tâches dans une carte blanche.
    const narrow = W < 250;
    const ps = narrow ? Math.min(H < 330 ? 44 : 64, W - 2 * E - 48) : f === "wide" ? 64 : Math.min(112, Math.round(H * 0.22), Math.round(W * 0.3));
    const textW = narrow ? W - 2 * E : W - 2 * E - ps - 12 - 48;
    const hs = Math.min(...WORDS.map(w => heroSize(w, textW, f === "wide" ? 28 : 34))), heroH = hs * 1.25;
    const compact = !narrow && H < 190;   // wide bas : PV dans le label, pas de barres
    const headH = narrow ? ps + 8 + (18 + heroH + 4 + 2 * 28 + 8) * fs : Math.max(ps, (18 + heroH) * fs) + (compact ? 0 : (8 + 28) * fs);
    const showStages = f === "large" && H >= 400 && tasks.length > 0 && !over;
    const room = H - E - headH - 12 - (showStages ? 52 : 0) - E;
    const head = narrow
      ? Column(M.fillMaxWidth(), Row(M.fillMaxWidth(), { verticalAlignment: middle }, pet(M.size(ps)), Spacer(M.weight(1)), add), Spacer(M.height(8)), lbl(textW), heroT(textW, 34), Spacer(M.height(4)), bars(M.fillMaxWidth(), true))
      : Row(M.fillMaxWidth(), { verticalAlignment: Alignment.Top }, pet(M.size(ps)), Spacer(M.width(12)),
        Column(M.weight(1), lbl(textW, compact), heroT(textW, f === "wide" ? 28 : 34)), Spacer(M.width(8)), add);
    return root(Column(M.fillMaxSize().padding({ horizontal: E, top: E, bottom: E }),
      head, narrow || compact ? null : Column(Spacer(M.height(8)), bars(M.fillMaxWidth(), false)), Spacer(M.height(12)),
      showStages ? Column(stages(44), Spacer(M.height(8))) : null,
      body(M.weight(1), room)));
  },
};
