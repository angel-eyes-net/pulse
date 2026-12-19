(() => {
"use strict";

/* ================= State ================= */
const KEY = "pulse.v1";
const defaults = () => ({
  settings: { name: "", kcal: 2200, protein: 140, carbs: 240, fat: 70, water: 8, micros: {} },
  days: {}, tasks: [], customFoods: [], xp: 0, recent: [],
  slot: { coins: 0, spins: 3, lastDaily: null, best: 0, total: 0, earnedToday: 0, earnedDay: null }
});
let S;
try { S = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { S = {}; }
S = Object.assign(defaults(), S);
S.settings = Object.assign(defaults().settings, S.settings);
S.slot = Object.assign(defaults().slot, S.slot);
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

/* ================= Helpers ================= */
const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 10);
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayISO = () => iso(new Date());
const parseISO = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const r0 = n => Math.round(n), r1 = n => Math.round(n * 10) / 10;
const fmt = n => r0(n).toLocaleString("en-US");
const plural = (n, w, p = w + "s") => `${n} ${n === 1 ? w : p}`;
const day = (d = cur) => (S.days[d] ||= { meals: [], water: 0, workouts: [], events: [] });
const buzz = () => { try { navigator.vibrate && navigator.vibrate(10); } catch {} };
const fmtDate = (s, o) => parseISO(s).toLocaleDateString("en-GB", o);

let cur = todayISO();
let tab = "today";

/* ================= Derived data ================= */
const NUTR = ["kcal", "protein", "carbs", "fat", ...MICROS.map(m => m.key)];
function totals(d = cur) {
  const t = Object.fromEntries(NUTR.map(k => [k, 0]));
  for (const m of day(d).meals) for (const k of NUTR) t[k] += (m[k] || 0) * (m.qty || 1);
  return t;
}
const dv = m => S.settings.micros[m.key] ?? m.dv;
const tasksFor = d => S.tasks.filter(t => t.due === d || (!t.done && t.due && t.due < d && d === todayISO()));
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

/* ================= Rewards ================= */
function gainXP(n, label) {
  const before = level();
  S.xp = Math.max(0, S.xp + n); save();
  if (n > 0 && label) toast(`${icon("bolt", "sm")} +${n} XP · ${label}`);
  if (level() > before) setTimeout(() => { confetti(140); toast(`${icon("trophy", "sm")} Level ${level()} unlocked`); }, 700);
}
const SPIN_CAP = 12;
function refreshSpins() {
  const t = todayISO();
  if (S.slot.lastDaily !== t) { S.slot.spins = Math.min(S.slot.spins + 3, 30); S.slot.lastDaily = t; }
  if (S.slot.earnedDay !== t) { S.slot.earnedDay = t; S.slot.earnedToday = 0; }
  save();
}
function earnSpin() {
  refreshSpins();
  if (S.slot.earnedToday >= SPIN_CAP) return false;
  S.slot.earnedToday++; S.slot.spins++; save(); return true;
}

/* ================= UI primitives ================= */
let toastT;
function toast(html) {
  const el = $("#toast"); el.innerHTML = html; el.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 1800);
}
function openSheet(html, onMount) {
  const sh = $("#sheet");
  $("#sheetBody").innerHTML = `<div class="grab"></div>${html}`;
  sh.scrollTop = 0; sh.setAttribute("aria-hidden", "false");
  $("#backdrop").classList.add("open"); sh.classList.add("open");
  onMount && onMount($("#sheetBody"));
}
function closeSheet() {
  $("#sheet").classList.remove("open"); $("#sheet").setAttribute("aria-hidden", "true");
  $("#backdrop").classList.remove("open");
}
$("#backdrop").onclick = closeSheet;
const sheetIsOpen = () => $("#sheet").classList.contains("open");

/* Components (one definition each, reused everywhere) */
const badge = (ic, color) => `<span class="badge ${color}">${icon(ic)}</span>`;
const emptyState = (ic, text) => `<div class="empty">${icon(ic)}<p>${text}</p></div>`;
const sectionTitle = (text, extra = "") => `<h2 class="section-title"><span>${text}</span>${extra}</h2>`;
function itemRow({ act, time, ic, color, title, sub, cls = "", action }) {
  const main = `<button class="item ${cls}" type="button" data-act="${act}">
      ${time != null ? `<span class="time num">${esc(time)}</span>` : ""}
      ${ic ? badge(ic, color) : ""}
      <span class="grow"><span class="t" style="display:block">${esc(title)}</span>${sub ? `<span class="s" style="display:block">${sub}</span>` : ""}</span>
    </button>`;
  return `<li>${action ? `<div class="row-split">${main}${action}</div>` : main}</li>`;
}
const rowAction = (act, ic, label) => `<button class="row-action" type="button" data-act="${act}" aria-label="${label}">${icon(ic, "sm")}</button>`;
const bar = (pct, color) => `<div class="bar ${color}"><span style="width:${Math.min(100, Math.max(0, pct * 100))}%"></span></div>`;

const ringPrev = {};
function ring(key, pct, color, val, label, act) {
  const R = 28, C = 2 * Math.PI * R, p = Math.max(0, Math.min(1, pct));
  const from = ringPrev[key] ?? 0; ringPrev[key] = p;
  return `<button class="ring" type="button" data-act="${act}" aria-label="${label}: ${val}">
    <span class="ring-wrap"><svg viewBox="0 0 64 64" aria-hidden="true">
      <circle class="track" cx="32" cy="32" r="${R}"/>
      <circle class="ring-bar" cx="32" cy="32" r="${R}" stroke="var(${color})" stroke-dasharray="${C}"
        style="stroke-dashoffset:${C * (1 - from)}" data-off="${C * (1 - p)}"/>
    </svg><span class="ring-val num">${val}</span></span>
    <span class="ring-label">${label}</span></button>`;
}
function animateRings() {
  requestAnimationFrame(() => requestAnimationFrame(() =>
    document.querySelectorAll(".ring .ring-bar").forEach(c => (c.style.strokeDashoffset = c.dataset.off))));
}

/* ================= Header ================= */
const TABS = [["today", "Today", "today"], ["timeline", "Timeline", "timeline"], ["food", "Fuel", "fuel"], ["tasks", "Tasks", "tasks"], ["spin", "Spin", "slot"]];
function header() {
  const isToday = cur === todayISO();
  $("#dateLabel").textContent = fmtDate(cur, { weekday: "long", day: "numeric", month: "long" });
  const h = new Date().getHours();
  const part = h < 5 ? "Late night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  $("#greeting").textContent = isToday ? `${part}${S.settings.name ? ", " + S.settings.name : ""}` :
    cur === addDays(todayISO(), 1) ? "Tomorrow" : cur === addDays(todayISO(), -1) ? "Yesterday" : cur < todayISO() ? "Looking back" : "Looking ahead";
  const st = streak();
  const sb = $("#streakBtn");
  sb.innerHTML = `${icon("flame")}<span class="num">${st}</span>`;
  sb.classList.toggle("on", st > 0);

  // week strip (Mon–Sun containing the selected day)
  const sel = parseISO(cur), mon = addDays(cur, -((sel.getDay() + 6) % 7));
  $("#week").innerHTML = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(mon, i);
    const cls = [d === cur && "selected", d === todayISO() && "today", activeDay(d) && "active"].filter(Boolean).join(" ");
    return `<button class="day-btn ${cls}" type="button" data-day="${d}" aria-label="${fmtDate(d, { weekday: "long", day: "numeric", month: "long" })}" ${d === cur ? 'aria-current="date"' : ""}>
      <span class="d">${fmtDate(d, { weekday: "narrow" })}</span><span class="n num">${parseISO(d).getDate()}</span><span class="dot"></span></button>`;
  }).join("");

  $("#tabs").innerHTML = TABS.map(([id, label, ic]) => `<li><button class="tab" type="button" data-tab="${id}" ${tab === id ? 'aria-current="page"' : ""}>
    ${icon(ic)}<span>${label}${id === "spin" && S.slot.spins ? ` <span class="num" style="color:var(--yellow)">${S.slot.spins}</span>` : ""}</span></button></li>`).join("");
}

/* ================= Brief ================= */
function brief() {
  const d = day(), t = totals(), isToday = cur === todayISO(), now = nowHM();
  const appts = d.events.filter(e => e.kind !== "reminder"), rems = d.events.filter(e => e.kind === "reminder");
  const open = tasksFor(cur).filter(x => !x.done);
  const load = appts.length >= 4 ? ["Heavy day", "--red"] : appts.length >= 2 ? ["Normal day", "--orange"] : ["Open day", "--green"];
  const wd = fmtDate(cur, { weekday: "long" });
  const head = !appts.length && !open.length ? `Nothing booked this ${wd}. Your time.` :
    `${plural(appts.length, "appointment")} and ${plural(open.length, "thing")} to do.`;
  const li = (ic, color, html) => `<li><span class="${color}">${icon(ic)}</span><span>${html}</span></li>`;
  const lines = [];
  const next = isToday ? appts.find(e => e.allDay || (e.end || e.start || "99") > now) : appts[0];
  if (next) lines.push(li("pin", "c-indigo", `<strong>${esc(next.title)}</strong> ${next.allDay ? "all day" : "at " + esc(next.start)}${next.location ? ", " + esc(next.location) : ""}`));
  const top = open.find(x => x.prio === "high") || open[0];
  if (top) lines.push(li("target", "c-green", `Focus: <strong>${esc(top.title)}</strong>${top.due && top.due < cur ? ' <span class="c-red">overdue</span>' : ""}`));
  if (rems.length) lines.push(li("bell", "c-yellow", rems.slice(0, 3).map(r => esc(r.title)).join(", ") + (rems.length > 3 ? ` +${rems.length - 3}` : "")));
  const left = S.settings.kcal - t.kcal;
  lines.push(li("flame", "c-orange", left >= 0 ? `<strong class="num">${fmt(left)} kcal</strong> left, <strong class="num">${fmt(Math.max(0, S.settings.protein - t.protein))} g</strong> protein to go` : `<strong class="num">${fmt(-left)} kcal</strong> over target`));
  const low = MICROS.filter(m => !m.limit).map(m => [m, t[m.key] / dv(m)]).sort((a, b) => a[1] - b[1])[0];
  if (d.meals.length && low && low[1] < 0.5) lines.push(li("leaf", "c-green", `Low on <strong>${low[0].label}</strong> so far (${r0(low[1] * 100)}%)`));
  if (d.water < S.settings.water) lines.push(li("droplet", "c-teal", `${plural(S.settings.water - d.water, "glass", "glasses")} of water to go`));
  return `<article class="card">
    <p class="load"><i style="background:var(${load[1]})"></i>${load[0]}</p>
    <h2 class="brief-head">${head}</h2>
    <ul class="brief-list">${lines.join("")}</ul></article>`;
}

/* ================= Views ================= */
function viewToday() {
  const d = day(), t = totals(), tasks = tasksFor(cur), doneN = tasks.filter(x => x.done).length;
  const L = level(), lo = levelXP(L), hi = levelXP(L + 1);
  const items = timelineItems();
  const upcoming = (cur === todayISO() ? items.filter(i => i.kind === "task" ? !i.done : i.allDay || i.sort >= nowHM()) : items).slice(0, 4);
  return `<div class="stack" style="margin-top:var(--s5)">
    ${brief()}
    <section class="card" aria-label="Daily rings"><div class="rings">
      ${ring("kcal", t.kcal / S.settings.kcal, "--orange", fmt(t.kcal), "kcal", "go:food")}
      ${ring("protein", t.protein / S.settings.protein, "--pink", r0(t.protein) + "g", "Protein", "go:food")}
      ${ring("water", d.water / S.settings.water, "--teal", `${d.water}/${S.settings.water}`, "Water", "water")}
      ${ring("tasks", tasks.length ? doneN / tasks.length : 0, "--green", `${doneN}/${tasks.length}`, "Tasks", "go:tasks")}
    </div></section>
    <div class="quick">
      ${[["water", "droplet", "Water"], ["meal", "meal", "Meal"], ["task", "tasks", "Task"], ["workout", "dumbbell", "Workout"]]
        .map(([a, ic, l]) => `<button class="quick-btn" type="button" data-act="${a}">${icon(ic)}${l}</button>`).join("")}
    </div>
    <section class="card">
      <div class="row between" style="align-items:flex-end">
        <div><p class="eyebrow">Level</p><p class="level-num num" style="margin-top:var(--s1)">${L}</p></div>
        <p class="small muted num" style="text-align:right">${fmt(S.xp)} XP<br>${fmt(hi - S.xp)} to level ${L + 1}</p>
      </div>
      <div class="progress" style="margin-top:var(--s3)"><span style="width:${((S.xp - lo) / (hi - lo)) * 100}%"></span></div>
    </section>
  </div>
  <section class="section">
    ${sectionTitle("Up next", `<button class="text-btn" type="button" data-act="go:timeline">See all</button>`)}
    ${upcoming.length ? `<ul class="list">${upcoming.map(timelineRow).join("")}</ul>` :
      `<div class="card">${emptyState("sun", "Nothing coming up. Add something, or import your calendar in Settings.")}</div>`}
  </section>`;
}

function timelineItems() {
  const d = day(), items = [];
  for (const e of d.events) {
    const rem = e.kind === "reminder";
    items.push({ kind: rem ? "reminder" : "event", sort: e.allDay ? "00:00" : e.start || "00:00", allDay: e.allDay, time: e.allDay ? "All day" : e.start, ic: rem ? "bell" : "calendar", color: rem ? "c-yellow" : "c-indigo", title: e.title, sub: [e.end && !e.allDay ? `Until ${esc(e.end)}` : "", esc(e.location)].filter(Boolean).join(" · "), act: `open:event:${e.id}` });
  }
  for (const m of d.meals) items.push({ kind: "meal", sort: m.time, time: m.time, ic: "meal", color: "c-orange", title: m.name, sub: `<span class="num">${fmt(m.kcal * m.qty)} kcal · ${r0(m.protein * m.qty)}P ${r0(m.carbs * m.qty)}C ${r0(m.fat * m.qty)}F</span>`, act: `open:meal:${m.id}` });
  for (const w of d.workouts) items.push({ kind: "workout", sort: w.time, time: w.time, ic: "dumbbell", color: "c-pink", title: w.name, sub: `${w.min} min`, act: `open:workout:${w.id}` });
  for (const t of tasksFor(cur)) items.push({ kind: "task", sort: t.time || "23:59", time: t.time || "", ic: "tasks", color: t.done ? "c-green" : "", title: t.title, sub: t.due < cur ? '<span class="c-red">Overdue</span>' : t.prio === "high" ? "High priority" : "Task", act: `toggle:${t.id}`, done: t.done });
  return items.sort((a, b) => a.sort.localeCompare(b.sort));
}
function timelineRow(i) {
  const past = cur < todayISO() || (cur === todayISO() && i.kind !== "task" && !i.allDay && i.sort < nowHM());
  return itemRow({ act: i.act, time: i.time, ic: i.done ? "check" : i.ic, color: i.color, title: i.title, sub: i.sub, cls: [past && "past", i.done && "done"].filter(Boolean).join(" ") });
}
function viewTimeline() {
  const items = timelineItems(), now = nowHM(), d = day();
  let rows = "", placed = cur !== todayISO();
  for (const i of items) {
    if (!placed && !i.allDay && i.kind !== "task" && i.sort > now) { rows += `<li class="now num" aria-label="Now">${now}</li>`; placed = true; }
    rows += timelineRow(i);
  }
  if (!placed && items.length) rows += `<li class="now num">${now}</li>`;
  return `<div class="stack" style="margin-top:var(--s5)">
    <section class="card row between">
      <div><p class="eyebrow">Water</p><p class="level-num num" style="margin-top:var(--s1)">${d.water}<span class="muted small"> / ${S.settings.water} glasses</span></p></div>
      <button class="icon-btn primary" type="button" data-act="water" aria-label="Add a glass of water">${icon("plus")}</button>
    </section>
    ${items.length ? `<ul class="list">${rows}</ul>` : `<div class="card">${emptyState("calendar", "An empty day. Use the + button to add a meal, task or event.")}</div>`}
  </div>`;
}

function viewFood() {
  const t = totals(), s = S.settings, d = day();
  const macro = (label, v, goal, color) => `<div class="macro"><div class="macro-head"><span>${label}</span><span class="muted num">${fmt(v)} / ${fmt(goal)} g</span></div>${bar(v / goal, color)}</div>`;
  const micros = MICROS.map(m => {
    const v = t[m.key], g = dv(m), p = v / g;
    const color = m.limit ? (p > 1 ? "c-red" : "c-yellow") : p >= 1 ? "c-green" : "c-teal";
    return `<li class="micro"><p class="n">${m.label}${m.limit ? " (limit)" : ""}</p><p class="v num">${r1(v)} <small>/ ${g} ${m.unit}</small></p>${bar(p, color)}</li>`;
  }).join("");
  const meals = d.meals.slice().sort((a, b) => a.time.localeCompare(b.time));
  return `<div class="stack" style="margin-top:var(--s5)">
    <section class="card">
      <div class="row between" style="align-items:flex-end">
        <div><p class="eyebrow">Eaten</p><p class="big-stat num" style="margin-top:var(--s1)">${fmt(t.kcal)}</p></div>
        <div style="text-align:right"><p class="eyebrow">${t.kcal <= s.kcal ? "Left" : "Over"}</p><p class="big-stat num ${t.kcal <= s.kcal ? "c-orange" : "c-red"}" style="margin-top:var(--s1)">${fmt(Math.abs(s.kcal - t.kcal))}</p></div>
      </div>
      <div class="progress" style="margin:var(--s3) 0 var(--s5)"><span style="width:${Math.min(100, (t.kcal / s.kcal) * 100)}%;background:var(--orange)"></span></div>
      ${macro("Protein", t.protein, s.protein, "c-pink")}
      ${macro("Carbs", t.carbs, s.carbs, "c-indigo")}
      ${macro("Fat", t.fat, s.fat, "c-yellow")}
    </section>
  </div>
  <section class="section">${sectionTitle("Micronutrients", '<span class="small" style="font-weight:500">% of daily value</span>')}<ul class="micro-grid">${micros}</ul></section>
  <section class="section">${sectionTitle("Meals", `<button class="text-btn" type="button" data-act="meal">Log food</button>`)}
    ${meals.length ? `<ul class="list">${meals.map(m => itemRow({ act: `open:meal:${m.id}`, time: m.time, title: m.name + (m.qty !== 1 ? ` ×${m.qty}` : ""), sub: `<span class="num">${fmt(m.kcal * m.qty)} kcal · ${r0(m.protein * m.qty)}P ${r0(m.carbs * m.qty)}C ${r0(m.fat * m.qty)}F</span>`, action: rowAction(`del:meal:${m.id}`, "x", "Delete meal") })).join("")}</ul>`
      : `<div class="card">${emptyState("meal", "No meals logged yet.")}<button class="btn" type="button" data-act="meal">Log food</button></div>`}
    <p class="small muted" style="margin-top:var(--s3)">Food values are approximate (typical USDA values). Targets are FDA Daily Values; change them in Settings.</p>
  </section>`;
}

const prioN = t => ({ high: 0, med: 1, low: 2 }[t.prio] ?? 2);
const PRIO = { high: ["High", "c-red"], med: ["Medium", "c-yellow"], low: ["Low", "muted"] };
function dueLabel(d) {
  const t = todayISO();
  if (d === t) return "Today";
  if (d === addDays(t, 1)) return "Tomorrow";
  if (d < t) return `<span class="c-red">Overdue, ${fmtDate(d, { day: "numeric", month: "short" })}</span>`;
  return fmtDate(d, { weekday: "short", day: "numeric", month: "short" });
}
function taskRow(t) {
  const [pl, pc] = PRIO[t.prio] || PRIO.low;
  return `<li><div class="row-split">
    <button class="row-action" type="button" data-act="toggle:${t.id}" aria-label="${t.done ? "Mark not done" : "Mark done"}" style="width:56px"><span class="check ${t.done ? "on" : ""}">${icon("check")}</span></button>
    <button class="item ${t.done ? "done" : ""}" type="button" data-act="open:task:${t.id}" style="padding-left:0">
      <span class="grow"><span class="t" style="display:block">${esc(t.title)}</span>
      <span class="s" style="display:block">${t.due ? dueLabel(t.due) : "Someday"}${t.time ? " · " + t.time : ""} · <span class="${pc}">${pl}</span></span></span>
    </button></div></li>`;
}
function viewTasks() {
  const open = S.tasks.filter(t => !t.done).sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999") || prioN(a) - prioN(b));
  const done = S.tasks.filter(t => t.done).sort((a, b) => (b.doneAt || "").localeCompare(a.doneAt || "")).slice(0, 15);
  return `<section class="section" style="margin-top:var(--s5)">
    ${sectionTitle(`${open.length} open`, `<button class="text-btn" type="button" data-act="task">New task</button>`)}
    ${open.length ? `<ul class="list">${open.map(taskRow).join("")}</ul>` : `<div class="card">${emptyState("inbox", "Inbox zero. Nicely done.")}</div>`}
  </section>
  ${done.length ? `<section class="section">${sectionTitle("Recently done")}<ul class="list">${done.map(taskRow).join("")}</ul></section>` : ""}`;
}

/* ================= Slot machine ================= */
const SYM_KEYS = Object.keys(SLOT_SYMBOLS);
const WEIGHTED = SYM_KEYS.flatMap(k => Array(SLOT_SYMBOLS[k].weight).fill(k));
const randSym = () => WEIGHTED[Math.floor(Math.random() * WEIGHTED.length)];
let reelState = [randSym(), randSym(), randSym()], spinning = false;
const SYM_H = 112;

function payout(r) {
  if (r[0] === r[1] && r[1] === r[2]) return { coins: SLOT_SYMBOLS[r[0]].pay, kind: "three", sym: r[0] };
  const cherries = r.filter(x => x === "cherry").length;
  if (cherries === 2) return { coins: 5, kind: "two", sym: "cherry" };
  if (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) return { coins: 2, kind: "two" };
  return { coins: 0 };
}
function viewSpin() {
  refreshSpins();
  const sl = S.slot;
  return `<div class="stack" style="margin-top:var(--s5)">
    <section class="card slot-stats">
      <div><p class="v num c-yellow" id="spinsLeft">${sl.spins}</p><p class="l">Spins</p></div>
      <div><p class="v num" id="coinCount">${fmt(sl.coins)}</p><p class="l">Coins</p></div>
      <div><p class="v num" id="bestWin">${fmt(sl.best)}</p><p class="l">Best win</p></div>
    </section>
    <section class="machine" aria-label="Slot machine">
      <div class="reels">${reelState.map((s, i) => `<div class="reel" id="reel${i}"><div class="strip"><div class="sym">${slotSvg(s)}</div></div></div>`).join("")}</div>
      <p class="payline-result" id="result" role="status">${sl.spins ? "Good luck." : "Out of spins. Log something to earn more."}</p>
      <button class="btn spin-btn" type="button" id="spinBtn" data-act="spin" ${sl.spins ? "" : "disabled"}>Spin</button>
    </section>
  </div>
  <section class="section">${sectionTitle("Earn spins")}
    <ul class="list earn">
      <li><span>Every day</span><strong>+3</strong></li>
      <li><span>Log a meal or workout</span><strong>+1</strong></li>
      <li><span>Finish a task</span><strong>+1</strong></li>
      <li><span>Hit your water or protein goal</span><strong>+1</strong></li>
    </ul>
    <p class="small muted" style="margin-top:var(--s2)">Earned today: <span class="num">${sl.earnedToday}/${SPIN_CAP}</span>. Coins also give you XP.</p>
  </section>
  <section class="section">${sectionTitle("Payouts")}
    <ul class="list paytable">
      ${SYM_KEYS.map(k => `<li><span class="syms">${slotSvg(k).repeat(3)}</span><strong class="num">${SLOT_SYMBOLS[k].pay}</strong></li>`).join("")}
      <li><span class="syms">${slotSvg("cherry").repeat(2)}</span><strong class="num">5</strong></li>
      <li><span class="muted small">Any pair</span><strong class="num">2</strong></li>
    </ul>
    <p class="small muted" style="margin-top:var(--s3)">Just for fun. No real money, nothing to buy.</p>
  </section>`;
}
function spin() {
  refreshSpins();
  if (spinning || S.slot.spins <= 0) return;
  spinning = true; S.slot.spins--; S.slot.total++; save(); buzz();
  $("#spinBtn").disabled = true; $("#spinsLeft").textContent = S.slot.spins; header();
  const res = $("#result"); res.textContent = ""; res.classList.remove("win");
  const finals = [randSym(), randSym(), randSym()];
  const durs = [1100, 1500, 1900];
  finals.forEach((f, i) => {
    const reel = $("#reel" + i); reel.classList.remove("win");
    const n = 18 + i * 6;
    const seq = [reelState[i], ...Array.from({ length: n - 1 }, randSym), f];
    const strip = reel.querySelector(".strip");
    strip.style.transition = "none"; strip.style.transform = "translateY(0)";
    strip.innerHTML = seq.map(s => `<div class="sym">${slotSvg(s)}</div>`).join("");
    strip.getBoundingClientRect();
    strip.style.transition = `transform ${durs[i]}ms cubic-bezier(.15,.85,.25,1.02)`;
    strip.style.transform = `translateY(-${n * SYM_H}px)`;
    setTimeout(buzz, durs[i]);
  });
  setTimeout(() => {
    reelState = finals;
    finals.forEach((f, i) => { const st = $("#reel" + i + " .strip"); st.style.transition = "none"; st.style.transform = "none"; st.innerHTML = `<div class="sym">${slotSvg(f)}</div>`; });
    const p = payout(finals);
    if (p.coins) {
      S.slot.coins += p.coins; S.slot.best = Math.max(S.slot.best, p.coins); save();
      finals.forEach((f, i) => { if (p.kind === "three" || (p.sym ? f === p.sym : finals.filter(x => x === f).length > 1)) $("#reel" + i).classList.add("win"); });
      res.classList.add("win");
      res.textContent = p.kind === "three" ? (p.sym === "seven" ? `Jackpot. +${p.coins} coins` : `Three of a kind. +${p.coins} coins`) : `Pair. +${p.coins} coins`;
      if (p.coins >= 20) confetti(p.coins >= 100 ? 220 : 110);
      gainXP(Math.ceil(p.coins / 2));
    } else res.textContent = S.slot.spins ? "No luck. Again?" : "Out of spins. Log something to earn more.";
    spinning = false;
    header();
    $("#coinCount").textContent = fmt(S.slot.coins); $("#bestWin").textContent = fmt(S.slot.best);
    $("#spinBtn").disabled = !S.slot.spins;
  }, durs[2] + 80);
}

/* ================= Render ================= */
function render() {
  header();
  $("#view").innerHTML = { today: viewToday, timeline: viewTimeline, food: viewFood, tasks: viewTasks, spin: viewSpin }[tab]();
  animateRings();
}
function setTab(t) { if (spinning) return; tab = t; window.scrollTo({ top: 0 }); render(); }

/* ================= Actions ================= */
function addWater() {
  const d = day(); d.water++; save(); buzz();
  if (d.water === S.settings.water) { confetti(120); const s = earnSpin(); gainXP(15, s ? "Water goal, +1 spin" : "Water goal"); }
  else gainXP(3);
  render();
}
function toggleTask(id) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  t.done = !t.done; t.doneAt = t.done ? todayISO() : null; buzz();
  const xp = t.prio === "high" ? 30 : 20;
  if (t.done) {
    let spun = false;
    if (!t.spun) { spun = earnSpin(); t.spun = true; }
    save(); gainXP(xp, spun ? "Task done, +1 spin" : "Task done");
    const due = tasksFor(cur);
    if (due.length && due.every(x => x.done)) setTimeout(() => { confetti(180); toast(`${icon("trophy", "sm")} Every task done today`); }, 500);
  } else { save(); gainXP(-xp); }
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

/* ================= Sheets ================= */
function sheetAdd() {
  const opts = [["meal", "meal", "Food"], ["water", "droplet", "Water"], ["task", "tasks", "Task"], ["event", "calendar", "Event"], ["reminder", "bell", "Reminder"], ["workout", "dumbbell", "Workout"]];
  openSheet(`<h2 class="sheet-title">Add to ${cur === todayISO() ? "today" : fmtDate(cur, { weekday: "long" })}</h2>
    <div class="add-grid">${opts.map(([a, ic, l]) => `<button class="quick-btn" type="button" data-act="${a}">${icon(ic)}${l}</button>`).join("")}</div>`);
}

const foodSub = f => `<span class="num">${esc(f.serving)} · ${r0(f.protein)}P ${r0(f.carbs)}C ${r0(f.fat)}F</span>`;
function sheetMeal() {
  const all = () => [...S.customFoods, ...FOOD_DB];
  openSheet(`<h2 class="sheet-title">Log food</h2>
    <div class="seg" role="group"><button type="button" data-seg="search" aria-pressed="true">Search</button><button type="button" data-seg="custom" aria-pressed="false">Custom</button></div>
    <div id="segBody"></div>`, sh => {
    const body = sh.querySelector("#segBody");
    const search = () => {
      body.innerHTML = `<label class="field"><input id="q" type="search" placeholder="Search foods" autocomplete="off" aria-label="Search foods"></label><ul class="food-results" id="res"></ul>`;
      const res = body.querySelector("#res"), q = body.querySelector("#q");
      const draw = () => {
        const s = q.value.trim().toLowerCase(), list = all();
        let shown;
        if (!s) { const rec = S.recent.map(n => list.find(f => f.name === n)).filter(Boolean); shown = [...rec, ...list.filter(f => !rec.includes(f))]; }
        else shown = list.filter(f => f.name.toLowerCase().includes(s));
        res.innerHTML = shown.length ? shown.slice(0, 60).map(f => `<li><button class="item" type="button" data-pick="${list.indexOf(f)}">
            <span class="grow"><span class="t" style="display:block">${esc(f.name)}</span><span class="s" style="display:block">${foodSub(f)}</span></span>
            <span class="kcal num">${fmt(f.kcal)} <small class="muted">kcal</small></span></button></li>`).join("")
          : `<li>${emptyState("meal", "No match. Try the Custom tab.")}</li>`;
      };
      q.oninput = draw; draw();
      res.onclick = e => { const r = e.target.closest("[data-pick]"); if (r) sheetPortion(all()[+r.dataset.pick]); };
    };
    const num = (id, label) => `<label class="field"><span>${label}</span><input id="${id}" type="number" inputmode="decimal"></label>`;
    const custom = () => {
      body.innerHTML = `<label class="field"><span>Name</span><input id="cn" placeholder="e.g. Lasagne"></label>
        <div class="grid2">${num("ck", "Calories")}${num("cp", "Protein (g)")}</div>
        <div class="grid2">${num("cc", "Carbs (g)")}${num("cf", "Fat (g)")}</div>
        <details><summary>Micronutrients (optional)</summary><div class="grid2" style="margin-top:var(--s2)">
          ${MICROS.map(m => `<label class="field"><span>${m.label} (${m.unit})</span><input data-mic="${m.key}" type="number" inputmode="decimal"></label>`).join("")}</div></details>
        <label class="check-label"><input type="checkbox" id="csave" checked> Save to my foods</label>
        <button class="btn" type="button" id="cgo">Add</button>`;
      body.querySelector("#cgo").onclick = () => {
        const n = body.querySelector("#cn").value.trim(); if (!n) return toast("Give it a name");
        const v = id => +body.querySelector("#" + id).value || 0;
        const f = { name: n, serving: "1 serving", kcal: v("ck"), protein: v("cp"), carbs: v("cc"), fat: v("cf") };
        body.querySelectorAll("[data-mic]").forEach(i => (f[i.dataset.mic] = +i.value || 0));
        if (body.querySelector("#csave").checked) S.customFoods = [f, ...S.customFoods.filter(x => x.name !== n)];
        logFood(f, 1, nowHM());
      };
    };
    sh.querySelectorAll("[data-seg]").forEach(b => b.onclick = () => {
      sh.querySelectorAll("[data-seg]").forEach(x => x.setAttribute("aria-pressed", x === b));
      b.dataset.seg === "search" ? search() : custom();
    });
    search();
  });
}
function sheetPortion(f) {
  openSheet(`<h2 class="sheet-title">${esc(f.name)}</h2><p class="note">${esc(f.serving)} per serving</p>
    <div class="grid2"><label class="field"><span>Servings</span><input id="pq" type="number" inputmode="decimal" value="1" step="0.25"></label>
    <label class="field"><span>Time</span><input id="pt" type="time" value="${nowHM()}"></label></div>
    <div class="preview row between" id="pv"></div><button class="btn" type="button" id="pgo">Log it</button>`, sh => {
    const q = sh.querySelector("#pq"), pv = sh.querySelector("#pv");
    const draw = () => { const k = +q.value || 0; pv.innerHTML = `<strong class="num kcal">${fmt(f.kcal * k)} kcal</strong><span class="muted num">${r0(f.protein * k)}P · ${r0(f.carbs * k)}C · ${r0(f.fat * k)}F</span>`; };
    q.oninput = draw; draw();
    sh.querySelector("#pgo").onclick = () => logFood(f, +q.value || 1, sh.querySelector("#pt").value || nowHM());
  });
}
function logFood(f, qty, time) {
  const before = totals().protein;
  const m = { id: uid(), time, qty, name: f.name, serving: f.serving };
  for (const k of NUTR) m[k] = f[k] || 0;
  day().meals.push(m);
  S.recent = [f.name, ...S.recent.filter(n => n !== f.name)].slice(0, 8);
  const spun = earnSpin();
  save(); closeSheet(); buzz();
  gainXP(10, spun ? "Meal logged, +1 spin" : "Meal logged");
  if (before < S.settings.protein && totals().protein >= S.settings.protein) {
    earnSpin(); setTimeout(() => { confetti(120); toast(`${icon("trophy", "sm")} Protein goal hit, +1 spin`); }, 600);
  }
  render();
}

function segPicker(name, options, current) {
  return `<div class="seg" role="group" aria-label="${name}">${options.map(([v, l]) => `<button type="button" data-${name}="${v}" aria-pressed="${current === v}">${l}</button>`).join("")}</div>`;
}
function bindSeg(sh, name, cb) {
  sh.querySelectorAll(`[data-${name}]`).forEach(b => b.onclick = () => {
    sh.querySelectorAll(`[data-${name}]`).forEach(x => x.setAttribute("aria-pressed", x === b)); cb(b.dataset[name]);
  });
}

function sheetTask(t) {
  const isNew = !t; t = t || { title: "", due: cur, time: "", prio: "med" };
  openSheet(`<h2 class="sheet-title">${isNew ? "New task" : "Edit task"}</h2>
    <label class="field"><input id="tt" placeholder="What needs doing?" value="${esc(t.title)}" aria-label="Task"></label>
    <div class="grid2"><label class="field"><span>Due</span><input id="td" type="date" value="${t.due || ""}"></label>
    <label class="field"><span>Time</span><input id="tm" type="time" value="${t.time || ""}"></label></div>
    <div class="field"><span>Priority</span>${segPicker("p", [["low", "Low"], ["med", "Medium"], ["high", "High"]], t.prio)}</div>
    <button class="btn" type="button" id="tgo">${isNew ? "Add task" : "Save"}</button>
    ${isNew ? "" : `<button class="btn danger" type="button" id="tdel">Delete task</button>`}`, sh => {
    let prio = t.prio; bindSeg(sh, "p", v => (prio = v));
    sh.querySelector("#tgo").onclick = () => {
      const title = sh.querySelector("#tt").value.trim(); if (!title) return toast("Type a task first");
      const upd = { title, due: sh.querySelector("#td").value || null, time: sh.querySelector("#tm").value || "", prio };
      if (isNew) S.tasks.push({ id: uid(), done: false, ...upd }); else Object.assign(t, upd);
      save(); closeSheet(); render();
    };
    sh.querySelector("#tdel") && (sh.querySelector("#tdel").onclick = () => { closeSheet(); del("task", t.id); });
    if (isNew) setTimeout(() => sh.querySelector("#tt").focus(), 350);
  });
}

function sheetEvent(kind, e) {
  const isNew = !e, rem = kind === "reminder";
  e = e || { title: "", start: nowHM().slice(0, 3) + "00", end: "", location: "", kind };
  openSheet(`<h2 class="sheet-title">${isNew ? (rem ? "New reminder" : "New event") : rem ? "Reminder" : "Event"}</h2>
    <label class="field"><input id="et" placeholder="${rem ? "Remind me to…" : "Class, meeting, plans…"}" value="${esc(e.title)}" aria-label="Title"></label>
    <div class="grid2"><label class="field"><span>${rem ? "Time" : "Start"}</span><input id="es" type="time" value="${e.start || ""}"></label>
    ${rem ? "" : `<label class="field"><span>End</span><input id="ee" type="time" value="${e.end || ""}"></label>`}</div>
    ${rem ? "" : `<label class="field"><span>Location</span><input id="el" value="${esc(e.location || "")}"></label>`}
    <button class="btn" type="button" id="ego">${isNew ? "Add" : "Save"}</button>
    ${isNew ? "" : `<button class="btn danger" type="button" id="edel">Delete</button>`}`, sh => {
    sh.querySelector("#ego").onclick = () => {
      const title = sh.querySelector("#et").value.trim(); if (!title) return toast("Add a title");
      const start = sh.querySelector("#es").value;
      const upd = { title, start, end: sh.querySelector("#ee")?.value || "", location: sh.querySelector("#el")?.value || "", kind, allDay: !start };
      if (isNew) day().events.push({ id: uid(), ...upd }); else Object.assign(e, upd);
      save(); closeSheet(); render();
    };
    sh.querySelector("#edel") && (sh.querySelector("#edel").onclick = () => { closeSheet(); del("event", e.id); });
  });
}

function sheetWorkout() {
  const kinds = ["Gym", "Run", "Cycle", "Yoga", "Sport", "Walk"];
  openSheet(`<h2 class="sheet-title">Log workout</h2>
    <div class="chips" role="group" aria-label="Type">${kinds.map((k, i) => `<button class="chip" type="button" data-w="${k}" aria-pressed="${i === 0}">${k}</button>`).join("")}</div>
    <div class="grid2"><label class="field"><span>Minutes</span><input id="wm" type="number" inputmode="numeric" value="45"></label>
    <label class="field"><span>Time</span><input id="wt" type="time" value="${nowHM()}"></label></div>
    <button class="btn" type="button" id="wgo">Log workout</button>`, sh => {
    let name = kinds[0]; bindSeg(sh, "w", v => (name = v));
    sh.querySelector("#wgo").onclick = () => {
      day().workouts.push({ id: uid(), name, min: +sh.querySelector("#wm").value || 30, time: sh.querySelector("#wt").value || nowHM() });
      const spun = earnSpin(); save(); closeSheet(); confetti(80); gainXP(25, spun ? "Workout, +1 spin" : "Workout"); render();
    };
  });
}

function openItem(type, id) {
  const d = day();
  if (type === "task") { const t = S.tasks.find(x => x.id === id); if (t) sheetTask(t); return; }
  if (type === "event") { const e = d.events.find(x => x.id === id); if (e) sheetEvent(e.kind === "reminder" ? "reminder" : "event", e); return; }
  const it = (type === "meal" ? d.meals : d.workouts).find(x => x.id === id); if (!it) return;
  openSheet(`<h2 class="sheet-title">${esc(it.name)}</h2>
    <p class="note num">${type === "meal" ? `${esc(it.serving || "")} ×${it.qty} · ${fmt(it.kcal * it.qty)} kcal` : `${it.min} min`} at ${esc(it.time)}</p>
    <button class="btn danger" type="button" id="xdel">Delete</button>`, sh => sh.querySelector("#xdel").onclick = () => { closeSheet(); del(type, id); });
}

/* ================= Settings & import ================= */
const BRIEF_PROMPT = `Make my Pulse import for the next 7 days: read my Google Calendar and Gmail, and give me ONE JSON block in this format, nothing else:
{"pulse":1,"events":[{"date":"YYYY-MM-DD","start":"HH:MM","end":"HH:MM","title":"...","location":"...","kind":"event or reminder","allDay":false}],"tasks":[{"title":"...","due":"YYYY-MM-DD","prio":"high|med|low"}]}
Use "reminder" for notes-to-self and "event" for real appointments. Put to-dos from emails that need action in tasks.`;

function sheetSettings() {
  const s = S.settings;
  const num = (id, label, v) => `<label class="field"><span>${label}</span><input id="${id}" type="number" inputmode="numeric" value="${v}"></label>`;
  openSheet(`<h2 class="sheet-title">Settings</h2>
    <label class="field"><span>Your name</span><input id="sn" value="${esc(s.name)}" placeholder="What should Pulse call you?"></label>
    <h3 class="sheet-section">Daily targets</h3>
    <div class="grid3">${num("sk", "Calories", s.kcal)}${num("sp", "Protein (g)", s.protein)}${num("sw", "Water (glasses)", s.water)}</div>
    <div class="grid2">${num("sc", "Carbs (g)", s.carbs)}${num("sf", "Fat (g)", s.fat)}</div>
    <details><summary>Micronutrient targets</summary><div class="grid2" style="margin-top:var(--s2)">
      ${MICROS.map(m => `<label class="field"><span>${m.label} (${m.unit})</span><input data-mt="${m.key}" type="number" value="${dv(m)}"></label>`).join("")}</div></details>
    <button class="btn" type="button" id="ssave" style="margin-top:var(--s3)">Save</button>

    <h3 class="sheet-section">Calendar and email</h3>
    <p class="note">Pulse keeps everything on this phone. To bring in your calendar and email to-dos, send Claude the request below and paste its reply here. You can also import an .ics calendar file.</p>
    <button class="btn secondary" type="button" id="copyPrompt">${icon("copy", "sm")}Copy request for Claude</button>
    <label class="field" style="margin-top:var(--s3)"><textarea id="imp" placeholder='Paste the {"pulse":1, …} block here' aria-label="Import"></textarea></label>
    <button class="btn" type="button" id="impGo">Import</button>
    <label class="btn secondary">Import .ics file<input id="ics" type="file" accept=".ics,text/calendar" hidden></label>

    <h3 class="sheet-section">Backup</h3>
    <div class="btn-row"><button class="btn secondary" type="button" id="exp">Export</button><label class="btn secondary">Restore<input id="rest" type="file" accept=".json,application/json" hidden></label></div>
    <button class="btn danger" type="button" id="wipe" style="margin-top:var(--s2)">Erase all data</button>`, sh => {
    sh.querySelector("#ssave").onclick = () => {
      s.name = sh.querySelector("#sn").value.trim();
      for (const [id, k] of [["sk", "kcal"], ["sp", "protein"], ["sw", "water"], ["sc", "carbs"], ["sf", "fat"]]) s[k] = +sh.querySelector("#" + id).value || s[k];
      sh.querySelectorAll("[data-mt]").forEach(i => { const v = +i.value; if (v) s.micros[i.dataset.mt] = v; });
      save(); closeSheet(); render(); toast(`${icon("check", "sm")} Saved`);
    };
    sh.querySelector("#copyPrompt").onclick = async () => {
      try { await navigator.clipboard.writeText(BRIEF_PROMPT); toast(`${icon("check", "sm")} Copied. Paste it to Claude`); }
      catch { sh.querySelector("#imp").value = BRIEF_PROMPT; toast("Copy it from the box below"); }
    };
    sh.querySelector("#impGo").onclick = () => {
      try {
        const m = sh.querySelector("#imp").value.match(/\{[\s\S]*\}/); if (!m) throw 0;
        const n = importPack(JSON.parse(m[0])); closeSheet(); render(); toast(`${icon("check", "sm")} Imported ${plural(n, "item")}`);
      } catch { toast("Couldn't read that. Paste the JSON block"); }
    };
    sh.querySelector("#ics").onchange = async ev => {
      const f = ev.target.files[0]; if (!f) return;
      const n = importPack({ events: parseICS(await f.text()) }); closeSheet(); render(); toast(`Imported ${plural(n, "event")}`);
    };
    sh.querySelector("#exp").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: "application/json" }));
      a.download = `pulse-backup-${todayISO()}.json`; a.click();
    };
    sh.querySelector("#rest").onchange = async ev => {
      const f = ev.target.files[0]; if (!f) return;
      try { S = Object.assign(defaults(), JSON.parse(await f.text())); S.slot = Object.assign(defaults().slot, S.slot); save(); closeSheet(); render(); toast("Restored"); }
      catch { toast("That isn't a Pulse backup"); }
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
  const lines = text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const out = []; let ev = null;
  const unesc = s => s.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1");
  const toDate = (val, params) => {
    const m = val.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/); if (!m) return null;
    if (!m[4] || /VALUE=DATE(?!-)/.test(params)) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: "", allDay: true };
    const d = m[7] ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])) : new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]);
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

/* ================= Confetti (milestones only) ================= */
const cv = $("#confetti"), cx = cv.getContext("2d");
let parts = [], raf = null;
function confetti(n = 80) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const dpr = window.devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cols = ["#ff9f0a", "#ff375f", "#64d2ff", "#30d158", "#ffd60a", "#5e5ce6"];
  for (let i = 0; i < n; i++) parts.push({ x: innerWidth / 2 + (Math.random() - .5) * 80, y: innerHeight * .4, vx: (Math.random() - .5) * 12, vy: -Math.random() * 13 - 4, r: Math.random() * 5 + 3, c: cols[i % cols.length], rot: Math.random() * 6, vr: (Math.random() - .5) * .3, life: 100 + Math.random() * 40 });
  if (!raf) tick();
}
function tick() {
  cx.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter(p => p.life-- > 0);
  for (const p of parts) {
    p.vy += .36; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
    cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.globalAlpha = Math.min(1, p.life / 30);
    cx.fillStyle = p.c; cx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); cx.restore();
  }
  raf = parts.length ? requestAnimationFrame(tick) : (cx.clearRect(0, 0, innerWidth, innerHeight), null);
}

/* ================= Events ================= */
document.addEventListener("click", e => {
  const dayBtn = e.target.closest("[data-day]"); if (dayBtn) { cur = dayBtn.dataset.day; buzz(); return render(); }
  const tabBtn = e.target.closest("[data-tab]"); if (tabBtn) { buzz(); return setTab(tabBtn.dataset.tab); }
  const a = e.target.closest("[data-act]"); if (!a) return;
  const [act, x, y] = a.dataset.act.split(":");
  switch (act) {
    case "water": closeSheet(); return addWater();
    case "meal": return sheetMeal();
    case "task": return sheetTask();
    case "event": case "reminder": return sheetEvent(act);
    case "workout": return sheetWorkout();
    case "go": return setTab(x);
    case "toggle": return toggleTask(x);
    case "open": return openItem(x, y);
    case "del": return del(x, y);
    case "spin": return spin();
  }
});
$("#addBtn").innerHTML = icon("plus");
$("#settingsBtn").innerHTML = icon("sliders");
$("#addBtn").onclick = () => { buzz(); sheetAdd(); };
$("#settingsBtn").onclick = sheetSettings;
$("#streakBtn").onclick = () => toast(streak() ? `${icon("flame", "sm")} ${streak()}-day streak. Keep it going` : "Log anything today to start a streak");

// swipe between days
let sx = null, sy = null;
$("#view").addEventListener("touchstart", e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
$("#view").addEventListener("touchend", e => {
  if (sx == null || tab === "spin") return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) { cur = addDays(cur, dx < 0 ? 1 : -1); render(); }
  sx = null;
}, { passive: true });

let lastDay = todayISO();
setInterval(() => {
  if (todayISO() !== lastDay) { if (cur === lastDay) cur = todayISO(); lastDay = todayISO(); }
  if (!sheetIsOpen() && !spinning) render();
}, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && !sheetIsOpen() && !spinning) render(); });

const firstRun = !localStorage.getItem(KEY);
refreshSpins();
render();
if (firstRun) setTimeout(sheetSettings, 500);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
