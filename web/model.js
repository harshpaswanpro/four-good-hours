// The same model as src/pearls/model.py. tests/test_pearls.py checks that both give the same days.
export const RULES = ['card', 'own', 'learned', 'jar']
export function luck(seed) { let s = Number(BigInt(seed) * 2654435761n & 0xFFFFFFFFn) >>> 0; const u = () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, s | 1) >>> 0; t = (t ^ t + Math.imul(t ^ t >>> 7, t | 61)) >>> 0; return ((t ^ t >>> 14) >>> 0) / 4294967296 }; return { u, n: () => { const a = u(), b = u(); return Math.sqrt(-2 * Math.log(1 - a)) * Math.cos(2 * Math.PI * b) }, poisson: m => { const stop = Math.exp(-m); let k = 0, p = u(); while (p > stop) { k++; p *= u() } return k } } }
const sum = a => a.reduce((x, y) => x + y, 0)
export function store(c, i) { const r = luck(5000 + i), size = c.cups[0] * Math.exp(c.cups[1] * r.n()), mix = .25 + .75 * r.u(), h = c.lunch.map((a, k) => a * (1 - mix) + c.evening[k] * mix), t = sum(h); return { size, hours: h.map(x => x / t) } }
export const weather = (c, d) => luck(90000 + d).u() < c.rain[0]
export function day(c, s, i, d) { const r = luck(100000 + d * 1009 + i), m = s.size * c.week[d % 7] * (weather(c, d) ? c.rain[1] : 1) * Math.exp(c.day_noise * r.n()); return Array.from({ length: c.slots }, (_, t) => r.poisson(m * s.hours[Math.floor(t / 6)] / 6)) }

// One day in one store, ten minutes at a time. step(q) puts q cups in the pot if it is free.
export function shift(c, ask) {
  const s = { t: -c.cook, jars: [], coming: null, sold: 0, lost: 0, waste: 0, pots: 0 }
  s.begin = () => { const e = { ready: null, old: [] }; if (s.coming && s.coming[0] === s.t) { e.ready = s.coming; s.jars.push(s.coming); s.coming = null } while (s.jars.length && s.jars[0][0] + c.good <= s.t) { const j = s.jars.shift(); s.waste += j[1]; e.old.push(j) } return e }
  s.cook = q => { q = Math.min(c.pot_max, q); if (s.coming || q <= 0) return false; s.coming = [s.t + c.cook, q]; s.pots++; return true }
  s.end = () => { const e = { sold: 0, lost: 0 }; if (s.t >= 0) { let n = ask[s.t]; while (n && s.jars.length) { const k = Math.min(n, s.jars[0][1]); s.jars[0][1] -= k; n -= k; e.sold += k; if (!s.jars[0][1]) s.jars.shift() } e.lost = n; s.sold += e.sold; s.lost += n } s.t++; return e }
  s.close = () => { s.left = sum(s.jars.map(j => j[1])) + (s.coming?.[1] ?? 0); s.waste += s.left; s.cost = s.money() }
  s.money = () => c.lost * s.lost + c.waste * s.waste + c.pot * s.pots
  return s
}
export function serve(c, ask, decide) { const s = shift(c, ask); while (s.t < c.slots) { s.begin(); if (!s.coming) s.cook(decide(s.t, s.jars, s.sold)); s.end() } s.close(); return s }
const threePots = (c, amount) => { const at = {}; amount.forEach((a, k) => at[k * c.good - c.cook] = Math.floor(a + .5)); return t => at[t] ?? 0 }
export function byTheJar(c, rate, up) {
  const cook = c.cook, span = 15, part = (a, b) => sum(rate.slice(Math.max(a, 0), Math.max(b, 0)))
  return (t, jars, sold) => { const now = Math.max(t, 0), pace = (sold + 12) / (part(0, now) + 12), ahead = (a, b) => pace * part(a, b), left = sum(jars.filter(j => j[0] + c.good > t + cook).map(j => j[1])), after = left - ahead(now, t + cook); if (t + cook >= c.slots - 2 || after > ahead(t + cook, t + cook + 3) * up) return 0; return Math.floor(ahead(t + cook, t + cook + span) * up + 1.5 - Math.max(0, after) + .5) }
}
export function decider(c, m, rule, i, d, up) {
  const f = Math.exp(m.w[d % 7] + (weather(c, d) ? m.w[7] : 0)), own = m.mean[i], a = rule === 'card' ? own.map((_, h) => sum(m.mean.map(r => r[h])) / m.mean.length) : rule === 'own' ? own : own.map(v => v * f)
  return rule === 'jar' ? byTheJar(c, a.flatMap(v => Array(6).fill(v / 6)), up) : threePots(c, [0, 1, 2].map(k => up * sum(a.slice(4 * k, 4 * k + 4))))
}
