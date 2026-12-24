---
title: "Trajectory-Based Optimization for Air Traffic Control in the Terminal Maneuvering Area"
collection: publications
category: manuscripts
area: tracon
permalink: /publication/2026-07-01-trajectory-based-optimization-for-air-traffic-control
excerpt: "Gives each arriving aircraft a flyable path and speed plan, not only a landing time. In simulated Atlanta arrivals, ordering aircraft by when they can reach the final approach, with small position swaps, shortens paths, saves fuel, and keeps separation at higher demand."
date: 2026-07-01
venue: "Transportation Research Part C: Emerging Technologies"
pub_year: "2027"
pages: "106053"
volume: "194"
doi: "10.1016/j.trc.2026.106053"
arxiv: "https://arxiv.org/abs/2604.17776"
authors: "<b>Pang, Y.</b>*, Delahaye, D., & Clarke, J."
author_rank: 1
representative: true
citation: "<b>Pang, Y.</b>*, Delahaye, D., & Clarke, J. (2027). “Trajectory-Based Optimization for Air Traffic Control in the Terminal Maneuvering Area.” <i>Transportation Research Part C: Emerging Technologies</i>, 194, 106053."
bibtex: |
  @article{pang2027trajectory,
    title = {Trajectory-Based Optimization for Air Traffic Control in the Terminal Maneuvering Area},
    author = {Pang, Y. and Delahaye, D. and Clarke, J.},
    journal = {Transportation Research Part C: Emerging Technologies},
    volume = {194},
    pages = {106053},
    doi = {10.1016/j.trc.2026.106053},
    year = {2027},
    eprint = {2604.17776},
    archivePrefix = {arXiv},
    primaryClass = {eess.SY},
    url = {https://www.sciencedirect.com/science/article/pii/S0968090X26005395}
  }
header:
  teaser: publications/2026-07-01-trajectory-based-optimization-for-air-traffic-control.gif
figure_caption: "Rolling horizon scheduling over a simplified Atlanta terminal area. Each dot is an aircraft colored by its entry gate, and its path is fixed once, when it enters. Green lines connect successive landings that are well separated at the final approach fix (FAF)."
figure_alt: "Animated map of aircraft converging from four gates onto one final approach"
highlights:
  - value: "200,000"
    label: "Monte Carlo runs across demand, wind, scheduling policy, and control resolution"
  - value: "40 per hour"
    label: "arrival rate below which every policy keeps separation violations essentially at zero"
  - value: "under 2 s"
    label: "average solve time per arriving aircraft when swaps are limited to two positions"
---

## The problem

Around a busy airport, controllers turn several streams of arrivals into one evenly spaced line for the runway. Most scheduling models represent each route as a chain of links with travel times, so their output is a list of target times. The turns and speeds that meet those times are left open, and a given aircraft may not be able to fly them.

## How it works

We describe each arrival with the geometry a controller would use: a straight leg from the entry gate, a constant radius turn, and a final segment that can be extended upstream. The arrival time then becomes a smooth function of the extension and the three segment speeds, which an optimizer can handle directly.

{% include pubfig.html src="/images/publications/2026-07-01-trajectory-based-optimization-geometry.webp" alt="Two circular airspace diagrams showing direct paths and an extended path to the final approach fix" caption="Arrival geometry for Runway 9R at Atlanta. Left: every aircraft flies its shortest path from its entry gate and turns once to the final approach fix BURNY. Right: one aircraft joins the final farther upstream, by an extension d<sub>i</sub>, to create landing spacing." %}

Each time an aircraft enters, the scheduler looks ahead at the traffic about to arrive, chooses a landing order, and commits the new aircraft to one path and speed plan. Safety comes first in the objective, followed by throughput, delay, and path length. We compared three ways to set the order:

- **First entry, first served (FEFS)** follows the order of entry into the terminal area.
- **First on final, first served (FOFFS)** follows the earliest time each aircraft could reach the final approach.
- **Constrained position shifting (CPS)** starts from the second rule and lets an aircraft move by at most *k* places, for example to avoid a small aircraft landing behind a heavy one.

The simulated fleet mixes heavy, large, and small aircraft with pair-specific wake separation, and every scenario is flown under sampled wind.

## What we found

Ordering by time to the final approach requires less path stretch than ordering by entry at every traffic level tested. Position shifting reduces it further. Separation violations stay near zero for all policies up to about 40 arrivals per hour, then grow fastest under FEFS and slowest under CPS.

{% include pubfig.html src="/images/publications/2026-07-01-trajectory-based-optimization-stretch-separation.webp" alt="Two line charts of path stretch and separation violation against arrival rate for five policies" caption="Average path stretch (left) and average separation violation (right) against the arrival rate at the entry gates, with path extensions in 1.0 nautical mile steps and speeds in 5 knot steps. Error bars show the effect of wind." %}

Most of the gain from swapping comes from the first position, and a third adds little. The third is also expensive, since solve time climbs steeply above 50 arrivals per hour. We therefore suggest two positions as the practical setting. Two fuel models, BADA and OpenAP, rank the policies in the same order.

{% include pubfig.html src="/images/publications/2026-07-01-trajectory-based-optimization-runtime-fuel.webp" alt="Two line charts of solve time and fuel per aircraft against arrival rate for five policies" caption="Average solve time per entering aircraft (left) and average fuel per aircraft from two fuel models (right), for the same control resolution." %}

## Limits

The study feeds one runway from all four gates, which is a deliberately demanding simplification of a parallel runway airport. The vertical profile is fixed and serves only to estimate fuel. The follow-up work, [Trajectory-Based Co-Optimization of Arrival Scheduling and Descent Path Design](/publication/2026-11-01-trajectory-based-co-optimization-of-arrival-scheduling), optimizes the descent as well. A simpler version of the path model, without reordering or wind, appears in [Geometric Trajectory Optimization for TRACON Arrivals](/publication/2026-11-01-geometric-trajectory-optimization-for-tracon-arrivals-an).

*This work was supported by the NASA University Leadership Initiative project "Autonomous Aerial Cargo Operations at Scale" (80NSSC21M071).*
