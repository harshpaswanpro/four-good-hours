import { $, calm, makeStage, makeSound, veil } from './stage.js'
import { makeShop, JX, TX, POT } from './shop.js'
import D from './data.json'
import { RULES, store, day, weather, shift, serve, decider } from './model.js'

const C = D.config, DAYS = [[16, 83], [2, 56], [49, 74]], WD = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], NAME = { card: 'One plan for every store', own: 'Each store’s own plan', learned: 'Own plan with a forecast', jar: 'Look at the jar' }, WHO = { all: 'All 120 stores', small: '30 quietest', big: '30 busiest' }
const st = makeStage($('gl'), 'counter.jpg'), snd = makeSound($('sound')); let H = null, mode = 'intro', round = 0, now = null, run = false, tick = 0, who = 'all', rule = 'jar'
const tall = () => innerWidth < innerHeight, sum = a => a.reduce((x, y) => x + y, 0), r1 = x => x.toFixed(1), rs = x => '₹' + Math.round(x).toLocaleString('en-IN')
const VIEW = { intro: () => tall() ? [[.3, 1.95, 4.3], [.3, .95, -.6], 58] : [[-.55, 1.75, 2.75], [-.62, 1.52, -.8], 58], play: () => tall() ? [[.42, 2.35, 5.0], [.42, .3, -.4], 56] : [[-.28, 1.86, 2.62], [-.4, 1.27, -.7], 56], cmp: () => tall() ? [[.46, 2.2, 6.1], [.46, .55, -.4], 52] : [[.46, 1.75, 3.3], [.46, 1.12, -.7], 54] }
const show = m => { for (const k of ['intro', 'play', 'cmp']) $(k).hidden = k !== m; st.pins([]) }, goto = (v, t = 1.6) => { mode = v; st.fly(...VIEW[v](), t, .06) }
const clock = t => { const m = 660 + t * 10, h = Math.floor(m / 60); return `${(h + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}` }, light = t => .1 + .8 * Math.min(1, Math.max(0, t / 66))

// ---------- one day at the counter ----------
function begin() {
  const [i, d] = DAYS[round++ % DAYS.length], s = shift(C, day(C, store(C, i), i, d)); now = { i, d, s, ask: day(C, store(C, i), i, d), slot: new Map(), quick: false, news: '' }; run = false; tick = 0
  H?.clearBowl(); H?.mode('play'); H?.sky(light(-6), weather(C, d), mode !== 'intro'); show('play'); goto('play', mode === 'intro' ? 1.6 : .7); snd.room(.035, 700); s.begin(); st.shadows()
  now.news = `${WD[d % 7]}, ${weather(C, d) ? 'and it is raining' : 'dry weather'}. ${d % 7 > 3 ? 'Fridays and weekends are busier than usual.' : 'Early weekdays are a little quieter than usual.'}${weather(C, d) ? ' Rain keeps people at home.' : ''} The shop opens at 11. Fill the first pot now.`
  $('end').innerHTML = ''; $('usual').hidden = $('cook').hidden = $('clock').hidden = false; $('acts').innerHTML = ''
  const m = D.mean[i], top = Math.max(...m); $('bars').innerHTML = m.map((v, h) => `<div data-h="${h}" style="height:${v / top * 100}%"><span>${Math.round(v)}</span></div>`).join(''); $('hrs').innerHTML = m.map((_, h) => `<div>${(h + 10) % 12 + 1}</div>`).join('')
  $('cook').innerHTML = [10, 20, 30, 40].map(q => `<button data-q="${q}">${q}<span>cups</span></button>`).join(''); $('cook').querySelectorAll('button').forEach(b => b.onclick = () => cook(+b.dataset.q)); paint(); $('cook').firstChild.focus({ preventScroll: true })
}
function cook(q) { const s = now?.s; if (!s || !s.cook(q)) return; snd.hiss(.7, 1600, .07); now.news = `${q} cups are cooking. They are ready at ${clock(s.coming[0])}.`; if (!run) { run = true; now.quick = s.t < 0 } paint() }
function slotOf(j) { if (!now.slot.has(j)) { const used = new Set([...now.slot].filter(([k]) => now.s.jars.includes(k)).map(q => q[1])); now.slot.set(j, [0, 1, 2, 3].find(k => !used.has(k)) ?? 0) } return now.slot.get(j) }
function advance() {
  const s = now.s; if (s.t >= C.slots) return finish(); const e = s.end(); for (let k = 0; k < e.sold; k++) H?.cup(true, s.sold + k); if (e.lost) { H?.cup(false, 0); snd.bad(); now.news = e.lost === 1 ? 'A customer wanted pearls and there were none.' : `${e.lost} customers wanted pearls and there were none.` } else if (e.sold) snd.tone([520 + 60 * (s.sold % 5)], 'sine', .1, .05, .18)
  if (s.t >= C.slots) return finish(); const b = s.begin(); for (const j of b.old) { const k = now.slot.get(j) ?? 0; H?.dump(k, j[1]); H?.jar(k, 0, 0); now.news = `${j[1]} cups of pearls got hard and went into the bowl.`; snd.tone([300, 220], 'triangle', .12, .1) } if (b.ready) { const k = slotOf(b.ready); H?.pour(k, b.ready[1]); now.news = `${b.ready[1]} cups are ready. Serve them before ${clock(b.ready[0] + C.good)}.`; snd.good() } if (s.t === 0) now.quick = false; paint()
}
function paint() {
  const s = now.s, t = s.t; $('time').textContent = clock(t); $('msg').textContent = now.news; $('pause').textContent = run ? 'Pause' : 'Go on'; $('pause').disabled = t < 0 && !run; const n = sum(s.jars.map(j => j[1]))
  $('nums').innerHTML = `<div><b>${n}</b><span>cups in jars</span></div><div><b>${s.sold}</b><span>served</span></div><div class="${s.lost ? 'bad' : ''}"><b>${s.lost}</b><span>turned away</span></div><div class="${s.waste ? 'bad' : ''}"><b>${s.waste}</b><span>thrown out</span></div>`
  $('cook').querySelectorAll('button').forEach(b => b.disabled = !!s.coming); $('bars').querySelectorAll('div').forEach((b, h) => b.className = t >= 0 && h === Math.floor(t / 6) ? 'now' : t >= 0 && h < t / 6 ? 'past' : '')
  if (!H) return; H.sky(light(t), weather(C, now.d)); const pins = [], used = new Set(); for (const j of s.jars) { const k = slotOf(j), left = j[0] + C.good - t; used.add(k); H.jar(k, j[1], 1 - left / C.good); pins.push({ at: [JX[k], 1.56, -.3], html: tall() ? `${j[1]}<span>${r1(left / 6)} h</span>` : `${j[1]} cups<span>until ${clock(j[0] + C.good)}</span>`, cls: `tag ${left <= 5 ? 'late' : ''}` }) } for (let k = 0; k < 4; k++) if (!used.has(k)) H.jar(k, 0, 0)
  H.pot(s.coming?.[1] ?? 0, s.coming ? 1 - (s.coming[0] - t) / C.cook : 0); H.bowl(s.waste); pins.push({ at: [POT[0], 1.56, POT[2]], html: s.coming ? `${s.coming[1]} cups<span>ready ${clock(s.coming[0])}</span>` : 'Pot is free', cls: 'tag' }); if (s.waste && !tall()) pins.push({ at: [-1.16, 1.42, -.3], html: `${s.waste} cups<span>thrown out</span>`, cls: 'tag' }); st.pins(pins)
}
function finish() {
  run = false; const s = now.s; s.close(); paint(); const got = Object.fromEntries(RULES.map(r => [r, serve(C, now.ask, decider(C, D, r, now.i, now.d, D.extra[r]))])), rows = [['You', s, 1], ...RULES.map(r => [NAME[r], got[r]])].sort((a, b) => a[1].cost - b[1].cost), best = s.cost <= got.jar.cost + 1; best ? snd.good() : snd.tone([392, 330])
  $('usual').hidden = $('cook').hidden = $('clock').hidden = true; $('msg').textContent = `The shop is closed. You served ${s.sold} of ${s.sold + s.lost} customers and threw out ${s.waste} cups of pearls${s.left ? `, ${s.left} of them at closing time` : ''}. ${best ? 'No plan did better today.' : s.lost * C.lost > s.waste * C.waste ? 'A lost customer costs more than a wasted cup, so light the stove an hour earlier.' : 'Smaller pots, cooked more often, would have wasted less.'}`
  $('end').innerHTML = `<p style="font-size:14.5px;color:var(--soft);margin-bottom:6px">Money lost today</p><table>${rows.map(q => `<tr class="${q[2] ? 'me' : ''}"><td>${q[0]}</td><td>${rs(q[1].cost)}</td></tr>`).join('')}</table>`; $('acts').innerHTML = '<button class="go" id="more">Compare 120 stores</button><button id="again">Another day</button>'; $('more').onclick = compare; $('again').onclick = begin; $('more').focus({ preventScroll: true })
}
$('pause').onclick = () => { run = !run; paint() }

// ---------- 120 stores ----------
const row = (r, g = who) => D.table[`${r}-${g}`], PEARL = 5
function compare() { veil(() => { run = false; H?.mode('many'); H?.sky(.5, false, true); H?.towers([0, 0, 0, 0], true); H?.frame(0, 0, true); st.shadows(); show('cmp'); goto('cmp', 0); snd.room(.03, 500); table() }) }
function table() {
  $('tabs').innerHTML = RULES.map(r => `<button data-r="${r}" aria-pressed="${r === rule}"><span>${NAME[r]}</span><b>${rs(row(r).cost)}</b><span>lost a day in each store</span></button>`).join(''); $('tabs').querySelectorAll('button').forEach(b => b.onclick = () => { rule = b.dataset.r; table(); $('tabs').querySelector(`[data-r=${rule}]`).focus() })
  $('who').innerHTML = Object.entries(WHO).map(([k, v]) => `<button data-g="${k}" aria-pressed="${k === who}">${v}</button>`).join('') + '<button id="back">Play again</button>'; $('who').querySelectorAll('[data-g]').forEach(b => b.onclick = () => { who = b.dataset.g; table(); $('who').querySelector(`[data-g=${who}]`).focus() }); $('back').onclick = begin
  const q = row(rule), a = `${Math.round(q.waste)} cups thrown out and ${r1(q.lost)} customers turned away a day.`; $('say').innerHTML = `${a} ` + { card: who === 'small' ? 'The average amount is far too much for a quiet store.' : who === 'big' ? 'The average amount is too little for a busy store, and it still wastes pearls in the slow hours.' : 'The same amounts are too much for quiet stores and too little for busy ones.', own: who === 'small' ? 'Its own past sales are enough to stop most of the waste.' : 'The store’s own past sales fix most of the waste. Busy evenings still run out.', learned: 'Knowing the weekday and the rain helps, but less than I expected. Three big pots leave no room to react.', jar: `A smaller pot goes on when the jar will not last. It takes ${r1(q.pots)} pots a day instead of 3.` }[rule] + ` <small>One pearl in the tall jars is ${PEARL} wasted cups, in 100 stores on one day.</small>`
  H?.towers(RULES.map(r => row(r).waste * 100 / PEARL)); st.pins(RULES.map((r, i) => ({ at: [TX[i], 2.18, -.32], html: `${tall() ? Math.round(row(r).waste) : `${Math.round(row(r).waste)} cups a store`}<span>${tall() ? 'cups' : r === rule ? NAME[r] : `${r1(row(r).lost)} turned away`}</span>`, cls: `tag ${r === rule ? 'late' : ''}` })))
}
let f = 0; st.frame = (n, dt) => { if (run && !$('info').open) { tick += dt; const w = now.quick ? .16 : .62; if (tick > w) { tick = 0; advance() } } if (H && H.frame(n, dt, calm) && ++f % 2 === 0) st.shadows() }
st.resized = () => { if (!H || !st.home) return; st.fly(...VIEW[mode](), 0, .06); if (mode === 'play' && now) paint(); if (mode === 'cmp') table() }
addEventListener('keydown', e => { if (mode === 'play' && now && !$('info').open && '1234'.includes(e.key) && !$('cook').hidden) cook(+e.key * 10) })
$('start').onclick = begin; $('skip').onclick = compare; $('about').onclick = () => $('info').showModal(); $('shut').onclick = () => $('info').close(); st.free = .5
document.fonts.load('400 40px Head').finally(() => { if (st.gl) { H = makeShop(); H.sky(.3, false, true); H.jar(0, 34, .1); H.jar(1, 22, .45); H.jar(2, 9, .85); H.pot(30, .6); H.bowl(22); for (let i = 0; i < 6; i++) H.cup(true, i); H.frame(0, 0, true); st.scene(H.scene, { exposure: .92, bloom: .14, threshold: 1.2, vignette: .7 }) } st.start(); st.fly(...VIEW.intro(), 0, .12); if (H) { st.bake(H.scene, H.room, [.3, 1.8, 1], .35); st.shadows() } })
window.__go = { cook, step: n => { run = false; for (let i = 0; i < n && now.s.t < C.slots + 1 && !$('cook').hidden; i++) { advance(); H?.frame(0, .1, true) } }, get now() { return now } }
