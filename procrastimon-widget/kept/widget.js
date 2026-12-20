// Procrastimon : un petit monstre qui grandit quand tu fais tes tâches, et qui perd des PV quand tu les laisses expirer.
const M = Modifier, P = ColorProvider, middle = Alignment.CenterVertically;
const K = { ground: P("#FFBFDC", "#3E162B"), ink: P("#331123", "#FFECF4"), soft: P("#66364E", "#CFB4C0"), box: P("#FFA3CF", "#53223B"), line: P("#A7748C", "#876777"), accent: P("#800953", "#FFA9D2"), onAccent: P("#FFFFFF", "#3E162B"), track: P("#D49AB5", "#6A4759") };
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

// SYSTEM
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-zà-ÿ .,:]/.test(c) ? 0.52 : c > '\u2E7F' ? 1 : 0.6), 0) * s <= room * 0.92) ?? 20;
const pill = (text, onClick, fill, ink, m = M, high = 40) => Button(m.height(high), { onClick, shape: CircleShape, colors: ButtonDefaults.buttonColors({ containerColor: fill, contentColor: ink }), contentPadding: PaddingValues({ horizontal: 14 }) }, say(text, 15, FontWeight.SemiBold));
const disc = (icon, says, onClick, fill, ink, m = M, size = 40, enabled = true) => FilledIconButton(m.size(size), { onClick, enabled, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));
const tick = (done, ring, fill, mark, says) => Box((done ? M.size(22).background(fill, CircleShape) : M.size(22).border(2, ring, CircleShape)), { contentAlignment: Alignment.Center }, done ? Icon("check", M.size(14), { tint: mark, bold: true }) : null);
const paint = (d, parts) => parts.flat(20).forEach(part => part && part(d));
const oval = (x, y, w, h, color, more) => d => d.drawOval({ color, topLeft: Offset(x, y), size: Size(w, h), ...more });
const rect = (x, y, w, h, color, r = 0, more) => d => d.drawRoundRect({ color, topLeft: Offset(x, y), size: Size(w, h), cornerRadius: CornerRadius(Math.min(r, w / 2, h / 2)), ...more });
const stroke = (steps, color, width) => d => d.drawPath({ path: Path(steps), color, style: Stroke({ width, cap: StrokeCap.Round }) });

// LE MONSTRE : 4 stades (il grandit, gagne des oreilles, des ailes, une couronne), et une tête qui suit l'humeur.
const mon = (stage, face, m, says, body = K.accent, feat = K.onAccent, wing = K.track) => Canvas(says ? m.semantics({ contentDescription: says }) : m, { viewport: [100, 100] }, d => {
  const bw = [68, 72, 76, 78][stage - 1], bh = bw * 0.92, x = 50 - bw / 2, top = 97 - bh, ey = top + bh * 0.42, ex = bw * 0.2;
  paint(d, [
    stage >= 3 ? [oval(x - 10, top + bh * 0.28, 20, 30, wing), oval(x + bw - 10, top + bh * 0.28, 20, 30, wing)] : null,
    stage === 1 ? oval(45, top - 15, 10, 19, body) : null,
    stage >= 2 ? [oval(x + 3, top - 13, 17, 28, body), oval(x + bw - 20, top - 13, 17, 28, body)] : null,
    stage === 4 ? d2 => d2.drawPath({ path: Path(`M${x + 18} ${top + 2}L${x + 18} ${top - 14}L${x + 28} ${top - 5}L50 ${top - 18}L${x + bw - 28} ${top - 5}L${x + bw - 18} ${top - 14}L${x + bw - 18} ${top + 2}Z`), color: wing }) : null,
    rect(x, top, bw, bh, body, bw * 0.46),
    [50 - ex, 50 + ex].map((cx, i) => face === "happy" ? stroke(`M${cx - 6} ${ey + 2}Q${cx} ${ey - 7} ${cx + 6} ${ey + 2}`, feat, 3.5)
      : face === "ko" ? stroke(`M${cx - 5} ${ey - 5}L${cx + 5} ${ey + 5}M${cx + 5} ${ey - 5}L${cx - 5} ${ey + 5}`, feat, 3.5)
      : face === "tired" ? rect(cx - 6, ey - 1, 12, 4, feat, 2)
      : face === "angry" ? [oval(cx - 5, ey - 4, 10, 10, feat), stroke(i ? `M${cx - 6} ${ey - 6}L${cx + 6} ${ey - 11}` : `M${cx - 6} ${ey - 11}L${cx + 6} ${ey - 6}`, feat, 3.5)]
      : oval(cx - 5, ey - 6.5, 10, 13, feat)),
  ]);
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
  initialState: { hp: 100, exp: 0, lv: 1, tasks: [], next: 1, say: "", face: "", sayAt: 0, pk: 0, pkAt: 0, gen: 1, days: {} },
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
      s.hp = 100; s.exp = 0; s.lv = 1; s.gen += 1; s.pk = 0;
      s.tasks = s.tasks.filter(t => !t.done);
      note(s, "Bonjour", "happy", ctx.now);
    },
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.size, E = edge(ctx), fs = ctx.fontScale;
    const s = settle(JSON.parse(JSON.stringify(ctx.state)), todayOf(ctx), ctx.now);
    const dead = s.hp <= 0, old = s.lv >= 4, over = dead || old, fresh = !over && s.say && ctx.now - s.sayAt < 60000;
    const word = dead ? "K.O." : old ? "Retraité" : fresh ? s.say : s.hp >= 60 ? "En forme" : s.hp >= 30 ? "Ça va" : "Épuisé";
    const face = dead ? "ko" : old ? "happy" : fresh ? s.face : s.hp < 30 ? "tired" : "regular";
    const tasks = s.tasks, full = isFull(s), says = "Procrastimon niveau " + s.lv + ", " + word;
    const add = disc("add", full ? "Liste pleine" : "Ajouter une tâche", action("add"), K.accent, K.onAccent, over ? M.alpha(0) : M, 40, !full && !over);
    const pet = (m, tap = true) => mon(s.lv, face, tap && !over ? m.clickable(action("poke")) : m, says);
    const heroT = (room, most) => say(word, Math.min(...WORDS.map(w => heroSize(w, room, most))), FontWeight.Bold, K.ink);
    const lbl = (room, pv) => say(pv ? (room >= 125 * fs ? "Niv. " + s.lv + " · " : "") + s.hp + " PV" : room >= 175 * fs ? "Procrastimon · niv. " + s.lv : "Niv. " + s.lv, 15, FontWeight.Normal, K.soft);
    const bar = (name, value, frac, m = M) => Column(m, { verticalArrangement: Arrangement.spacedBy(4) }, say(name + " " + value, 13, FontWeight.Normal, K.soft, M, { fontFeatureSettings: "tnum" }),
      Box(M.fillMaxWidth().height(6).clip(CircleShape).background(K.track), frac > 0 ? Box(M.fillMaxHeight().fillMaxWidth(Math.min(1, frac)).background(K.accent)) : null));
    const bars = (m, stack) => (stack ? Column : Row)(m, stack ? { verticalArrangement: Arrangement.spacedBy(8) } : { horizontalArrangement: Arrangement.spacedBy(12) },
      bar("PV", s.hp, s.hp / 100, stack ? M.fillMaxWidth() : M.weight(1)), bar("XP", old ? "max" : s.exp, old ? 1 : s.exp / 100, stack ? M.fillMaxWidth() : M.weight(1)));
    const meta = t => DIFF[t.diff - 1][0] + (W >= 250 ? " · +" + DIFF[t.diff - 1][1] + " XP" : "");
    const row = (t, i, k, two) => Row(M.fillMaxWidth().fillParentMaxHeight(1 / k).toggleable(t.done, action("done", { id: t.id }), { role: Role.Checkbox })
      .semantics({ contentDescription: "Tâche " + (i + 1) + " sur " + tasks.length + ", " + t.t + ", " + (t.done ? "faite" : "à faire") }), { verticalAlignment: middle },
      Box(M.width(34), { contentAlignment: Alignment.CenterStart }, tick(t.done, K.ink, K.accent, K.onAccent)),
      Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(6) }, say(t.t, 15, FontWeight.SemiBold, t.done ? K.soft : K.ink, M, { maxLines: two ? 1 : 2 }),
        two ? say(meta(t), 15, FontWeight.Normal, K.soft) : null));
    const list = (m, room) => { const two = room >= 50 * Math.min(fs, 1.2), k = fits(room, two ? 52 : 44, ctx); return LazyColumn(m, itemsIndexed(tasks, { key: (i, t) => t.id }, (i, t) => row(t, i, k, two))); };
    const stages = (sz, words, cols = 4) => Column({ verticalArrangement: Arrangement.spacedBy(8), horizontalAlignment: Alignment.CenterHorizontally }, (cols === 4 ? [[1, 2, 3, 4]] : [[1, 2], [3, 4]]).map(r => Row({ horizontalArrangement: Arrangement.spacedBy(8) }, r.map(i => Column({ horizontalAlignment: Alignment.CenterHorizontally, verticalArrangement: Arrangement.spacedBy(4) },
      mon(i, i === s.lv ? face : "regular", M.size(sz), null, i === s.lv ? K.accent : K.line, i === s.lv ? K.onAccent : K.box, i === s.lv ? K.track : K.line),
      words ? say(String(i), 13, i === s.lv ? FontWeight.Bold : FontWeight.Normal, i === s.lv ? K.ink : K.soft, M.width(sz), { textAlign: TextAlign.Center }) : null)))));
    const panel = (m, pad, ...kids) => Column(m.fillMaxWidth().background(K.box, RoundedCornerShape(16)).padding({ horizontal: 12, vertical: pad }), { verticalArrangement: Arrangement.spacedBy(8, Alignment.CenterVertically), horizontalAlignment: Alignment.CenterHorizontally }, ...kids);
    const end = (m, room) => room < 72 * fs ? Box(m.fillMaxWidth(), { contentAlignment: Alignment.BottomCenter }, pill("Rejouer", action("reborn"), K.accent, K.onAccent, M.fillMaxWidth(), 40))
      : panel(m, 12, say(dead ? "Plus de PV" : "Évolution finale", 15, FontWeight.SemiBold, K.ink, M, { maxLines: 2, textAlign: TextAlign.Center }), pill("Rejouer", action("reborn"), K.accent, K.onAccent, M.fillMaxWidth(), 40));
    const empty = (m, room) => {
      const inner = W - 2 * E - 24, top = f === "large" ? 96 : 56, free = n => room - 24 - 8 - 2 * 22 * fs - (4 / n) * 22 - (4 / n - 1) * 8;
      const fit = n => Math.floor(Math.min(top, (inner - (n - 1) * 8) / n, free(n) / (4 / n))), cols = fit(2) > fit(4) ? 2 : 4, sz = fit(cols);
      return panel(m, room < 60 ? 6 : 12, sz >= 24 ? stages(sz, false, cols) : null, say("Rien à faire", 15, FontWeight.SemiBold, K.ink, M, { maxLines: 2, textAlign: TextAlign.Center }),
        sz >= 24 ? say("100 XP par niveau", 13, FontWeight.Normal, K.soft, M, { maxLines: 2, textAlign: TextAlign.Center }) : null);
    };
    const body = (m, room) => (over ? end(m, room) : tasks.length ? list(m, room) : empty(m, room));
    const root = kid => Surface({ color: K.ground, contentColor: K.ink }, kid);

    if (f === "small") {
      const ps = 48, heroH = Math.min(...WORDS.map(w => heroSize(w, W - 2 * E, 28))) * 1.25 * fs, base = H - 12 - ps - 4 - heroH - 8 - E, info = base - 18 * fs >= 52 * Math.min(fs, 1.2);
      return root(Column(M.fillMaxSize().padding({ horizontal: E, top: 12, bottom: E }),
        Row(M.fillMaxWidth().height(ps), { verticalAlignment: middle }, pet(M.size(ps), false), Spacer(M.weight(1)), add),
        Spacer(M.height(4)), heroT(W - 2 * E, 28),
        info ? say("Niv. " + s.lv + " · " + s.hp + " PV", 13, FontWeight.Normal, K.soft) : null,
        Spacer(M.height(8)),
        over ? end(M.weight(1), 0) : tasks.length ? list(M.weight(1), base - (info ? 18 * fs : 0)) : base >= 64 * fs ? panel(M.weight(1), 6, say("Rien à faire", 15, FontWeight.SemiBold, K.ink, M, { maxLines: 2, textAlign: TextAlign.Center })) : Spacer(M.weight(1))));
    }
    if (f === "wide" && H < 160) {
      const ps = Math.min(H - 2 * 12, 64);
      return root(Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(12) },
        pet(M.size(ps)), Column(M.weight(1), lbl(W - 2 * E - ps - 140), heroT(W - 2 * E - ps - 24 - 110, 28)),
        over ? pill("Rejouer", action("reborn"), K.accent, K.onAccent) : add));
    }
    // wide, tall, large : en-tête (monstre, humeur, PV et XP), puis les tâches.
    // Large et wide : le bouton + se place à droite de la liste, pour laisser la largeur à l'en-tête.
    const narrow = W < 250, side = false;
    const ps = narrow ? 56 : f === "wide" ? 56 : Math.min(96, Math.round(H * 0.2), Math.round(W * 0.26));
    const textW = narrow ? W - 2 * E : W - 2 * E - ps - 12 - 48;
    const hs = Math.min(...WORDS.map(w => heroSize(w, textW, f === "wide" ? 28 : 34))), heroH = hs * 1.25;
    const compact = !narrow && H < 190;   // wide bas : PV dans le label, pas de barres
    const headH = narrow ? ps + 8 + (18 + heroH + 4 + 2 * 26 + 8) * fs : Math.max(ps, (18 + heroH) * fs) + (compact ? 0 : (8 + 26) * fs);
    const showStages = f === "large" && H >= 400 && tasks.length > 0 && !over;
    const room = H - E - headH - 12 - (showStages ? 44 : 0) - (over || !tasks.length ? E : 6);
    const head = narrow
      ? Column(M.fillMaxWidth(), Row(M.fillMaxWidth(), { verticalAlignment: middle }, pet(M.size(ps)), Spacer(M.weight(1)), add), Spacer(M.height(8)), lbl(textW), heroT(textW, 34), Spacer(M.height(4)), bars(M.fillMaxWidth(), true))
      : Row(M.fillMaxWidth(), { verticalAlignment: Alignment.Top }, pet(M.size(ps)), Spacer(M.width(12)),
        Column(M.weight(1), lbl(textW, compact), heroT(textW, f === "wide" ? 28 : 34)), Spacer(M.width(8)), add);
    return root(Column(M.fillMaxSize().padding({ horizontal: E, top: E, bottom: over || !tasks.length ? E : 6 }),
      head, narrow || compact ? null : Column(Spacer(M.height(8)), bars(M.fillMaxWidth(), false)), Spacer(M.height(12)),
      showStages ? Column(stages(36, false), Spacer(M.height(8))) : null,
      body(M.weight(1), room)));
  },
};
