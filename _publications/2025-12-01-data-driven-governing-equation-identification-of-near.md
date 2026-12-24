---
title: "Data-driven governing equation identification of near terminal air traffic flow dynamics"
collection: publications
category: manuscripts
area: tracon
permalink: /publication/2025-12-01-data-driven-governing-equation-identification-of-near
excerpt: "Learns the partial differential equations behind traffic flow near an airport from trajectory data, then uses them to forecast delay."
date: 2025-12-01
venue: "Journal of Air Transport Management"
pages: "102871"
volume: "129"
doi: "10.1016/j.jairtraman.2025.102871"
authors: "Xu, Q., <b>Pang, Y.</b>, Zhang, Z., & Liu, Y."
author_rank: 2
citation: "Xu, Q., <b>Pang, Y.</b>, Zhang, Z., & Liu, Y. (2025). “Data-driven governing equation identification of near terminal air traffic flow dynamics.” <i>Journal of Air Transport Management</i>, 129, 102871."
bibtex: |
  @article{xu2025data,
    title = {Data-driven governing equation identification of near terminal air traffic flow dynamics},
    author = {Xu, Q. and Pang, Y. and Zhang, Z. and Liu, Y.},
    journal = {Journal of Air Transport Management},
    volume = {129},
    pages = {102871},
    doi = {10.1016/j.jairtraman.2025.102871},
    year = {2025}
  }
---

## The problem

Deep learning predicts arrival delay well when data are plentiful, but it does not explain the flow it predicts. Classical flow equations do, although nobody knows in advance which equation fits the traffic around a given airport.

## How it works

We estimated the distribution of travel times from aircraft trajectories and density. Sparse regression then identified the partial differential equations that best describe how density and travel time evolve. The learned equations were embedded in a physics-informed neural network that makes the final prediction.

## What we found

Experiments on real traffic data support both steps, the identification of the governing equations and the forecast of flight delay. The result is easier to interpret than a purely data-driven model.
