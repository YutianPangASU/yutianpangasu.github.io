---
title: "Trajectory-Based Co-Optimization of Arrival Scheduling and Descent Path Design in the Terminal Maneuvering Area"
collection: publications
category: underreview
area: tracon
representative: true
permalink: /publication/2026-11-01-trajectory-based-co-optimization-of-arrival-scheduling
excerpt: "Commits each arriving aircraft to one verified trajectory, choosing the landing order, the lateral path extension, and the descent design together. On the published arrival flows to Atlanta Runway 8L, the co-optimized descents save 9 to 21 percent of fleet fuel."
date: 2026-11-01
venue: "Under review at Aerospace Science and Technology"
arxiv: "https://arxiv.org/abs/2609.03234"
authors: "<b>Pang, Y.</b>*, Delahaye, D., & Clarke, J."
author_rank: 1
citation: "<b>Pang, Y.</b>*, Delahaye, D., & Clarke, J. (2026). “Trajectory-Based Co-Optimization of Arrival Scheduling and Descent Path Design in the Terminal Maneuvering Area.” <i>Aerospace Science and Technology</i>."
bibtex: |
  @unpublished{pang2026trajectoryb,
    title = {Trajectory-Based Co-Optimization of Arrival Scheduling and Descent Path Design in the Terminal Maneuvering Area},
    author = {Pang, Y. and Delahaye, D. and Clarke, J.},
    note = {Under review at Aerospace Science and Technology},
    year = {2026},
    eprint = {2609.03234},
    archivePrefix = {arXiv},
    primaryClass = {eess.SY},
    url = {https://arxiv.org/abs/2609.03234}
  }
header:
  teaser: publications/2026-11-01-trajectory-based-co-optimization-of-arrival-scheduling.png
figure_caption: "Runway 8L arrivals at Atlanta in east flow, rendered as a terminal radar display. Left: current operations, where the six published arrival flows merge onto the final approach course under radar vectoring. Right: the proposed 4D trajectory-based arrival manager, where each arrival receives at its metering gate a committed lateral path, descent design, and scheduled time at the final approach fix, with the committed vertical profile of one aircraft inset."
highlights:
  - value: "15 to 23%"
    label: "fleet fuel saved below saturation when aircraft descend freely"
  - value: "9 to 21%"
    label: "fleet fuel saved on the six published Runway 8L arrival flows"
  - value: "at most 4%"
    label: "of fleet fuel variance is explained by wind, although wind moves a single descent by 34 to 81%"
---

## The problem

Arrival schedulers and descent procedures are usually designed apart. A scheduler reduces each aircraft to a travel time and hands out landing times. A fuel-efficient descent is then tuned one aircraft at a time, with the schedule taken as given. Both decide where an arriving aircraft absorbs its delay, so a scheduler built this way cannot see that a slower, earlier-configuring descent may cost less fuel than extra level track miles.

## How it works

Every arrival receives one plan at its metering gate. The plan fixes the lateral path extension, the distance at which the aircraft captures the glideslope, and the speeds at which the flaps deploy.

- **Offline**, each candidate idle-thrust descent is planned backward from the runway with the wind included, then flown forward in a six-degree-of-freedom simulation. The simulation returns descent time, fuel burn, minimum track length, and whether the approach is stabilized.
- **Online**, a rolling-horizon scheduler looks these results up and commits one descent and one extension per aircraft. It resolves safety first, then fuel, then delay, under pair-specific wake separation and the wind observed at entry.

{% include pubfig.html src="/images/publications/2026-11-01-trajectory-based-co-optimization-of-arrival-scheduling.gif" alt="Animated co-optimized arrival run in the terminal area" caption="Animated co-optimized arrival run in the terminal area: lateral tracks with the synchronized vertical profile of the delayed deceleration approach." %}

{% include pubfig.html src="/images/publications/2026-11-01-trajectory-based-co-optimization-of-arrival-scheduling-menu.png" alt="Stabilized design menus of descent time versus fuel" caption="Stabilized design menus at the zero-wind node: descent time to the final approach fix versus fuel to the threshold for every lattice design. Stars mark the fuel-optimal designs, the cross marks the CDA Baseline, and the joint commitment trades along these clouds when absorbing separation delay." %}

{% include pubfig.html src="/images/publications/2026-11-01-trajectory-based-co-optimization-of-arrival-scheduling-profiles.png" alt="Descent profiles of the fuel-optimal CDA and DDA designs" caption="Descent profiles at the zero-wind node for a B737-800 (left) and an A340-300 (right): altitude, CAS, flap setting, and cumulative fuel for the fuel-optimal CDA and the fuel-optimal DDA. The DDA stays clean at the 240 kt hold CAS deepest into the arrival and deploys the landing flap on the final segment." %}

## Case study 1: free descents into Atlanta

With no charted altitude restrictions, co-optimized continuous descents save about 15 percent of fleet fuel below saturation, and delayed deceleration saves about 23 percent. Allowing each aircraft to move up to two places in the landing order keeps the savings nearly flat through saturation. It also cuts the mean separation shortfall by a factor of about five at 48 aircraft per hour and about three at 60.

{% include pubfig.html src="/images/publications/2026-11-01-trajectory-based-co-optimization-of-arrival-scheduling-paths.png" alt="Committed lateral paths under the CDA Baseline and the co-optimized DDA" caption="Committed lateral paths for one scenario with 27 aircraft arriving from the four corner fixes, under the CDA Baseline (left) and the co-optimized DDA (right). Each path is colored by its committed base-leg extension, and the dotted circle marks the 30 nmi TRACON boundary." %}

{% include pubfig.html src="/images/publications/2026-11-01-trajectory-based-co-optimization-of-arrival-scheduling-timeline.png" alt="FAF landing timeline for a congested scenario" caption="FAF landing timeline for a congested 60 aircraft per hour scenario, comparing the Baseline continuous descent (top) with the co-optimized delayed deceleration (bottom). The Baseline saturates its delay authority late in the arrival push and lands four aircraft with separation shortfalls totaling 392 s, whereas the co-optimized schedule absorbs the same demand with a single 20 s shortfall while burning 22% less fleet fuel." %}

{% include pubfig.html src="/images/publications/2026-11-01-trajectory-based-co-optimization-of-arrival-scheduling-savings.png" alt="Fleet fuel saving versus arrival rate" caption="Average fleet fuel saving relative to the CDA Baseline, paired per scenario, versus aircraft gate arrival rate for the CDA family (left) and the DDA family (right) under the FEFS, FOFFS, and FOFFS-CPS scheduling policies." %}

## Case study 2: the published Runway 8L flows

The charted altitude floors remove 31 percent of the candidate designs. Continuous descents then save 9 to 10 percent of fleet fuel, while delayed deceleration keeps a saving of 20 to 21 percent. Delay authority is unequal across the six flows, and the scheduler draws most of it from the near-side flows.

{% include pubfig.html src="/images/publications/2026-11-01-trajectory-based-co-optimization-of-arrival-scheduling-case2-paths.png" alt="Committed paths on the six published Runway 8L arrival flows" caption="The six published Runway 8L arrival flows with the committed paths of one 27 aircraft scenario: current practice (left) against the co-optimized delayed deceleration (right). The two schedules spend almost the same total extension, yet the co-optimized fleet burns 20.8% less fuel." %}

## Wind and noise

Wind changes the fuel of an individual descent by 34 to 81 percent, yet it explains at most 4 percent of the variance in fleet fuel, because aircraft-specific effects average out across a scenario. On a common 3.0 degree final, the two descent types leave noise footprints within a few percent of each other. The quieter descents reported in earlier delayed-deceleration trials therefore appear to come largely from the steeper final flown with them.

{% include pubfig.html src="/images/publications/2026-11-01-trajectory-based-co-optimization-of-arrival-scheduling-wind-fuel.png" alt="Descent fuel versus along-track wind for each airframe" caption="Descent fuel of the wind-aware plan versus the along-track wind at 10,000 ft for each airframe, comparing the baseline trigger schedule with the fuel-optimal stabilized CDA and DDA designs. Crosses mark the wind nodes at which the fuel-optimal design changes." %}

{% include pubfig.html src="/images/publications/2026-11-01-trajectory-based-co-optimization-of-arrival-scheduling-noise.png" alt="Cumulative noise footprints of the co-optimized CDA and DDA" caption="Cumulative maximum noise footprint of the congested scenario: the co-optimized CDA (left) and the co-optimized DDA (center) on a shared color scale with the 55 and 65 dBA contours outlined, and the difference between the two over the exposed area (right)." %}

## Related studies

The lateral scheduler that this work extends is [Trajectory-Based Optimization for Air Traffic Control in the Terminal Maneuvering Area](/publication/2026-07-01-trajectory-based-optimization-for-air-traffic-control). The single-aircraft descent designs come from [Optimal TRACON Descent Procedures under Wind Uncertainty and Fuel Savings Factors](/publication/2026-10-01-fuel-optimal-stochastic-optimization-of-delayed-deceleration).

*This work was supported by the NASA University Leadership Initiative project "Autonomous Aerial Cargo Operations at Scale" (80NSSC21M071).*
