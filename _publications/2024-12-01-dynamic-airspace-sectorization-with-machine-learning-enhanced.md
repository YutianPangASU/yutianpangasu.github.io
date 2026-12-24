---
title: "Dynamic airspace sectorization with machine learning enhanced workload prediction and clustering"
collection: publications
category: manuscripts
area: enroute
permalink: /publication/2024-12-01-dynamic-airspace-sectorization-with-machine-learning-enhanced
excerpt: "Redraws airspace sectors as traffic changes, by predicting controller workload with a deep network and then clustering and refining the boundaries."
date: 2024-12-01
venue: "Journal of Air Transport Management"
pages: "102683"
volume: "121"
doi: "10.1016/j.jairtraman.2024.102683"
authors: "Xu, Q., <b>Pang, Y.</b>, & Liu, Y."
author_rank: 2
citation: "Xu, Q., <b>Pang, Y.</b>, & Liu, Y. (2024). “Dynamic airspace sectorization with machine learning enhanced workload prediction and clustering.” <i>Journal of Air Transport Management</i>, 121, 102683."
bibtex: |
  @article{xu2024dynamic,
    title = {Dynamic airspace sectorization with machine learning enhanced workload prediction and clustering},
    author = {Xu, Q. and Pang, Y. and Liu, Y.},
    journal = {Journal of Air Transport Management},
    volume = {121},
    pages = {102683},
    doi = {10.1016/j.jairtraman.2024.102683},
    year = {2024}
  }
---

## The problem

Sector boundaries are mostly fixed, but traffic is not. One controller team can be overloaded while the next has little to do.

## How it works

The framework first predicts how workload will develop, using WP-ConvLSTM, a deep network with attention. It then redraws the sectors in three steps: constrained K-means clustering divides the space, support vector machines generate clean boundaries, and an evolutionary algorithm adjusts them for flexibility and stability.

## What we found

Evaluated on real data from one of the busiest airspaces, the method improved workload prediction and sector management. Real-time data integration and changing traffic patterns are left for future work.

The method is also described in a [patent on dynamic airspace sectorization](/publication/2024-10-01-systems-and-methods-for-dynamic-airspace-sectorization).
