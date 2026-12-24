---
title: "Optimal TRACON Descent Procedures under Wind Uncertainty and Fuel Savings Factors"
collection: publications
category: underreview
area: tracon
permalink: /publication/2026-10-01-fuel-optimal-stochastic-optimization-of-delayed-deceleration
excerpt: "Designs a published descent procedure that saves fuel across uncertain winds while keeping approaches stabilized. An optimized 3.5 degree descent burns 11 to 21 percent less expected fuel than an optimized 3 degree continuous descent, mostly because of the steeper glideslope."
date: 2026-10-01
venue: "Under review at AIAA Journal of Aircraft"
arxiv: "https://arxiv.org/abs/2608.22480"
authors: "<b>Pang, Y.</b>* & Clarke, J."
author_rank: 1
representative: true
citation: "<b>Pang, Y.</b>* & Clarke, J. (2026). “Optimal TRACON Descent Procedures under Wind Uncertainty and Fuel Savings Factors.” <i>AIAA Journal of Aircraft</i>."
bibtex: |
  @unpublished{pang2026fuel,
    title = {Optimal TRACON Descent Procedures under Wind Uncertainty and Fuel Savings Factors},
    author = {Pang, Y. and Clarke, J.},
    note = {Under review at AIAA Journal of Aircraft},
    year = {2026},
    eprint = {2608.22480},
    archivePrefix = {arXiv},
    primaryClass = {eess.SY},
    url = {https://arxiv.org/abs/2608.22480}
  }
header:
  teaser: publications/2026-10-01-fuel-optimal-stochastic-optimization-of-delayed-deceleration.png
figure_caption: "Case study corridor (blue): arrivals from GALVN to Runway 8L at Atlanta, with leg lengths in nautical miles and published altitude limits in feet. Gray lines show the other arrival routes to the same runway."
figure_alt: "Map of the arrival routes to Runway 8L at Atlanta with the case study corridor highlighted"
highlights:
  - value: "11 to 21%"
    label: "less expected fuel for the optimized 3.5° delayed-deceleration descent than for the optimized 3° continuous descent"
  - value: "0.3 to 3.9%"
    label: "saved by delayed deceleration alone, comparing both procedures on the same 3.5° final"
  - value: "2 to 17%"
    label: "saved by optimized flap speeds compared with fixed flap rules"
  - value: "95%"
    label: "minimum probability of a stabilized approach required of every design"
---

## The problem

An aircraft that stays fast for longer on its way down, with its flaps still retracted, burns less fuel. Flight demonstrations of this delayed deceleration approach reported substantial savings, but they also used a steeper final of 3.77 degrees in place of the usual 3 degrees. Because both changes were flown together, their separate contributions remained unclear. A practical complication is that a descent procedure is published once and then flown in whatever wind the day brings.

## How it works

We compare three procedures. The continuous descent approach (CDA) slows down early and reaches the glideslope fully configured. The delayed deceleration approach (DDA) slows down late, on a level segment. We propose a third, the continuous-descent delayed deceleration approach (CDDA), which slows down late without leveling off.

{% include pubfig.html src="/images/publications/2026-10-01-fuel-optimal-stochastic-procedures.webp" alt="Schematic vertical profiles of three descent procedures meeting at one glideslope capture point" caption="Schematic vertical profiles of the three procedures at a common glideslope capture point. The vertical scale is exaggerated." %}

For each procedure we choose the distance at which the aircraft captures the glideslope and the speeds at which its flaps deploy. The objective is expected fuel over a distribution of along-track winds, and at least 95 percent of approaches must be stabilized by 1,000 feet above the airport. An optimal control argument reduces the choices to a few hundred candidates per aircraft, so each can be flown in a six-degree-of-freedom simulation at every wind level.

{% include pubfig.html src="/images/publications/2026-10-01-fuel-optimal-stochastic-speed-profile.webp" alt="Airspeed against distance from the runway for two procedures under three winds" caption="Calibrated airspeed (CAS) of a B737-800 on a 3 degree final under no wind, tailwind, and headwind. The CDDA (dashed) holds its descent speed a few nautical miles longer than the CDA (solid)." %}

## What we found

| Aircraft | 3° CDA (kg) | 3.5° CDDA (kg) | Fuel saving |
|---|---|---|---|
| A319 | 193.3 | 169.7 | 12.2% |
| B737-800 | 293.8 | 233.0 | 20.7% |
| B767-400 | 555.1 | 482.5 | 13.1% |
| A340-300 | 750.4 | 669.0 | 10.8% |

*Expected fuel from the corridor entry to the runway, with both procedures optimized.*

Most of this saving comes from the angle. Changing only the final of the CDA from 3 to 3.5 degrees already saves 8 to 18 percent. Delayed deceleration adds only 0.3 to 3.9 percent when both procedures fly the 3.5 degree final, and 2.6 to 7.7 percent on the 3 degree final. Flap timing is a separate source of savings, worth 2 to 17 percent against fixed flap rules.

{% include pubfig.html src="/images/publications/2026-10-01-fuel-optimal-stochastic-architecture-angle.webp" alt="Bar chart of expected fuel for two procedures at three final angles and four aircraft" caption="Expected fuel of the optimized CDA and CDDA at three final angles. White labels give the change of the CDDA relative to the CDA at the same angle." %}

{% include pubfig.html src="/images/publications/2026-10-01-fuel-optimal-stochastic-wind-sweep.webp" alt="Fuel against wind for a B737-800 on two final angles" caption="Fuel of the optimized CDA for a B737-800 on a 3 degree and a 3.5 degree final. The steeper final burns less fuel at every wind tested." %}

A 3.5 degree final is the steepest that current United States criteria allow for all four aircraft. At 3.77 degrees, the B767-400 descends faster than the 1,000 feet per minute guideline for stabilized approaches even in calm air. The level segment of the DDA mainly serves as a buffer against tailwinds.

## Limits

Wind is reduced to one component along a single straight-in corridor, without crosswind or gusts, and each aircraft has a fixed landing mass. Finals steeper than about 3.25 degrees are outside current autoland certification, and publishing one to save fuel would need regulatory approval. The fleet-level use of these descents is studied in [Trajectory-Based Co-Optimization of Arrival Scheduling and Descent Path Design](/publication/2026-11-01-trajectory-based-co-optimization-of-arrival-scheduling).

*This work was supported by the NASA University Leadership Initiative project "Autonomous Aerial Cargo Operations at Scale" (80NSSC21M071).*
