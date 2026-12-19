(() => {
"use strict";

/* ---------- storage ---------- */
const KEY = "pulse.v1";
const defaults = () => ({
  settings: { name: "", kcal: 2200, protein: 140, carbs: 240, fat: 70, water: 8, micros: {} },
  days: {}, tasks: [], customFoods: [], xp: 0, recent: []
});
let S;
try { S = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || "{}")); }
catch { S = defaults(); }
S.settings = Object.assign(defaults().settings, S.settings);
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 10);
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayISO = () => iso(new Date());
const parseISO = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const r0 = n => Math.round(n);
const r1 = n => Math.round(n * 10) / 10;
const fmt = n => r0(n).toLocaleString("en-US");
const day = (d = cur) => (S.days[d] ||= { meals: [], water: 0, workouts: [], events: [] });
const buzz = () => { try { navigator.vibrate && navigator.vibrate(12); } catch {} };

let cur = todayISO();
let tab = "today";

/* ---------- totals ---------- */
const NUTR = ["kcal", "protein", "carbs", "fat", ...MICROS.map(m => m.key)];
function totals(d = cur) {
  const t = Object.fromEntries(NUTR.map(k => [k, 0]));
  for (const m of day(d).meals) for (const k of NUTR) t[k] += (m[k] || 0) * (m.qty || 1);
  return t;
}
const dv = m => S.settings.micros[m.key] ?? m.dv;
function tasksFor(d) { return S.tasks.filter(t => t.due === d || (!t.done && t.due && t.due < d && d === todayISO())); }
function activeDay(d) {
  const x = S.days[d];
  return !!(x && (x.meals.length || x.water || x.workouts.length)) || S.tasks.some(t => t.doneAt === d);
}
function streak() {
  let d = todayISO(), n = 0;
  if (!activeDay(d)) d = addDays(d, -1);
  while (activeDay(d) && n < 3650) { n++; d = addDays(d, -1); }
  return n;
}
const level = () => Math.floor(Math.sqrt(S.xp / 40)) + 1;
const levelXP = l => 40 * (l - 1) * (l - 1);
function gainXP(n, label) {
  const before = level();
  S.xp = Math.max(0, S.xp + n);
  save();
  if (n > 0) toast(`+${n} XP${label ? " · " + label : ""}`);
  if (level() > before) setTimeout(() => { confetti(160); toast(`⚡ Level ${level()} unlocked!`); }, 600);
}

/* ---------- UI primitives ---------- */
let toastT;
function toast(msg) {
  const el = $("#toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 1700);
}
function openSheet(html, onMount) {
  const sh = $("#sheet");
  sh.innerHTML = `<div class="grab"></div>${html}`;
  sh.scrollTop = 0;
  $("#backdrop").classList.add("open"); sh.classList.add("open");
  onMount && onMount(sh);
}
function closeSheet() { $("#sheet").classList.remove("open"); $("#backdrop").classList.remove("open"); }
$("#backdrop").onclick = closeSheet;

function ring(pct, color, val, label, action) {
  const R = 30, C = 2 * Math.PI * R, p = Math.max(0, Math.min(1, pct));
  return `<button class="ring ${pct >= 1 ? "done" : ""}" data-act="${action}">
    <div class="ring-wrap"><svg viewBox="0 0 72 72">
      <circle class="track" cx="36" cy="36" r="${R}"/>
      <circle class="bar" cx="36" cy="36" r="${R}" stroke="${color}" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C * (1 - p)}"/>
    </svg><div class="ring-val">${val}</div></div>
    <div class="ring-label">${label}</div></button>`;
}
function animateRings() {
  requestAnimationFrame(() => requestAnimationFrame(() =>
    document.querySelectorAll(".ring .bar").forEach(c => c.style.strokeDashoffset = c.dataset.off)));
}

/* ---------- header ---------- */
function header() {
  const d = parseISO(cur), isToday = cur === todayISO();
  $("#dateLabel").textContent = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const h = new Date().getHours();
  const part = h < 5 ? "Late night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const name = S.settings.name ? `, ${S.settings.name}` : "";
  $("#greeting").textContent = isToday ? `${part}${name}` :
    (cur < todayISO() ? "Looking back" : "Looking ahead");
  const st = streak();
  $("#streakNum").textContent = st;
  $("#streakChip").classList.toggle("hot", st >= 3);
  $("#todayBtn").textContent = isToday ? "Today" : (cur === addDays(todayISO(), 1) ? "Tomorrow" :
    cur === addDays(todayISO(), -1) ? "Yesterday" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }));
}

/* ---------- brief ---------- */
function brief() {
  const d = day(), t = totals(), isToday = cur === todayISO(), now = nowHM();
  const appts = d.events.filter(e => e.kind !== "reminder");
  const rems = d.events.filter(e => e.kind === "reminder");
  const tasks = tasksFor(cur), open = tasks.filter(x => !x.done);
  const load = appts.length >= 4 ? "Heavy" : appts.length >= 2 ? "Normal" : "Open";
  const left = S.settings.kcal - t.kcal;
  const wd = parseISO(cur).toLocaleDateString("en-GB", { weekday: "long" });
  const weekend = [0, 6].includes(parseISO(cur).getDay());
  let title;
  if (!appts.length && !open.length) title = weekend ? `A free ${wd}. Fuel up, move, enjoy it.` : `An open ${wd}. Make it count.`;
  else title = `${load} ${wd}: ${appts.length} appointment${appts.length === 1 ? "" : "s"}, ${open.length} thing${open.length === 1 ? "" : "s"} to do.`;
  const lines = [];
  const next = isToday ? appts.find(e => (e.end || e.start || "99") > now) : appts[0];
  if (next) lines.push(["📍", `<b>${isToday ? "Next" : "First"}:</b> ${esc(next.title)} ${next.allDay ? "(all day)" : "at " + esc(next.start)}${next.location ? " · " + esc(next.location) : ""}`]);
  const top = open.find(x => x.prio === "high") || open[0];
  if (top) lines.push(["🎯", `<b>Focus:</b> ${esc(top.title)}${top.due && top.due < cur ? " <span class='muted'>(overdue)</span>" : ""}`]);
  if (rems.length) lines.push(["🔔", `${rems.length} small reminder${rems.length > 1 ? "s" : ""}: ${rems.slice(0, 3).map(r => esc(r.title)).join(", ")}${rems.length > 3 ? "…" : ""}`]);
  lines.push(["🔥", left >= 0 ? `<b>${fmt(left)} kcal</b> left · ${fmt(Math.max(0, S.settings.protein - t.protein))}g protein to go` : `<b>${fmt(-left)} kcal</b> over target`]);
  const low = MICROS.filter(m => !m.limit).map(m => [m, t[m.key] / dv(m)]).sort((a, b) => a[1] - b[1])[0];
  if (d.meals.length && low && low[1] < 0.5) lines.push(["🥦", `Low on <b>${low[0].label}</b> so far (${r0(low[1] * 100)}%)`]);
  if (d.water < S.settings.water) lines.push(["💧", `${S.settings.water - d.water} more glass${S.settings.water - d.water === 1 ? "" : "es"} of water`]);
  return `<div class="card glow fade-in">
    <div class="eyebrow">Your brief</div>
    <div class="brief-title">${title}</div>
    <div class="brief-lines">${lines.map(([b, l]) => `<div class="brief-line"><span class="b">${b}</span><span>${l}</span></div>`).join("")}</div>
  </div>`;
}

/* ---------- views ---------- */
function viewToday() {
  const d = day(), t = totals(), tasks = tasksFor(cur), doneN = tasks.filter(x => x.done).length;
  const L = level(), lo = levelXP(L), hi = levelXP(L + 1);
  const upcoming = timelineItems().filter(i => cur !== todayISO() || i.sort >= nowHM() || i.kind === "task").slice(0, 4);
  return `
  ${brief()}
  <div class="card fade-in"><div class="rings">
    ${ring(t.kcal / S.settings.kcal, "#fb923c", fmt(t.kcal), "kcal", "food")}
    ${ring(t.protein / S.settings.protein, "#ec4899", r0(t.protein) + "g", "protein", "food")}
    ${ring(d.water / S.settings.water, "#60a5fa", d.water, "water", "water")}
    ${ring(tasks.length ? doneN / tasks.length : 0, "#34d399", `${doneN}/${tasks.length}`, "tasks", "tasks")}
  </div></div>
  <div class="quick fade-in">
    <button class="chip" data-act="water"><span class="e">💧</span>Water</button>
    <button class="chip" data-act="meal"><span class="e">🍳</span>Meal</button>
    <button class="chip" data-act="task"><span class="e">✅</span>Task</button>
    <button class="chip" data-act="workout"><span class="e">🏋️</span>Workout</button>
  </div>
  <div class="card fade-in" style="margin-top:12px">
    <div class="row between"><div><div class="eyebrow">Level</div><div class="big grad-text">${L}</div></div>
    <div class="muted small" style="text-align:right">${fmt(S.xp)} XP<br>${fmt(hi - S.xp)} to level ${L + 1}</div></div>
    <div class="xp-bar"><div class="xp-fill" style="width:${((S.xp - lo) / (hi - lo)) * 100}%"></div></div>
  </div>
  <h2>Up next</h2>
  ${upcoming.length ? `<div class="tl">${upcoming.map(tlItem).join("")}</div>` :
    `<div class="card empty"><span class="e">🌤️</span>Nothing scheduled. Tap ＋ to plan, or import your calendar in Settings.</div>`}`;
}

function timelineItems() {
  const d = day(), items = [];
  for (const e of d.events) items.push({ kind: e.kind === "reminder" ? "reminder" : "event", sort: e.allDay ? "00:00" : e.start || "00:00", time: e.allDay ? "All day" : e.start, ico: e.kind === "reminder" ? "🔔" : "📅", title: e.title, sub: [e.end && !e.allDay ? `until ${e.end}` : "", e.location].filter(Boolean).join(" · "), id: e.id, type: "event" });
  for (const m of d.meals) items.push({ kind: "meal", sort: m.time, time: m.time, ico: "🍽️", title: m.name, sub: `${fmt(m.kcal * m.qty)} kcal · ${r0(m.protein * m.qty)}P ${r0(m.carbs * m.qty)}C ${r0(m.fat * m.qty)}F`, id: m.id, type: "meal" });
  for (const w of d.workouts) items.push({ kind: "workout", sort: w.time, time: w.time, ico: "🏋️", title: w.name, sub: `${w.min} min`, id: w.id, type: "workout" });
  for (const t of tasksFor(cur)) items.push({ kind: "task", sort: t.time || "23:59", time: t.time || "—", ico: t.done ? "✅" : "⬜️", title: t.title, sub: t.due < cur ? "Overdue" : (t.prio === "high" ? "High priority" : "Task"), id: t.id, type: "task", done: t.done });
  return items.sort((a, b) => a.sort.localeCompare(b.sort));
}
function tlItem(i) {
  const past = cur < todayISO() || (cur === todayISO() && i.kind !== "task" && i.sort < nowHM() && i.time !== "All day");
  return `<div class="tl-item kind-${i.kind} ${past ? "past" : ""} ${i.done ? "done" : ""}">
    <div class="tl-time">${esc(i.time)}</div><div class="tl-dot"></div>
    <div class="tl-card" data-open="${i.type}:${i.id}"><span class="ico">${i.ico}</span>
      <div><div class="t">${esc(i.title)}</div>${i.sub ? `<div class="s">${esc(i.sub)}</div>` : ""}</div></div></div>`;
}
function viewTimeline() {
  const items = timelineItems(), now = nowHM();
  if (!items.length) return `<div class="card empty fade-in"><span class="e">🗓️</span>An empty day. Add a meal, task or event with ＋.</div>`;
  let html = "", placed = cur !== todayISO();
  for (const i of items) {
    if (!placed && i.sort > now && i.kind !== "task") { html += `<div class="now-line"><span></span></div>`; placed = true; }
    html += tlItem(i);
  }
  if (!placed) html += `<div class="now-line"><span></span></div>`;
  const d = day();
  return `<div class="card fade-in row between"><div><div class="eyebrow">Water</div><div class="big">${"💧".repeat(Math.min(d.water, 12)) || "—"}</div></div>
    <button class="pill-btn" data-act="water">+1</button></div>
    <div class="tl fade-in" style="margin-top:18px">${html}</div>`;
}

function viewFood() {
  const t = totals(), s = S.settings, d = day();
  const macro = (label, v, goal, color, unit = "g") => `<div class="macro"><div class="macro-head"><span>${label}</span><span class="muted">${fmt(v)} / ${fmt(goal)}${unit}</span></div>
    <div class="bar"><i style="width:${Math.min(100, (v / goal) * 100)}%;background:${color}"></i></div></div>`;
  const micros = MICROS.map(m => {
    const v = t[m.key], g = dv(m), p = v / g;
    const color = m.limit ? (p > 1 ? "var(--red)" : "var(--yellow)") : (p >= 1 ? "var(--green)" : "var(--cyan)");
    return `<div class="micro"><div class="n">${m.label}${m.limit ? " (limit)" : ""}</div><div class="v">${r1(v)}<span class="muted small"> / ${g}${m.unit}</span></div>
      <div class="bar"><i style="width:${Math.min(100, p * 100)}%;background:${color}"></i></div></div>`;
  }).join("");
  return `
  <div class="card glow fade-in"><div class="row between">
    <div><div class="eyebrow">Calories</div><div class="big">${fmt(t.kcal)} <span class="muted small">/ ${fmt(s.kcal)}</span></div></div>
    <div style="text-align:right"><div class="eyebrow">${t.kcal <= s.kcal ? "Left" : "Over"}</div><div class="big grad-text">${fmt(Math.abs(s.kcal - t.kcal))}</div></div></div>
    ${macro("Protein", t.protein, s.protein, "var(--pink)")}
    ${macro("Carbs", t.carbs, s.carbs, "var(--violet)")}
    ${macro("Fat", t.fat, s.fat, "var(--orange)")}
  </div>
  <h2>Micros</h2><div class="micro-grid fade-in">${micros}</div>
  <h2>Meals</h2>
  <div class="card fade-in">${d.meals.length ? d.meals.slice().sort((a, b) => a.time.localeCompare(b.time)).map(m => `
    <div class="list-item"><div class="grow" data-open="meal:${m.id}"><div class="t">${esc(m.name)}${m.qty !== 1 ? ` ×${m.qty}` : ""}</div>
    <div class="s">${esc(m.time)} · ${fmt(m.kcal * m.qty)} kcal · ${r0(m.protein * m.qty)}P ${r0(m.carbs * m.qty)}C ${r0(m.fat * m.qty)}F</div></div>
    <button class="del" data-del="meal:${m.id}" aria-label="Delete">✕</button></div>`).join("") :
    `<div class="empty"><span class="e">🥗</span>No meals yet. Log one to fill your rings.</div>`}
    <button class="btn" data-act="meal">Log food</button></div>
  <p class="muted small" style="padding:0 6px">Nutrition values are approximate (typical USDA values). Targets: FDA Daily Values; change them in Settings.</p>`;
}

function viewTasks() {
  const open = S.tasks.filter(t => !t.done).sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999") || prioN(a) - prioN(b));
  const done = S.tasks.filter(t => t.done).sort((a, b) => (b.doneAt || "").localeCompare(a.doneAt || "")).slice(0, 15);
  const row = t => `<div class="list-item ${t.done ? "done-text" : ""}">
    <button class="check ${t.done ? "on" : ""}" data-toggle="${t.id}">✓</button>
    <div class="grow" data-open="task:${t.id}"><div class="t">${esc(t.title)}</div>
    <div class="s">${t.due ? dueLabel(t.due) : "Someday"}${t.time ? " · " + t.time : ""}</div></div>
    <span class="prio ${t.prio || "low"}"></span>
    <button class="del" data-del="task:${t.id}" aria-label="Delete">✕</button></div>`;
  return `<div class="card fade-in">${open.length ? open.map(row).join("") : `<div class="empty"><span class="e">🎉</span>Inbox zero. You're crushing it.</div>`}
    <button class="btn" data-act="task">New task</button></div>
    ${done.length ? `<h2>Recently done</h2><div class="card fade-in">${done.map(row).join("")}</div>` : ""}`;
}
const prioN = t => ({ high: 0, med: 1, low: 2 }[t.prio] ?? 2);
function dueLabel(d) {
  const t = todayISO();
  if (d === t) return "Today";
  if (d === addDays(t, 1)) return "Tomorrow";
  if (d < t) return `<span style="color:var(--red)">Overdue · ${parseISO(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>`;
  return parseISO(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

function render() {
  header();
  const v = { today: viewToday, timeline: viewTimeline, food: viewFood, tasks: viewTasks }[tab]();
  $("#view").innerHTML = v;
  animateRings();
  document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
}

/* ---------- actions ---------- */
function addWater() {
  const d = day(); d.water++; save(); buzz();
  if (d.water === S.settings.water) { confetti(120); gainXP(15, "Hydrated!"); } else gainXP(3, "💧");
  render();
}
function toggleTask(id) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  t.done = !t.done; t.doneAt = t.done ? todayISO() : null; save(); buzz();
  if (t.done) {
    confetti(70); gainXP(t.prio === "high" ? 30 : 20, "Task done");
    const due = tasksFor(cur); if (due.length && due.every(x => x.done)) setTimeout(() => { confetti(200); toast("🏆 Every task done today!"); }, 500);
  } else gainXP(-(t.prio === "high" ? 30 : 20));
  render();
}
function del(type, id) {
  const d = day();
  if (type === "meal") d.meals = d.meals.filter(x => x.id !== id);
  if (type === "task") S.tasks = S.tasks.filter(x => x.id !== id);
  if (type === "event") d.events = d.events.filter(x => x.id !== id);
  if (type === "workout") d.workouts = d.workouts.filter(x => x.id !== id);
  save(); render(); toast("Deleted");
}

/* ---------- sheets ---------- */
function sheetAdd() {
  openSheet(`<h3>Add to ${cur === todayISO() ? "today" : "this day"}</h3><div class="add-grid">
    <button class="chip" data-act="meal"><span class="e">🍳</span>Food</button>
    <button class="chip" data-act="water"><span class="e">💧</span>Water</button>
    <button class="chip" data-act="task"><span class="e">✅</span>Task</button>
    <button class="chip" data-act="event"><span class="e">📅</span>Event</button>
    <button class="chip" data-act="reminder"><span class="e">🔔</span>Reminder</button>
    <button class="chip" data-act="workout"><span class="e">🏋️</span>Workout</button></div>`);
}

function foodRow(f, i) {
  return `<div class="food-row" data-pick="${i}"><div><div class="t">${esc(f.name)}</div><div class="s">${esc(f.serving)} · ${r0(f.protein)}P ${r0(f.carbs)}C ${r0(f.fat)}F</div></div><div class="k">${fmt(f.kcal)}</div></div>`;
}
function sheetMeal() {
  const all = () => [...S.customFoods, ...FOOD_DB];
  openSheet(`<h3>Log food</h3>
    <div class="seg"><button class="on" data-seg="search">Search</button><button data-seg="custom">Custom</button></div>
    <div id="segBody"></div>`, sh => {
    const body = sh.querySelector("#segBody");
    const search = () => {
      body.innerHTML = `<div class="field"><input id="q" placeholder="Search foods…" autocomplete="off"></div><div class="food-results" id="res"></div>`;
      const res = body.querySelector("#res"), q = body.querySelector("#q");
      const draw = () => {
        const s = q.value.trim().toLowerCase(), list = all();
        let shown;
        if (!s) {
          const rec = S.recent.map(n => list.find(f => f.name === n)).filter(Boolean);
          shown = [...rec, ...list.filter(f => !rec.includes(f))];
        } else shown = list.filter(f => f.name.toLowerCase().includes(s));
        res.innerHTML = shown.length ? shown.slice(0, 60).map(f => foodRow(f, list.indexOf(f))).join("") :
          `<div class="empty">No match. Try the Custom tab.</div>`;
      };
      q.oninput = draw; draw();
      res.onclick = e => { const r = e.target.closest("[data-pick]"); if (r) sheetPortion(all()[+r.dataset.pick]); };
    };
    const custom = () => {
      body.innerHTML = `
        <div class="field"><label>Name</label><input id="cn" placeholder="e.g. Mum's lasagne"></div>
        <div class="grid2"><div class="field"><label>Calories</label><input id="ck" type="number" inputmode="decimal"></div>
        <div class="field"><label>Protein g</label><input id="cp" type="number" inputmode="decimal"></div></div>
        <div class="grid2"><div class="field"><label>Carbs g</label><input id="cc" type="number" inputmode="decimal"></div>
        <div class="field"><label>Fat g</label><input id="cf" type="number" inputmode="decimal"></div></div>
        <details style="margin-bottom:12px"><summary class="muted small" style="padding:4px">Micros (optional)</summary>
        <div class="grid2" style="margin-top:10px">${MICROS.map(m => `<div class="field"><label>${m.label} ${m.unit}</label><input data-mic="${m.key}" type="number" inputmode="decimal"></div>`).join("")}</div></details>
        <label class="row small muted" style="margin:0 4px 10px"><input type="checkbox" id="csave" style="width:auto" checked> Save to my foods</label>
        <button class="btn" id="cgo">Add</button>`;
      body.querySelector("#cgo").onclick = () => {
        const n = body.querySelector("#cn").value.trim(); if (!n) return toast("Give it a name");
        const f = { name: n, serving: "1 serving", kcal: +body.querySelector("#ck").value || 0, protein: +body.querySelector("#cp").value || 0, carbs: +body.querySelector("#cc").value || 0, fat: +body.querySelector("#cf").value || 0 };
        body.querySelectorAll("[data-mic]").forEach(i => f[i.dataset.mic] = +i.value || 0);
        if (body.querySelector("#csave").checked) { S.customFoods = [f, ...S.customFoods.filter(x => x.name !== n)]; }
        logFood(f, 1, nowHM());
      };
    };
    sh.querySelectorAll("[data-seg]").forEach(b => b.onclick = () => {
      sh.querySelectorAll("[data-seg]").forEach(x => x.classList.toggle("on", x === b));
      b.dataset.seg === "search" ? search() : custom();
    });
    search();
  });
}
function sheetPortion(f) {
  openSheet(`<h3>${esc(f.name)}</h3><p class="muted" style="margin-top:-8px">${esc(f.serving)} per serving</p>
    <div class="grid2"><div class="field"><label>Servings</label><input id="pq" type="number" inputmode="decimal" value="1" step="0.25"></div>
    <div class="field"><label>Time</label><input id="pt" type="time" value="${nowHM()}"></div></div>
    <div class="card" id="pv"></div><button class="btn" id="pgo">Log it</button>`, sh => {
    const q = sh.querySelector("#pq"), pv = sh.querySelector("#pv");
    const draw = () => { const k = +q.value || 0; pv.innerHTML = `<div class="row between"><b>${fmt(f.kcal * k)} kcal</b><span class="muted">${r0(f.protein * k)}P · ${r0(f.carbs * k)}C · ${r0(f.fat * k)}F</span></div>`; };
    q.oninput = draw; draw();
    sh.querySelector("#pgo").onclick = () => logFood(f, +q.value || 1, sh.querySelector("#pt").value || nowHM());
  });
}
function logFood(f, qty, time) {
  const m = { id: uid(), time, qty, name: f.name, serving: f.serving };
  for (const k of NUTR) m[k] = f[k] || 0;
  day().meals.push(m);
  S.recent = [f.name, ...S.recent.filter(n => n !== f.name)].slice(0, 8);
  save(); closeSheet(); buzz();
  const t = totals();
  gainXP(10, "Logged");
  if (t.protein >= S.settings.protein && t.protein - m.protein * qty < S.settings.protein) setTimeout(() => { confetti(120); toast("💪 Protein goal hit!"); }, 400);
  render();
}

function sheetTask(t) {
  const isNew = !t; t = t || { title: "", due: cur, time: "", prio: "med" };
  openSheet(`<h3>${isNew ? "New task" : "Edit task"}</h3>
    <div class="field"><input id="tt" placeholder="What needs doing?" value="${esc(t.title)}"></div>
    <div class="grid2"><div class="field"><label>Due</label><input id="td" type="date" value="${t.due || ""}"></div>
    <div class="field"><label>Time</label><input id="tm" type="time" value="${t.time || ""}"></div></div>
    <div class="field"><label>Priority</label><div class="seg">${["low", "med", "high"].map(p => `<button data-p="${p}" class="${t.prio === p ? "on" : ""}">${{ low: "Low", med: "Medium", high: "High 🔥" }[p]}</button>`).join("")}</div></div>
    <button class="btn" id="tgo">${isNew ? "Add task" : "Save"}</button>`, sh => {
    let prio = t.prio;
    sh.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { prio = b.dataset.p; sh.querySelectorAll("[data-p]").forEach(x => x.classList.toggle("on", x === b)); });
    sh.querySelector("#tgo").onclick = () => {
      const title = sh.querySelector("#tt").value.trim(); if (!title) return toast("Type a task first");
      const upd = { title, due: sh.querySelector("#td").value || null, time: sh.querySelector("#tm").value || "", prio };
      if (isNew) { S.tasks.push({ id: uid(), done: false, ...upd }); gainXP(2); } else Object.assign(t, upd);
      save(); closeSheet(); render();
    };
    if (isNew) setTimeout(() => sh.querySelector("#tt").focus(), 350);
  });
}

function sheetEvent(kind, e) {
  const isNew = !e; e = e || { title: "", start: nowHM().slice(0, 3) + "00", end: "", location: "", kind };
  openSheet(`<h3>${isNew ? (kind === "reminder" ? "New reminder" : "New event") : "Edit"}</h3>
    <div class="field"><input id="et" placeholder="${kind === "reminder" ? "Remind me to…" : "Class, meeting, plans…"}" value="${esc(e.title)}"></div>
    <div class="grid2"><div class="field"><label>Start</label><input id="es" type="time" value="${e.start || ""}"></div>
    ${kind === "reminder" ? "" : `<div class="field"><label>End</label><input id="ee" type="time" value="${e.end || ""}"></div>`}</div>
    ${kind === "reminder" ? "" : `<div class="field"><label>Location</label><input id="el" value="${esc(e.location || "")}"></div>`}
    <button class="btn" id="ego">${isNew ? "Add" : "Save"}</button>
    ${isNew ? "" : `<button class="btn secondary" id="edel">Delete</button>`}`, sh => {
    sh.querySelector("#ego").onclick = () => {
      const title = sh.querySelector("#et").value.trim(); if (!title) return toast("Add a title");
      const upd = { title, start: sh.querySelector("#es").value, end: sh.querySelector("#ee")?.value || "", location: sh.querySelector("#el")?.value || "", kind, allDay: false };
      if (isNew) day().events.push({ id: uid(), ...upd }); else Object.assign(e, upd);
      save(); closeSheet(); render();
    };
    sh.querySelector("#edel") && (sh.querySelector("#edel").onclick = () => { closeSheet(); del("event", e.id); });
  });
}

function sheetWorkout() {
  openSheet(`<h3>Log workout</h3>
    <div class="add-grid" style="margin-bottom:12px">${["🏋️ Gym", "🏃 Run", "🚴 Bike", "🧘 Yoga", "⚽ Sport", "🚶 Walk"].map(w => `<button class="chip" data-w="${w}">${w}</button>`).join("")}</div>
    <div class="grid2"><div class="field"><label>Minutes</label><input id="wm" type="number" inputmode="numeric" value="45"></div>
    <div class="field"><label>Time</label><input id="wt" type="time" value="${nowHM()}"></div></div>
    <button class="btn" id="wgo">Log</button>`, sh => {
    let name = "🏋️ Gym";
    sh.querySelectorAll("[data-w]").forEach(b => b.onclick = () => { name = b.dataset.w; sh.querySelectorAll("[data-w]").forEach(x => x.style.borderColor = x === b ? "var(--pink)" : ""); });
    sh.querySelector("[data-w]").style.borderColor = "var(--pink)";
    sh.querySelector("#wgo").onclick = () => {
      day().workouts.push({ id: uid(), name: name.slice(name.indexOf(" ") + 1), min: +sh.querySelector("#wm").value || 30, time: sh.querySelector("#wt").value || nowHM() });
      save(); closeSheet(); confetti(90); gainXP(25, "Workout"); render();
    };
  });
}

function openItem(type, id) {
  const d = day();
  if (type === "task") { const t = S.tasks.find(x => x.id === id); if (t) sheetTask(t); }
  if (type === "event") { const e = d.events.find(x => x.id === id); if (e) sheetEvent(e.kind === "reminder" ? "reminder" : "event", e); }
  if (type === "meal" || type === "workout") {
    const it = (type === "meal" ? d.meals : d.workouts).find(x => x.id === id); if (!it) return;
    openSheet(`<h3>${esc(it.name)}</h3><p class="muted">${type === "meal" ? `${esc(it.serving || "")} ×${it.qty} · ${fmt(it.kcal * it.qty)} kcal` : `${it.min} min`} at ${esc(it.time)}</p>
      <button class="btn secondary" id="xdel">Delete</button>`, sh => sh.querySelector("#xdel").onclick = () => { closeSheet(); del(type, id); });
  }
}

/* ---------- settings / import ---------- */
const BRIEF_PROMPT = `Make my Pulse import for the next 7 days: read my Google Calendar and Gmail, and give me ONE JSON block in this format, nothing else:
{"pulse":1,"events":[{"date":"YYYY-MM-DD","start":"HH:MM","end":"HH:MM","title":"...","location":"...","kind":"event or reminder","allDay":false}],"tasks":[{"title":"...","due":"YYYY-MM-DD","prio":"high|med|low"}]}
Use "reminder" for notes-to-self and "event" for real appointments. Put to-dos from emails that need action in tasks.`;

function sheetSettings() {
  const s = S.settings;
  openSheet(`<h3>Settings</h3>
    <div class="field"><label>Your name</label><input id="sn" value="${esc(s.name)}" placeholder="What should I call you?"></div>
    <h2 style="margin-top:10px">Daily targets</h2>
    <div class="grid3"><div class="field"><label>kcal</label><input id="sk" type="number" value="${s.kcal}"></div>
    <div class="field"><label>Protein g</label><input id="sp" type="number" value="${s.protein}"></div>
    <div class="field"><label>Water</label><input id="sw" type="number" value="${s.water}"></div></div>
    <div class="grid2"><div class="field"><label>Carbs g</label><input id="sc" type="number" value="${s.carbs}"></div>
    <div class="field"><label>Fat g</label><input id="sf" type="number" value="${s.fat}"></div></div>
    <details><summary class="muted small" style="padding:4px">Micro targets</summary><div class="grid2" style="margin-top:10px">
    ${MICROS.map(m => `<div class="field"><label>${m.label} ${m.unit}</label><input data-mt="${m.key}" type="number" value="${dv(m)}"></div>`).join("")}</div></details>
    <button class="btn" id="ssave">Save</button>

    <h2>Calendar &amp; email</h2>
    <p class="muted small" style="margin:0 4px 10px">Pulse keeps everything on your phone only. To bring in your calendar and email to-dos, ask Claude (it's connected to your Google Calendar and Gmail) and paste the result below. Or import an .ics calendar file.</p>
    <button class="btn secondary" id="copyPrompt">Copy the request for Claude</button>
    <div class="field" style="margin-top:12px"><textarea id="imp" placeholder='Paste the {"pulse":1,…} block here'></textarea></div>
    <button class="btn" id="impGo">Import</button>
    <label class="btn secondary" style="display:block;text-align:center">Import .ics file<input id="ics" type="file" accept=".ics,text/calendar" hidden></label>

    <h2>Backup</h2>
    <div class="grid2"><button class="btn secondary" id="exp">Export backup</button><label class="btn secondary" style="text-align:center">Restore<input id="rest" type="file" accept=".json,application/json" hidden></label></div>
    <button class="btn secondary" id="wipe" style="color:var(--red)">Erase all data</button>`, sh => {
    sh.querySelector("#ssave").onclick = () => {
      s.name = sh.querySelector("#sn").value.trim();
      for (const [id, k] of [["sk", "kcal"], ["sp", "protein"], ["sw", "water"], ["sc", "carbs"], ["sf", "fat"]]) s[k] = +sh.querySelector("#" + id).value || s[k];
      sh.querySelectorAll("[data-mt]").forEach(i => { const v = +i.value; if (v) s.micros[i.dataset.mt] = v; });
      save(); closeSheet(); render(); toast("Saved ✓");
    };
    sh.querySelector("#copyPrompt").onclick = async () => {
      try { await navigator.clipboard.writeText(BRIEF_PROMPT); toast("Copied. Paste it to Claude"); }
      catch { sh.querySelector("#imp").value = BRIEF_PROMPT; toast("Copy it from the box"); }
    };
    sh.querySelector("#impGo").onclick = () => {
      const txt = sh.querySelector("#imp").value;
      try {
        const m = txt.match(/\{[\s\S]*\}/); if (!m) throw 0;
        const n = importPack(JSON.parse(m[0])); closeSheet(); render(); confetti(100); toast(`Imported ${n} items`);
      } catch { toast("Couldn't read that. Paste the JSON block"); }
    };
    sh.querySelector("#ics").onchange = async ev => {
      const f = ev.target.files[0]; if (!f) return;
      const n = importPack({ events: parseICS(await f.text()) }); closeSheet(); render(); toast(`Imported ${n} events`);
    };
    sh.querySelector("#exp").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: "application/json" }));
      a.download = `pulse-backup-${todayISO()}.json`; a.click();
    };
    sh.querySelector("#rest").onchange = async ev => {
      const f = ev.target.files[0]; if (!f) return;
      try { S = Object.assign(defaults(), JSON.parse(await f.text())); save(); closeSheet(); render(); toast("Restored ✓"); } catch { toast("Not a Pulse backup"); }
    };
    sh.querySelector("#wipe").onclick = () => { if (confirm("Erase everything in Pulse on this phone?")) { S = defaults(); save(); closeSheet(); render(); } };
  });
}

function importPack(p) {
  let n = 0;
  for (const e of p.events || []) {
    if (!e.date || !e.title) continue;
    const d = day(e.date);
    if (d.events.some(x => x.title === e.title && x.start === (e.start || ""))) continue;
    d.events.push({ id: uid(), title: String(e.title), start: e.start || "", end: e.end || "", location: e.location || "", kind: e.kind === "reminder" ? "reminder" : "event", allDay: !!e.allDay || !e.start });
    n++;
  }
  for (const t of p.tasks || []) {
    if (!t.title || S.tasks.some(x => x.title === t.title && !x.done)) continue;
    S.tasks.push({ id: uid(), title: String(t.title), due: t.due || null, time: t.time || "", prio: ["high", "med", "low"].includes(t.prio) ? t.prio : "med", done: false });
    n++;
  }
  save(); return n;
}

function parseICS(text) {
  const lines = text.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "").split(/\r?\n/);
  const out = []; let ev = null;
  const unesc = s => s.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1");
  const toDate = (val, params) => {
    const m = val.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/); if (!m) return null;
    if (!m[4] || /VALUE=DATE(?!-)/.test(params)) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: "", allDay: true };
    let d = m[7] ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])) : new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]);
    return { date: iso(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}`, allDay: false };
  };
  for (const ln of lines) {
    if (ln === "BEGIN:VEVENT") ev = {};
    else if (ln === "END:VEVENT") {
      if (ev && ev.s && ev.title) out.push({ date: ev.s.date, start: ev.s.time, end: ev.e?.time || "", title: ev.title, location: ev.loc || "", allDay: ev.s.allDay, kind: "event" });
      ev = null;
    } else if (ev) {
      const i = ln.indexOf(":"); if (i < 0) continue;
      const [name, ...params] = ln.slice(0, i).split(";"), val = ln.slice(i + 1), ps = params.join(";");
      if (name === "DTSTART") ev.s = toDate(val, ps);
      else if (name === "DTEND") ev.e = toDate(val, ps);
      else if (name === "SUMMARY") ev.title = unesc(val);
      else if (name === "LOCATION") ev.loc = unesc(val);
    }
  }
  return out;
}

/* ---------- confetti ---------- */
const cv = $("#confetti"), cx = cv.getContext("2d");
let parts = [], raf = null;
function confetti(n = 80) {
  const dpr = window.devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cols = ["#8b5cf6", "#ec4899", "#fb923c", "#34d399", "#22d3ee", "#facc15"];
  for (let i = 0; i < n; i++) parts.push({ x: innerWidth / 2 + (Math.random() - .5) * 80, y: innerHeight * .45, vx: (Math.random() - .5) * 13, vy: -Math.random() * 14 - 4, r: Math.random() * 6 + 3, c: cols[i % cols.length], rot: Math.random() * 6, vr: (Math.random() - .5) * .3, life: 110 + Math.random() * 40 });
  if (!raf) tick();
}
function tick() {
  cx.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter(p => p.life-- > 0);
  for (const p of parts) {
    p.vy += .38; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
    cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.globalAlpha = Math.min(1, p.life / 30);
    cx.fillStyle = p.c; cx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); cx.restore();
  }
  raf = parts.length ? requestAnimationFrame(tick) : (cx.clearRect(0, 0, innerWidth, innerHeight), null);
}

/* ---------- events ---------- */
document.addEventListener("click", e => {
  const a = e.target.closest("[data-act]");
  if (a) {
    const act = a.dataset.act;
    if (act === "water") { closeSheet(); addWater(); }
    else if (act === "meal" || act === "food") act === "food" ? setTab("food") : sheetMeal();
    else if (act === "task") sheetTask();
    else if (act === "tasks") setTab("tasks");
    else if (act === "event" || act === "reminder") sheetEvent(act);
    else if (act === "workout") sheetWorkout();
    return;
  }
  const tg = e.target.closest("[data-toggle]"); if (tg) return toggleTask(tg.dataset.toggle);
  const dl = e.target.closest("[data-del]"); if (dl) { const [t, id] = dl.dataset.del.split(":"); return del(t, id); }
  const op = e.target.closest("[data-open]");
  if (op) { const [t, id] = op.dataset.open.split(":"); if (t === "task" && tab === "timeline") return toggleTask(id); return openItem(t, id); }
});
function setTab(t) { tab = t; window.scrollTo({ top: 0, behavior: "smooth" }); render(); }
document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => { buzz(); setTab(b.dataset.tab); });
$("#fab").onclick = () => { buzz(); sheetAdd(); };
$("#settingsBtn").onclick = sheetSettings;
$("#streakChip").onclick = () => toast(streak() ? `🔥 ${streak()}-day streak. Keep it alive!` : "Log anything today to start a streak");
$("#prevDay").onclick = () => { cur = addDays(cur, -1); render(); };
$("#nextDay").onclick = () => { cur = addDays(cur, 1); render(); };
$("#todayBtn").onclick = () => { cur = todayISO(); render(); };

// swipe left/right to change day
let sx = null, sy = null;
$("#view").addEventListener("touchstart", e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
$("#view").addEventListener("touchend", e => {
  if (sx == null) return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) { cur = addDays(cur, dx < 0 ? 1 : -1); render(); }
  sx = null;
}, { passive: true });

// refresh "now" and roll over at midnight
let lastDay = todayISO();
setInterval(() => { if (todayISO() !== lastDay) { if (cur === lastDay) cur = todayISO(); lastDay = todayISO(); } if (!$("#sheet").classList.contains("open")) render(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });

if (!localStorage.getItem(KEY)) { save(); setTimeout(() => { toast("👋 Welcome to Pulse"); setTimeout(sheetSettings, 900); }, 400); }
render();

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
