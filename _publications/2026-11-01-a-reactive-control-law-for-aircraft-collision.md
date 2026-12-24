---
title: "Noncommunicative Collision Avoidance in Dense Air Traffic: Conflict Analysis Under Increasing Demand"
collection: publications
category: underreview
area: tracon
permalink: /publication/2026-11-01-a-reactive-control-law-for-aircraft-collision
excerpt: "A reactive heading law for aircraft that must resolve conflicts with no coordination messages. At the highest en route demands tested, it reduces losses of separation by 23 to 51 percent compared with no avoidance, with mean path increases below one percent."
date: 2026-11-01
venue: "Under review at AIAA Journal of Guidance, Control, and Dynamics"
authors: "<b>Pang, Y.</b>*, Kendall, A., & Clarke, J."
author_rank: 1
citation: "<b>Pang, Y.</b>*, Kendall, A., & Clarke, J. (2026). “Noncommunicative Collision Avoidance in Dense Air Traffic: Conflict Analysis Under Increasing Demand.” <i>AIAA Journal of Guidance, Control, and Dynamics</i>."
bibtex: |
  @unpublished{pang2026noncommunicative,
    title = {Noncommunicative Collision Avoidance in Dense Air Traffic: Conflict Analysis Under Increasing Demand},
    author = {Pang, Y. and Kendall, A. and Clarke, J.},
    note = {Under review at AIAA Journal of Guidance, Control, and Dynamics},
    year = {2026}
  }
header:
  teaser: publications/2026-11-01-a-reactive-control-law-for-aircraft-collision.gif
figure_caption: "Two arrival streams crossing a hexagonal sector under the reactive heading law, with aircraft leaving through four exits. The animation shows a 40 nautical mile sector, smaller than the 100 nautical mile sector used in the study."
figure_alt: "Animated map of aircraft crossing a hexagonal sector and turning to avoid each other"
highlights:
  - value: "23 to 51%"
    label: "fewer losses of separation than with no avoidance, at the highest en route demands tested"
  - value: "under 1%"
    label: "mean increase in path length for en route aircraft"
  - value: "about 91%"
    label: "fewer losses than with no avoidance for small unmanned aircraft in the busiest three-stream crossing"
---

## The problem

Autonomous aircraft may need to keep apart when no communication is available, without exchanging intentions or agreeing on who gives way. A rule that works for one pair may still struggle in dense traffic, because a turn that resolves one conflict can create another with a third aircraft. We ask how a simple rule performs as demand grows.

## How it works

The law, which we call Vorticity, works in three steps. It acts only when two aircraft are closing and are predicted to pass too near each other within a set time. It then turns right by an amount that matches the missing separation. Finally, it holds that turn until the two aircraft stop closing. Since every aircraft turns the same way, no negotiation is needed.

{% include pubfig.html src="/images/publications/2026-11-01-a-reactive-control-law-geometry.webp" alt="Diagram of two aircraft in fixed and relative frames with the predicted closest approach" caption="How a conflict is predicted. Left: the positions and velocities of two aircraft. Right: the same encounter seen from the ownship. A conflict exists when the predicted closest approach falls inside the protected circle." %}

We tested it in simulation at two scales. A loss of separation means passing within 5 nautical miles for en route aircraft and within 50 feet for small unmanned aircraft. The comparison includes extensions with speed control and density adaptation, a published attraction and repulsion law, and traffic with no avoidance at all.

## What we found

At the highest en route demands tested, Vorticity records 23 to 51 percent fewer losses of separation than traffic with no avoidance, and paths grow by less than one percent on average. It also has fewer total losses than the attraction and repulsion law. That law, however, records fewer passes within 2.5 nautical miles, so total count and severity rank the two methods differently.

{% include pubfig.html src="/images/publications/2026-11-01-a-reactive-control-law-demand.webp" alt="Three line charts of losses of separation against traffic demand for six configurations" caption="Mean losses of separation (LOS) per run in the en route study as demand increases. Case 1 crosses two streams, Case 2 crosses three streams at one point, and Case 3 distributes three streams over several exits." %}

For small unmanned aircraft, Vorticity reduces losses by about 91 percent at the highest demand in the three-stream crossing. When routes are distributed, it averages fewer than one loss per run up to a nominal demand of 1,800 aircraft per hour.

Adding speed control or density adaptation does not consistently help. The extra maneuvers can create new encounters within a stream or near a shared exit.

## Limits

The simulations are planar and assume that each aircraft observes all others perfectly. Every aircraft follows the same law, so the results do not show how it would perform among aircraft that behave differently.

*This work was supported by the NASA University Leadership Initiative project "Autonomous Aerial Cargo Operations at Scale" (80NSSC21M071).*
