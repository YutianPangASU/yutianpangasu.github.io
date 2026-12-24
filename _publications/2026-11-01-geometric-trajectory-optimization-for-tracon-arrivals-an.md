---
title: "Geometric Trajectory Optimization for TRACON Arrivals: An NLP Approach with ATC Vectoring Maneuver Modeling"
collection: publications
category: conferences
area: tracon
permalink: /publication/2026-11-01-geometric-trajectory-optimization-for-tracon-arrivals-an
excerpt: "Models how controllers stretch arrival paths as exact geometry, so an optimizer can choose each aircraft's path extension and speeds directly. In simulated Atlanta arrivals, landing separation holds until demand approaches the physical limit of the runway."
date: 2026-11-01
venue: "Annual Modeling and Simulation Conference 2026"
arxiv: "https://arxiv.org/abs/2604.18454"
authors: "<b>Pang, Y.</b>, Delahaye, D., & Clarke, J."
author_rank: 1
pin: 3
citation: "<b>Pang, Y.</b>, Delahaye, D., & Clarke, J. (2026). “Geometric Trajectory Optimization for TRACON Arrivals: An NLP Approach with ATC Vectoring Maneuver Modeling.” <i>Annual Modeling and Simulation Conference 2026</i>."
bibtex: |
  @inproceedings{pang2026geometric,
    title = {Geometric Trajectory Optimization for TRACON Arrivals: An NLP Approach with ATC Vectoring Maneuver Modeling},
    author = {Pang, Y. and Delahaye, D. and Clarke, J.},
    booktitle = {Annual Modeling and Simulation Conference 2026},
    year = {2026},
    eprint = {2604.18454},
    archivePrefix = {arXiv},
    primaryClass = {math.OC},
    url = {https://arxiv.org/abs/2604.18454}
  }
header:
  teaser: publications/2026-11-01-geometric-trajectory-optimization-for-tracon-arrivals-an.gif
figure_caption: "One simulated arrival push into Atlanta. Each dot is an aircraft on its optimized path from one of four entry fixes to the final approach fix (FAF). Green lines connect successive landings that are well separated."
figure_alt: "Animated map of aircraft following extended paths from four entry fixes to the final approach fix"
highlights:
  - value: "54.5 per hour"
    label: "theoretical landing limit of the runway at 66 seconds of separation"
  - value: "near zero"
    label: "separation violations below that limit across 1,000 Monte Carlo runs"
  - value: "no holding"
    label: "delay is absorbed by speed changes and path extension inside the terminal area"
---

## The problem

When arrivals bunch up near an airport, controllers often delay an aircraft by letting it fly farther out before it turns toward the runway. The maneuver is known as the trombone because the path slides in and out. Many scheduling models treat that delay as a number of seconds or assume a fixed path length. The schedule can then call for a turn that the airspace or the aircraft does not allow.

## How it works

We write the trombone as geometry. Each arrival flies a straight leg, a turn of fixed radius, and a final segment whose length is the decision variable. The tangent point and the turn angle have closed-form expressions, so path length and arrival time follow directly from the extension.

{% include pubfig.html src="/images/publications/2026-11-01-geometric-trajectory-optimization-geometry.webp" alt="Path geometry diagrams for northwest and northeast arrivals" caption="Path geometry for arrivals from the northwest (left) and northeast (right). The red line is the straight leg d<sub>L</sub> followed by the turn d<sub>θ</sub>, and the orange segment is the extension d<sub>i</sub> before the final approach fix (FAF) BURNY." %}

A single nonlinear program then selects the extension and three segment speeds for every aircraft. It places separation first, runway throughput second, and path length third. Aircraft land in first-come, first-served order, and speed cannot increase from one segment to the next.

{% include pubfig.html src="/images/publications/2026-11-01-geometric-trajectory-optimization-snapshot.webp" alt="Map of 24 aircraft with extended paths merging onto the final approach" caption="A congested moment in one simulated scenario, with 24 aircraft in the terminal area. Speeds are restricted to 10 knot steps. The turns toward the runway have moved far upstream to create the required spacing." %}

## What we found

We ran 1,000 simulated hours with arrival rates sampled at random for four entry fixes. Two regimes appear. As landings approach the runway limit, the optimizer stretches paths more and more while keeping violations close to zero. Past the limit, no combination of stretching and speed control can separate every pair, and violations rise sharply. The model reports how large they are instead of returning no solution.

{% include pubfig.html src="/images/publications/2026-11-01-geometric-trajectory-optimization-monte-carlo.webp" alt="Scatter plot of separation violations and total path stretch against landing rate" caption="Each simulated hour contributes one blue point (share of separation violations, left axis) and one green point (total path stretch, right axis). The dashed line marks the theoretical limit of 54.5 landings per hour at 66 seconds of separation." %}

The behavior resembles controller practice, where speed adjustments absorb small delays and path stretching takes over when more spacing is needed.

## Limits

The landing order is fixed. Under first-come, first-served, some trailing aircraft are pushed to their longest extension even when a swap would serve the group better. The model also uses one separation value for all aircraft and leaves out wind. Our journal article, [Trajectory-Based Optimization for Air Traffic Control in the Terminal Maneuvering Area](/publication/2026-07-01-trajectory-based-optimization-for-air-traffic-control), adds reordering, mixed aircraft sizes, and wind.
