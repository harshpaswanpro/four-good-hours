import json
import subprocess
from pathlib import Path

import pytest
import yaml

from pearls.model import RULES, day, decider, learn, score, serve, store, world

ROOT = Path(__file__).resolve().parents[1]
C = yaml.safe_load((ROOT / "config.yml").read_text())
D = json.loads((ROOT / "web/data.json").read_text())
TEST = range(C["learn_days"], C["learn_days"] + C["test_days"])


@pytest.fixture(scope="module")
def asks():
    return world(C)


@pytest.fixture(scope="module")
def m(asks):
    return learn(C, asks[:, :C["learn_days"]])


@pytest.fixture(scope="module")
def got(asks, m):
    return {r: score(C, m, asks, r, D["extra"][r], TEST) for r in RULES}


def test_saved_results_are_current(got):
    for r in RULES:
        assert got[r] == pytest.approx(D["table"][f"{r}-all"])


def test_looking_at_the_jar_wastes_less_and_turns_fewer_away(got):
    assert got["jar"]["waste"] < 0.35 * got["card"]["waste"]
    assert got["jar"]["lost"] < 0.35 * got["learned"]["lost"]
    assert got["jar"]["pots"] < 4.5


def test_the_forecast_helps_only_a_little(got):
    assert 0.8 * got["own"]["cost"] < got["learned"]["cost"] < got["own"]["cost"]


def test_forecast_learned_that_rain_costs_sales(m):
    assert -0.45 < m["w"][7] < -0.2 and m["w"][5] == max(m["w"])


def test_every_cup_is_counted_once():
    ask = [2] * C["slots"]
    cooked = []

    def decide(t, jars, sold):
        q = 20 if t % 12 == 6 or t < 0 else 0
        return q

    def spy(t, jars, sold):
        q = decide(t, jars, sold)
        cooked.append(q)
        return q

    r = serve(C, ask, spy)
    assert r["sold"] + r["lost"] == sum(ask)
    assert r["sold"] + r["waste"] == sum(cooked)


def test_no_pearl_is_served_after_four_hours():
    ask = [0] * 40 + [1] * 32
    r = serve(C, ask, lambda t, jars, sold: 30 if t < 0 else 0)
    assert r["sold"] == 0 and r["waste"] == 30 and r["lost"] == 32


def test_web_page_gives_the_same_days(m):
    js = """import{RULES,store,day,serve,decider}from'./web/model.js';import{readFileSync}from'fs';
    const[c,mean,w,x]=JSON.parse(readFileSync(0,'utf8'));console.log(JSON.stringify(RULES.map(r=>[[0,60],[17,71],[88,83]].map(([i,d])=>
    {const s=serve(c,day(c,store(c,i),i,d),decider(c,{mean,w},r,i,d,x[r]));return[s.sold,s.lost,s.waste,s.pots]}))))"""
    out = subprocess.run(["node", "--input-type=module", "-e", js], cwd=ROOT, text=True, capture_output=True, check=True,
                         input=json.dumps([C, m["mean"].tolist(), m["w"].tolist(), D["extra"]])).stdout
    for r, row in zip(RULES, json.loads(out)):
        for (i, d), v in zip([(0, 60), (17, 71), (88, 83)], row):
            a = serve(C, day(C, store(C, i), i, d), decider(C, m, r, i, d, D["extra"][r]))
            assert v == [a["sold"], a["lost"], a["waste"], a["pots"]]
