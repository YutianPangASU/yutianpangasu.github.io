---
title: "Aerodynamic Effects of Fuselage-Package Separation Distance on UAV Performance"
collection: publications
category: conferences
area: aam
permalink: /publication/2026-12-01-aerodynamic-effects-of-fuselage-package-separation-distance
excerpt: "Simulates how the gap between a drone's fuselage and an external package changes drag, lift, and pitching moment for two package shapes."
date: 2026-12-01
venue: "AIAA AVIATION 2026 Forum"
doi: "10.2514/6.2026-4760"
authors: "Bhujel, S., <b>Pang, Y.</b>, Snyder, P., Tang, C., & Hu, J."
author_rank: 2
citation: "Bhujel, S., <b>Pang, Y.</b>, Snyder, P., Tang, C., & Hu, J. (2026). “Aerodynamic Effects of Fuselage-Package Separation Distance on UAV Performance.” <i>AIAA AVIATION 2026 Forum</i>, DOI: 10.2514/6.2026-4760."
bibtex: |
  @inproceedings{bhujel2026aerodynamic,
    title = {Aerodynamic Effects of Fuselage-Package Separation Distance on UAV Performance},
    author = {Bhujel, S. and Pang, Y. and Snyder, P. and Tang, C. and Hu, J.},
    booktitle = {AIAA AVIATION 2026 Forum},
    doi = {10.2514/6.2026-4760},
    year = {2026}
  }
---

## The problem

A fixed-wing delivery drone often carries its package outside the body. The gap between the two changes the airflow, and with it the drag and the stability.

## How it works

We simulated the Skywalker X8 airframe with steady RANS equations and the SST k-ω turbulence model in ANSYS Fluent, for a rectangular and a cylindrical package at a range of separation distances.

## What we found

- **Drag.** With the rectangular package it does not change steadily with distance, because interference and exposure to the free stream compete. With the cylindrical package it rises gradually.
- **Lift.** At small spacing it increases for the rectangular package and decreases for the cylindrical one, then recovers at larger distances.
- **Pitching moment.** It becomes more negative with distance for both shapes, a stronger nose-down tendency.

The results give designers a basis for choosing the gap for a given package shape.
