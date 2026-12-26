# Four good hours

> **How many bubble tea pearls should each store cook?** Looking at the jar and cooking smaller pots throws out 10 cups a day instead of 39.

Cooked tapioca pearls take an hour to make and stay soft for about four. A bubble tea store that cooks too few turns people away. One that cooks too many throws them out. How much should each store cook, and when?

**[Open the tea counter](https://harshpaswanpro.github.io/four-good-hours/)**

![A tea counter with a round window, a copper pot and jars of pearls](assets/counter.jpg)

**Run the counter for one day.** The clock moves, the sky outside the window changes, and every pearl in the jars can be seen. Choose when to light the stove and for how many cups. Then compare four plans in 120 stores.

![Afternoon at the counter, one jar is almost too old](assets/play.jpg)
![Four tall jars with the pearls that four plans throw away](assets/compare.jpg)

## Why I made it

In November 2026 an Indian bubble tea chain said that it runs [120 stores and plans 250 to 300](https://www.restaurantindia.in/news/boba-bhai-raises-18-million-targets-300-outlets-in-next-12-months.n17694) within a year. New stores differ in size and in busy hours, but cooked pearls get hard after [about four hours](https://bubblepanda.com/blogs/instructions/how-long-do-tapioca-pearls-last) everywhere. I wondered if one cooking plan can work for all of them. I do not know how any real chain does it.

## What it found

Average of one day in one store, 120 simulated stores, 28 days that the plans had not seen:

| Plan | Cups thrown out | Customers turned away | Pots |
|---|---|---|---|
| One plan for every store | 39 | 4.0 | 3 |
| Each store's own plan | 19 | 3.2 | 3 |
| Own plan with a forecast | 17 | 2.4 | 3 |
| Look at the jar, cook a smaller pot when it will not last | 10 | 0.7 | 4.2 |

- **One plan fails in two ways.** The 30 quietest stores throw out 59 cups a day, and the 30 busiest turn away 14 customers.
- **Each store's own past sales fix half of the waste.** No machine learning is needed for that step.
- **The forecast helped less than I expected.** It knows the weekday and the rain, but three big pots leave no room to react.
- **Looking at the jar helps most,** and costs about one more pot a day.

![Cups thrown out and customers turned away for each plan](assets/plans.png)

## How it works

- `src/pearls/model.py` makes 120 stores with their own size and busy hours, and plays each day in steps of ten minutes. There is one pot. The oldest pearls are served first.
- The forecast is a Poisson regression on weekday and rain, learned from 56 days.
- Each plan may cook a little extra. That extra was chosen on the learning days only.
- `web/` runs the same model in the browser. A test checks that it matches Python.

```
pip install -e ".[dev]"
python -m pearls       # writes reports/, assets/plans.png and web/data.json
pytest -q
npm install && npm run build
```

## Limits

All sales and costs are made up (`config.yml`). I had no company data. A real kitchen is busy at 6 pm, and looking at the jar needs a person or a scale that does it on time. A real trial would start in five stores with a simple count: cups cooked, cups thrown out, and how often a drink was refused.

A practice project by Harsh Paswan. Not connected to any company.

**[See all my projects](https://harshpaswanpro.github.io/)** in one room.
