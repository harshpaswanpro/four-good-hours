"""python -m pearls : writes reports/, assets/plans.png and web/data.json"""

import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import yaml

from .model import RULES, learn, score, tune, world

ROOT = Path(__file__).resolve().parents[2]
NAMES = {"card": "One plan for every store", "own": "Each store's own plan",
         "learned": "Own plan with a forecast", "jar": "Look at the jar"}


def main() -> None:
    c = yaml.safe_load((ROOT / "config.yml").read_text())
    asks = world(c)
    m = learn(c, asks[:, :c["learn_days"]])
    test = range(c["learn_days"], c["learn_days"] + c["test_days"])
    order = sorted(range(c["stores"]), key=lambda i: m["mean"][i].sum())
    groups = {"all": list(range(c["stores"])), "small": order[:30], "big": order[-30:]}
    extra = {r: tune(c, m, asks, r) for r in RULES}
    table = {f"{r}-{g}": score(c, m, asks, r, extra[r], test, who) for g, who in groups.items() for r in RULES}
    (ROOT / "reports").mkdir(exist_ok=True)
    (ROOT / "assets").mkdir(exist_ok=True)
    (ROOT / "reports/results.json").write_text(json.dumps({"results": table, "extra": extra}, indent=1))
    (ROOT / "web/data.json").write_text(json.dumps({"config": c, "table": table, "extra": extra,
                                                    "mean": m["mean"].round(5).tolist(), "w": m["w"].tolist()}))
    fig, ax = plt.subplots(1, 2, figsize=(9, 3.9), sharey=True)
    cols = ["#b9b2a3", "#8fb9a4", "#3f7d68", "#d9542b"]
    for a, k, t in ((ax[0], "waste", "Cups of pearls thrown away"), (ax[1], "lost", "Customers told there are none")):
        v = [table[f"{r}-all"][k] for r in RULES]
        a.barh([NAMES[r] for r in RULES], v, color=cols, height=0.62)
        for i, x in enumerate(v):
            a.text(x + max(v) * 0.02, i, f"{x:.1f}", va="center")
        a.set_title(t + ", a day in a store", loc="left", fontsize=10.5)
        a.set_xlim(0, max(v) * 1.15)
        a.spines[["top", "right"]].set_visible(False)
    ax[0].invert_yaxis()
    fig.tight_layout()
    fig.savefig(ROOT / "assets/plans.png", dpi=130)
    print(extra)
    for k, v in table.items():
        print(f"{k:14}", {a: round(b, 2) for a, b in v.items()})


if __name__ == "__main__":
    main()
