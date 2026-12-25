"""Cooked tapioca pearls are good for four hours. How much should each store cook, and when?"""

from __future__ import annotations

import math

import numpy as np

RULES = ["card", "own", "learned", "jar"]


class Luck:
    """The same small random generator as in web/model.js."""

    def __init__(self, seed: int):
        self.s = (seed * 2654435761) & 0xFFFFFFFF

    def u(self) -> float:
        self.s = (self.s + 0x6D2B79F5) & 0xFFFFFFFF
        t = self.s
        t = ((t ^ (t >> 15)) * (t | 1)) & 0xFFFFFFFF
        t = (t ^ (t + ((t ^ (t >> 7)) * (t | 61) & 0xFFFFFFFF))) & 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296

    def n(self) -> float:
        a, b = self.u(), self.u()
        return math.sqrt(-2 * math.log(1 - a)) * math.cos(2 * math.pi * b)

    def poisson(self, m: float) -> int:
        stop, k, p = math.exp(-m), 0, self.u()
        while p > stop:
            k += 1
            p *= self.u()
        return k


def store(c: dict, i: int) -> dict:
    r = Luck(5000 + i)
    size = c["cups"][0] * math.exp(c["cups"][1] * r.n())
    mix = 0.25 + 0.75 * r.u()  # 1 is a store that lives from its evenings
    hours = [a * (1 - mix) + b * mix for a, b in zip(c["lunch"], c["evening"])]
    return {"size": size, "hours": [h / sum(hours) for h in hours]}


def weather(c: dict, d: int) -> bool:
    return Luck(90000 + d).u() < c["rain"][0]


def day(c: dict, s: dict, i: int, d: int) -> list[int]:
    """Drinks with pearls asked for in each ten minutes."""
    r = Luck(100000 + d * 1009 + i)
    m = s["size"] * c["week"][d % 7] * (c["rain"][1] if weather(c, d) else 1) * math.exp(c["day_noise"] * r.n())
    return [r.poisson(m * s["hours"][t // 6] / 6) for t in range(c["slots"])]


def serve(c: dict, ask: list[int], decide) -> dict:
    """One day in one store. decide(t, jars, coming, sold) gives the cups to put in the pot now, or 0.

    It is first called with t = -cook, before opening. There is one pot.
    """
    jars: list[list[int]] = []  # [ready at, cups]
    coming, sold = None, 0
    out = {"sold": 0, "lost": 0, "waste": 0, "pots": 0}
    for t in range(-c["cook"], c["slots"]):
        if coming and coming[0] == t:
            jars.append(coming)
            coming = None
        while jars and jars[0][0] + c["good"] <= t:
            out["waste"] += jars.pop(0)[1]
        if coming is None:
            q = min(c["pot_max"], int(decide(t, jars, sold)))
            if q > 0:
                coming = [t + c["cook"], q]
                out["pots"] += 1
        if t < 0:
            continue
        need = ask[t]
        while need and jars:
            k = min(need, jars[0][1])
            jars[0][1] -= k
            need -= k
            out["sold"] += k
            if jars[0][1] == 0:
                jars.pop(0)
        out["lost"] += need
        sold += ask[t] - need
    out["waste"] += sum(j[1] for j in jars) + (coming[1] if coming else 0)
    out["cost"] = c["lost"] * out["lost"] + c["waste"] * out["waste"] + c["pot"] * out["pots"]
    return out


def three_pots(c: dict, amount: list[float]):
    """Pots that are ready at opening, after four hours and after eight hours."""
    at = {k * c["good"] - c["cook"]: math.floor(a + 0.5) for k, a in enumerate(amount)}
    return lambda t, jars, sold: at.get(t, 0)


def by_the_jar(c: dict, rate: list[float], up: float):
    """Look at the jar every ten minutes and cook a smaller pot when it will not last."""
    cook, span = c["cook"], 15

    def decide(t, jars, sold):
        now = max(t, 0)
        so_far = sum(rate[:now])
        pace = (sold + 12) / (so_far + 12)  # a busy day is busy later too
        ahead = lambda a, b: pace * sum(rate[max(a, 0):b])
        left = sum(j[1] for j in jars if j[0] + c["good"] > t + cook)
        after = left - ahead(now, t + cook)
        nxt = ahead(t + cook, t + cook + 3)
        if t + cook >= c["slots"] - 2 or after > nxt * up:
            return 0
        q = ahead(t + cook, t + cook + span) * up + 1.5 - max(0, after)
        return math.floor(q + 0.5)

    return decide


def learn(c: dict, asks: np.ndarray) -> dict:
    """Poisson regression: weekday, rain and hour, with the store's own size and own hours known."""
    n, days, _ = asks.shape
    hour = asks.reshape(n, days, 12, 6).sum(3)
    mean = hour.mean(1) + 0.02  # each store's own usual hours
    x = np.array([[float(d % 7 == k) for k in range(7)] + [float(weather(c, d))] for d in range(days)])
    y = hour.sum(2)
    base = mean.sum(1)
    w = np.zeros(8)
    for _ in range(20):
        mu = base[:, None] * np.exp(x @ w)[None, :]
        g = x.T @ (y - mu).sum(0)
        h = (x * mu.sum(0)[:, None]).T @ x + 1e-6 * np.eye(8)
        w += np.linalg.solve(h, g)
    return {"mean": mean, "w": w}


def factor(c: dict, m: dict, d: int) -> float:
    return math.exp(m["w"][d % 7] + (m["w"][7] if weather(c, d) else 0))


def decider(c: dict, m: dict, rule: str, i: int, d: int, up: float):
    own = m["mean"][i]
    if rule == "card":
        a = m["mean"].mean(0)
    elif rule == "own":
        a = own
    else:
        a = own * factor(c, m, d)
    if rule == "jar":
        return by_the_jar(c, np.repeat(a / 6, 6).tolist(), up)
    return three_pots(c, [up * float(a[4 * k:4 * k + 4].sum()) for k in range(3)])


def score(c: dict, m: dict, asks: np.ndarray, rule: str, up: float, days: range, stores=None) -> dict:
    rows = [serve(c, asks[i, d].tolist(), decider(c, m, rule, i, d, up))
            for i in (stores or range(c["stores"])) for d in days]
    return {k: float(np.mean([r[k] for r in rows])) for k in rows[0]}


def world(c: dict) -> np.ndarray:
    return np.array([[day(c, s, i, d) for d in range(c["learn_days"] + c["test_days"])]
                     for i, s in enumerate(store(c, i) for i in range(c["stores"]))])


def tune(c: dict, m: dict, asks: np.ndarray, rule: str) -> float:
    """The extra to cook on top of the forecast, chosen on the learning days only."""
    grid = [1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.7, 1.9]
    return min(grid, key=lambda u: score(c, m, asks, rule, u, range(0, c["learn_days"], 5))["cost"])
