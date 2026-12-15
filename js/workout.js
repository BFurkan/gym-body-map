// Gym Body Map: workout page. Runs a day from your plan with set and rest timers,
// logs reps and weights, and keeps a history. Everything is saved in this browser (localStorage).
{
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LONG = {Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday'};
const K = {plan: 'gym-body-map-v1', sess: 'gym-body-map-session', hist: 'gym-body-map-history', unit: 'gym-body-map-unit', rest: 'gym-body-map-rest'};
const REST = {heavy: 120, moderate: 90, light: 60};   // default rest in seconds, by load
const SET_EST = 45;                                    // seconds per set, for the time estimate only

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const get = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v) } catch (e) { return d } };
const put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} };
const fmt = ms => { const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}` };
const mins = s => s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`;
const today = () => DAYS[(new Date().getDay() + 6) % 7];

// Exercise lookups
const find = name => { for (const k in M) { const e = M[k].ex.find(x => x[0] === name); if (e) return e } return null };
const loadOf = name => { const e = find(name); return e ? e[3] : 'moderate' };
const thumb = name => { const x = INFO[name]; return x && x.img.length ? x.img[0] : '' };
// "4 × 6–10" -> 4 sets, target "6–10". "4 × 5, then 1 × max" -> 5 sets. "3 × 30–60 s" -> timed.
const parse = str => {
  const s = String(str || ''), n = [...s.matchAll(/(\d+)\s*×/g)].reduce((a, m) => a + +m[1], 0) || 3;
  const target = s.includes('×') ? s.slice(s.indexOf('×') + 1).trim() : s;
  const timed = /\d\s*(s|sec|seconds?)\b/i.test(target);
  const first = (target.match(/\d+/) || [''])[0];
  return {n, target, timed, first};
};

let plan = get(K.plan, null);
let hist = get(K.hist, []); if (!Array.isArray(hist)) hist = [];
let unit = get(K.unit, 'kg') === 'lb' ? 'lb' : 'kg';
let restPref = get(K.rest, {}) || {};
let sess = get(K.sess, null);
let day = DAYS.includes(new URLSearchParams(location.search).get('day')) ? new URLSearchParams(location.search).get('day') : today();
let confirmKey = null;   // two-tap confirm for Finish, Discard and Delete

const moves = d => (plan && Array.isArray(plan[d]) ? plan[d] : []);
const restFor = x => restPref[x.name] || REST[loadOf(x.name)] || 90;
const saveSess = () => put(K.sess, sess);

// ---------- Time keeping: phases are 'work', 'rest' and 'pause'. Paused time is not counted. ----------
const now = () => Date.now();
const live = () => sess.phase === 'pause' ? 0 : now() - sess.since;
const totals = () => ({work: sess.work + (sess.phase === 'work' ? live() : 0), rest: sess.rest + (sess.phase === 'rest' ? live() : 0)});
const period = () => sess.period + live();   // time in the current set or the current rest
function bank() {
  const t = now(), d = t - sess.since;
  if (sess.phase === 'work') sess.work += d;
  if (sess.phase === 'rest') sess.rest += d;
  if (sess.phase !== 'pause') sess.period += d;
  sess.since = t;
}
function enter(phase) { bank(); sess.phase = phase; sess.period = 0; sess.beeped = false; saveSess() }
const cur = () => sess.moves[sess.i];
const setNo = () => cur().log.length;          // sets done for this move

// ---------- Sound, vibration and keeping the screen on ----------
let audio = null, lock = null;
function unlockAudio() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume() } catch (e) {} }
function beep() {
  try { navigator.vibrate && navigator.vibrate([200, 100, 200, 100, 300]) } catch (e) {}
  if (!audio) return;
  [0, .25, .5].forEach((d, i) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = i === 2 ? 1175 : 880; g.gain.setValueAtTime(.0001, audio.currentTime + d); g.gain.exponentialRampToValueAtTime(.3, audio.currentTime + d + .02); g.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + d + .2); o.connect(g).connect(audio.destination); o.start(audio.currentTime + d); o.stop(audio.currentTime + d + .22) });
}
async function keepAwake() { try { if (sess && 'wakeLock' in navigator && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null }) } } catch (e) {} }
function sleepOk() { try { lock && lock.release() } catch (e) {} lock = null }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && sess) { keepAwake(); render() } });

// ---------- Last time you did a move ----------
function lastFor(name) {
  for (let i = hist.length - 1; i >= 0; i--) { const m = hist[i].moves.find(x => x.name === name); if (m && m.sets.length) return {sets: m.sets, unit: hist[i].unit || 'kg', date: hist[i].date} }
  return null;
}
const setsText = (sets, u) => sets.map(s => s.weight ? `${s.reps}×${s.weight}` : `${s.reps}`).join(', ') + (sets.some(s => s.weight) ? ` ${u}` : '');
function draftFor() {
  const m = cur(), k = setNo(), prevSet = m.log[k - 1], last = lastFor(m.name), ls = last && (last.sets[k] || last.sets[last.sets.length - 1]);
  const src = prevSet || ls;
  return {reps: src ? src.reps : (parse(m.sets).first || ''), weight: src && src.weight ? src.weight : ''};
}

// ---------- Start screen ----------
function paintStart() {
  const list = moves(day);
  let est = 0;
  list.forEach(x => { const p = parse(x.sets); est += p.n * SET_EST + (p.n - 1) * restFor(x) + 60 });
  const resume = sess ? (() => { const t = totals(), done = sess.moves.filter(m => m.log.length >= m.n).length;
    return `<div class="resume"><p><b>Workout in progress:</b> ${LONG[sess.day]}, ${done} of ${sess.moves.length} moves done, ${fmt(t.work + t.rest)} so far.</p>
      <div class="tools"><button class="btn" type="button" data-act="resume">Continue workout</button><button class="ghost warn" type="button" data-act="discard">${confirmKey === 'discard' ? 'Tap again to discard' : 'Discard it'}</button></div></div>` })() : '';
  $('startv').innerHTML = `
    <h1>${day === today() ? `Today is ${LONG[day]}` : `${LONG[day]} workout`}</h1>
    <p class="lead">${day === today() ? 'Here is the plan for today. Change the rest time for any move, then start.' : `Today is ${LONG[today()]}. You picked ${LONG[day]}'s plan.`}</p>
    ${resume}
    <div class="dpick" role="group" aria-label="Day">${DAYS.map(d => `<button type="button" data-pickday="${d}" aria-pressed="${d === day}">${d}${d === today() ? ' (today)' : ''}<small>${moves(d).length || '–'}</small></button>`).join('')}</div>
    ${!plan ? `<p class="empty">You haven't made a plan yet. <a href="./#bodymap">Build your week on the body map</a> or <a href="./#programs">load a ready-made program</a>, then come back here.</p>` :
      !list.length ? `<p class="empty">${LONG[day]} is a rest day in your plan. Pick another day above, or <a href="./#bodymap">add moves to ${LONG[day]}</a>.</p>` :
      `<ul class="plist">${list.map((x, i) => `<li>${thumb(x.name) ? `<img src="${esc(thumb(x.name))}" alt="" loading="lazy">` : '<span></span>'}<span><b>${i + 1}. ${esc(x.name)}</b><small>${esc(x.sets)} · ${esc(M[x.m] ? M[x.m].n : '')}</small></span>
        <span class="restsel" aria-label="Rest between sets for ${esc(x.name)}"><small>Rest</small><button type="button" data-rest="${i}:-15" aria-label="Less rest">−</button><span>${mins(restFor(x))}</span><button type="button" data-rest="${i}:15" aria-label="More rest">+</button></span></li>`).join('')}</ul>
      <div class="bigrow"><button class="btn big" type="button" data-act="start" ${sess ? 'disabled title="Finish or discard the workout in progress first"' : ''}>▶ Start ${LONG[day]} workout</button><span class="est">About ${Math.round(est / 60)} min · ${list.length} moves · ${list.reduce((a, x) => a + parse(x.sets).n, 0)} sets</span></div>`}`;
}

// ---------- Running workout ----------
function paintRun() {
  const m = cur(), p = parse(m.sets), k = setNo(), lastMove = sess.i === sess.moves.length - 1, moveDone = k >= m.n, last = lastFor(m.name);
  const next = sess.moves[sess.i + 1], pics = INFO[m.name] ? INFO[m.name].img : [];
  const steps = INFO[m.name] && INFO[m.name].steps.length ? `<details class="wsteps"><summary>How to do it</summary><ol>${INFO[m.name].steps.map(t => `<li>${esc(t)}</li>`).join('')}</ol></details>` : '';
  const step = (f, d, lbl) => `<button class="stp" type="button" data-step="${f}:${d}" aria-label="${lbl}">${d < 0 ? '−' : '+'}</button>`;
  let label, clock, body;
  if (sess.phase === 'pause') {
    label = 'Paused'; clock = fmt(period());
    body = `<button class="btn wbig" type="button" data-act="unpause">▶ Resume</button>`;
  } else if (sess.phase === 'work') {
    const d = sess.draft || (sess.draft = draftFor());
    label = `Set ${k + 1} of ${m.n}`; clock = fmt(period());
    body = `<div class="wins">
        <div class="win"><span class="wl">${p.timed ? 'Seconds' : 'Reps'}</span><div class="wnum">${step('reps', -1, 'One less')}<input id="reps" inputmode="numeric" value="${esc(d.reps)}" aria-label="${p.timed ? 'Seconds' : 'Reps'} done">${step('reps', 1, 'One more')}</div></div>
        <div class="win"><span class="wl">Weight <button class="unit" type="button" data-act="unit" aria-label="Change unit, now ${unit}">${unit}</button></span><div class="wnum">${step('weight', -(unit === 'kg' ? 2.5 : 5), 'Less weight')}<input id="weight" inputmode="decimal" value="${esc(d.weight)}" placeholder="—" aria-label="Weight in ${unit}, empty for bodyweight">${step('weight', unit === 'kg' ? 2.5 : 5, 'More weight')}</div></div>
      </div>
      <button class="btn wbig" type="button" data-act="done">${k + 1 >= m.n && lastMove ? '✓ Last set done' : '✓ Set done'}</button>`;
  } else {
    const left = m.rest * 1000 - period(), over = left <= 0;
    label = over ? 'Rest is over' : 'Rest'; clock = over ? '+' + fmt(-left) : fmt(left);
    body = `<div class="wadj"><button type="button" data-act="rest:-15">−15 s</button><button type="button" data-act="rest:15">+15 s</button></div>
      <button class="btn wbig" type="button" data-act="go">${moveDone ? (next ? 'Next move →' : 'Finish workout') : `▶ Start set ${k + 1}`}</button>
      <p class="wnext">${moveDone ? (next ? `Up next: <b>${esc(next.name)}</b> · ${esc(next.sets)}` : 'That was the last move.') + ` <button class="lnk" type="button" data-act="extra">+ one more set</button>` : `Up next: set ${k + 1} of ${m.n}`}</p>`;
  }
  $('runv').innerHTML = `<div class="wk2">
    <div class="wtop"><span>Move ${sess.i + 1} of ${sess.moves.length} · ${LONG[sess.day]}</span>${sess.phase === 'pause' ? '' : '<button class="icon" type="button" data-act="pause" aria-label="Pause the clocks">❚❚</button>'}</div>
    <div class="prog" aria-hidden="true">${sess.moves.map((x, i) => `<i class="${i < sess.i || x.log.length >= x.n && i === sess.i ? 'done' : i === sess.i ? 'now' : ''}"></i>`).join('')}</div>
    <div class="wmove">
      ${pics.length ? `<button class="wthumb" type="button" data-act="zoom" aria-label="Show bigger pictures of ${esc(m.name)}"><img src="${esc(pics[0])}" alt=""><span>⤢</span></button>` : ''}
      <div><h2>${esc(m.name)}</h2><p>Target <b>${esc(m.sets)}</b>${p.timed ? '' : ' reps'} · ${loadOf(m.name)}</p>
        <p class="wlast">${last ? `Last time: ${esc(setsText(last.sets, last.unit))}` : 'First time logging this move'}</p></div>
    </div>
    <div class="wclock ${sess.phase}" data-t="phase">
      <div class="wlabel" data-t="rlbl">${label}</div>
      <div class="wtime" data-t="clock">${clock}</div>
      <div class="wsub"><div><small>Total</small><b data-t="total"></b></div><div><small>Moving</small><b data-t="work"></b></div><div><small>Rest</small><b data-t="rest"></b></div></div>
    </div>
    ${body}
    ${m.log.length ? `<ul class="logged" aria-label="Sets done">${m.log.map((s, i) => `<li>Set ${i + 1}: <b>${esc(s.reps)}</b>${s.weight ? ` × ${esc(s.weight)} ${unit}` : ''}</li>`).join('')}</ul>` : ''}
    ${steps}
    <div class="wfoot">${!lastMove ? '<button class="lnk" type="button" data-act="skip">Skip this move</button>' : ''}<button class="lnk" type="button" data-act="finish">${confirmKey === 'finish' ? 'Tap again to finish now' : 'Finish workout'}</button></div>
  </div>
  <div class="zoom" id="zoom" data-act="unzoom" hidden><button class="zx" type="button" data-act="unzoom" aria-label="Close">×</button><div class="zimgs">${pics.map((u, i) => `<figure><img src="${esc(u)}" alt="${esc(m.name)}, ${i ? 'end' : 'start'} position"><figcaption>${i ? 'End' : 'Start'}</figcaption></figure>`).join('')}</div></div>`;
  tick();
}

function tick() {
  if (!sess || $('runv').hidden) return;
  const t = totals();
  document.querySelectorAll('[data-t=total]').forEach(e => e.textContent = fmt(t.work + t.rest));
  document.querySelectorAll('[data-t=work]').forEach(e => e.textContent = fmt(t.work));
  document.querySelectorAll('[data-t=rest]').forEach(e => e.textContent = fmt(t.rest));
  const c = document.querySelector('[data-t=clock]');
  if (!c) return;
  if (sess.phase === 'rest') {
    const left = cur().rest * 1000 - period(), over = left <= 0;
    c.textContent = over ? '+' + fmt(-left) : fmt(left);
    const ph = document.querySelector('[data-t=phase]');
    if (ph) { ph.classList.toggle('over', over); document.querySelector('[data-t=rlbl]').textContent = over ? 'Rest is over' : 'Rest' }
    if (over && !sess.beeped) { sess.beeped = true; saveSess(); beep() }
  } else if (sess.phase === 'work') c.textContent = fmt(period());
}
setInterval(tick, 250);

// ---------- Summary and history ----------
const vol = e => e.moves.reduce((a, m) => a + m.sets.reduce((b, s) => b + (+s.reps || 0) * (+s.weight || 0), 0), 0);
const nsets = e => e.moves.reduce((a, m) => a + m.sets.length, 0);
const table = e => `<table class="htable"><tr><th>Move</th><th>Sets (reps × weight)</th></tr>${e.moves.map(m => `<tr><td>${esc(m.name)}</td><td>${esc(setsText(m.sets, e.unit))}</td></tr>`).join('')}</table>`;
function paintDone(e) {
  const v = vol(e);
  $('donev').innerHTML = `<h1>Workout done</h1><p class="lead">${LONG[e.day]} workout saved to your history on this device.</p>
    <div class="sumgrid"><div class="stat tot"><small>Total</small><b>${fmt(e.total)}</b></div><div class="stat"><small>Moving</small><b>${fmt(e.work)}</b></div><div class="stat"><small>Rest</small><b>${fmt(e.rest)}</b></div><div class="stat"><small>Sets</small><b>${nsets(e)}</b></div>${v ? `<div class="stat"><small>Volume</small><b>${Math.round(v).toLocaleString()} ${e.unit}</b></div>` : ''}</div>
    ${e.moves.length ? table(e) : '<p class="empty">No sets were logged.</p>'}
    <div class="bigrow"><a class="btn" href="#history">See history</a><a class="ghost" style="display:inline-flex;align-items:center;text-decoration:none;color:inherit" href="./#plan">Back to my week</a><button class="ghost" type="button" data-act="again">Start another</button></div>`;
}
function paintHist() {
  $('hist').innerHTML = hist.length ? hist.slice().reverse().map(e => { const v = vol(e);
    return `<details><summary><b>${new Date(e.date).toLocaleDateString(undefined, {weekday: 'short', month: 'short', day: 'numeric'})} · ${LONG[e.day] || e.day}</b><span>${fmt(e.total)} total · ${nsets(e)} sets${v ? ` · ${Math.round(v).toLocaleString()} ${e.unit}` : ''}</span></summary>
      <p class="last">Moving ${fmt(e.work)} · Rest ${fmt(e.rest)} · Started ${new Date(e.date).toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'})}</p>
      ${table(e)}<p style="margin:10px 0 0"><button class="ghost warn" type="button" data-del="${esc(e.id)}">${confirmKey === 'del:' + e.id ? 'Tap again to delete' : 'Delete this workout'}</button></p></details>` }).join('')
    : '<p class="empty">No workouts yet. Your finished workouts show up here, with times, reps and weights.</p>';
}

// ---------- Actions ----------
function start() {
  unlockAudio();
  const list = moves(day);
  sess = {v: 1, day, date: new Date().toISOString(), moves: list.map(x => ({m: x.m, name: x.name, sets: x.sets, n: parse(x.sets).n, rest: restFor(x), log: []})),
    i: 0, phase: 'work', since: now(), period: 0, work: 0, rest: 0, beeped: false, draft: null};
  saveSess(); keepAwake(); show('run');
}
function readDraft() { const r = $('reps'), w = $('weight'); if (r && sess.draft) { sess.draft.reps = r.value.trim(); sess.draft.weight = w.value.trim() } }
function setDone() {
  readDraft();
  const m = cur(), d = sess.draft || {}, reps = d.reps === '' ? (parse(m.sets).first || '0') : d.reps;
  m.log.push({reps: String(reps).replace(',', '.'), weight: (parseFloat(String(d.weight || '').replace(',', '.')) || '') + '', secs: Math.round(period() / 1000)});
  sess.draft = null;
  if (m.log.length >= m.n && sess.i === sess.moves.length - 1) { finish(); return }
  enter('rest'); paintRun();
}
function go() {
  const m = cur();
  if (m.log.length >= m.n) { if (sess.i === sess.moves.length - 1) { finish(); return } sess.i++ }
  sess.draft = null; enter('work'); paintRun();
}
function finish() {
  bank();
  const e = {id: 'w' + Date.now().toString(36), date: sess.date, day: sess.day, unit, total: sess.work + sess.rest, work: sess.work, rest: sess.rest,
    moves: sess.moves.filter(m => m.log.length).map(m => ({m: m.m, name: m.name, target: m.sets, sets: m.log.map(s => ({reps: s.reps, weight: s.weight}))}))};
  if (e.moves.length) { hist.push(e); put(K.hist, hist) }
  sess = null; put(K.sess, null); sleepOk(); confirmKey = null;
  paintDone(e); paintHist(); show('done');
}
function show(v, stay) {
  $('startv').hidden = v !== 'start'; $('runv').hidden = v !== 'run'; $('donev').hidden = v !== 'done'; $('history').hidden = v === 'run';
  if (v === 'start') paintStart(); if (v === 'run') paintRun();
  if (!stay) window.scrollTo({top: 0});
}
function render() { if (sess && !$('runv').hidden) paintRun() }

document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('zoom')) $('zoom').hidden = true });
document.addEventListener('input', e => { if (sess && (e.target.id === 'reps' || e.target.id === 'weight')) { readDraft(); saveSess() } });
document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-act],[data-pickday],[data-rest],[data-step],[data-del]'); if (!t) return;
  const a = t.dataset.act, prevConfirm = confirmKey; confirmKey = null;
  if (t.dataset.pickday) { day = t.dataset.pickday; history.replaceState(null, '', '?day=' + day); paintStart(); return }
  if (t.dataset.rest) { const [i, d] = t.dataset.rest.split(':'), x = moves(day)[+i]; restPref[x.name] = Math.min(600, Math.max(15, restFor(x) + +d)); put(K.rest, restPref); paintStart(); return }
  if (t.dataset.step) { readDraft(); const [f, d] = t.dataset.step.split(':'), v = parseFloat(String(sess.draft[f]).replace(',', '.')) || 0; sess.draft[f] = String(Math.max(0, Math.round((v + +d) * 100) / 100)); if (f === 'weight' && sess.draft[f] === '0') sess.draft[f] = ''; saveSess(); $(f).value = sess.draft[f]; return }
  if (t.dataset.del) { const id = t.dataset.del; if (prevConfirm === 'del:' + id) { hist = hist.filter(e => e.id !== id); put(K.hist, hist) } else confirmKey = 'del:' + id; paintHist(); return }
  if (a === 'start') start();
  else if (a === 'resume') { unlockAudio(); keepAwake(); show('run') }
  else if (a === 'discard') { if (prevConfirm === 'discard') { sess = null; put(K.sess, null); sleepOk() } else confirmKey = 'discard'; paintStart() }
  else if (a === 'done') setDone();
  else if (a === 'go') { unlockAudio(); go() }
  else if (a === 'extra') { cur().n++; sess.draft = null; enter('work'); paintRun() }
  else if (a === 'skip') { readDraft(); sess.i++; sess.draft = null; enter('work'); paintRun() }
  else if (a === 'pause') { readDraft(); bank(); sess.resumeTo = sess.phase; sess.phase = 'pause'; saveSess(); paintRun() }
  else if (a === 'unpause') { sess.phase = sess.resumeTo || 'work'; sess.since = now(); saveSess(); unlockAudio(); keepAwake(); paintRun() }
  else if (a && a.startsWith('rest:')) { const m = cur(); m.rest = Math.max(0, m.rest + +a.slice(5)); if (m.rest * 1000 > period()) sess.beeped = false; saveSess(); tick(); }
  else if (a === 'zoom') { $('zoom').hidden = false }
  else if (a === 'unzoom') { $('zoom').hidden = true }
  else if (a === 'unit') { readDraft(); unit = unit === 'kg' ? 'lb' : 'kg'; put(K.unit, unit); paintRun() }
  else if (a === 'finish') { if (prevConfirm === 'finish') finish(); else { confirmKey = 'finish'; readDraft(); paintRun() } }
  else if (a === 'again') { plan = get(K.plan, plan); show('start') }
});

// ---------- Backup file: plan, history and settings in one JSON file ----------
$('export').addEventListener('click', async () => {
  const data = {app: 'gym-body-map', version: 1, exported: new Date().toISOString(), plan: get(K.plan, null), history: hist, unit, rest: restPref};
  const name = `gym-body-map-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(data, null, 1)], {type: 'application/json'});
  try {
    const file = new File([blob], name, {type: 'application/json'});
    if (navigator.canShare && navigator.canShare({files: [file]}) && /android|iphone|ipad/i.test(navigator.userAgent)) { await navigator.share({files: [file], title: 'Gym Body Map backup'}); $('bnote').textContent = 'Backup ready. Keep it somewhere safe, like Drive, iCloud or email to yourself.'; return }
  } catch (e) { if (e && e.name === 'AbortError') return }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  $('bnote').textContent = `Saved ${name}. Keep it somewhere safe, like Drive, iCloud or email to yourself.`;
});
$('import').addEventListener('change', async ev => {
  const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (d.app !== 'gym-body-map' || !Array.isArray(d.history)) throw new Error('not ours');
    const ids = new Set(hist.map(e => e.id)); let added = 0;
    d.history.forEach(e => { if (e && e.id && Array.isArray(e.moves) && !ids.has(e.id)) { hist.push(e); added++ } });
    hist.sort((a, b) => String(a.date).localeCompare(String(b.date))); put(K.hist, hist);
    if (d.plan && typeof d.plan === 'object') { plan = d.plan; put(K.plan, plan) }
    if (d.rest && typeof d.rest === 'object') { restPref = d.rest; put(K.rest, restPref) }
    if (d.unit === 'kg' || d.unit === 'lb') { unit = d.unit; put(K.unit, unit) }
    $('bnote').textContent = `Backup opened: your week plan was restored and ${added} workout${added === 1 ? '' : 's'} added to your history.`;
    paintHist(); if (!$('startv').hidden) paintStart();
  } catch (e) { $('bnote').textContent = "That file isn't a Gym Body Map backup." }
});

paintHist();
show('start', true);
if (location.hash === '#history') $('history').scrollIntoView();
}
