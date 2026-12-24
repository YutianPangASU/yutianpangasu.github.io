---
title: "PIGAT: Physics-Informed Graph Attention Transformer for Air Traffic State Prediction"
collection: publications
category: manuscripts
area: enroute
representative: true
permalink: /publication/2024-11-01-pigat-physics-informed-graph-attention-transformer-for
excerpt: "Predicts traffic states across the U.S. airport network by combining graph attention and Transformers with the differential equations of fluid queueing."
date: 2024-11-01
venue: "IEEE Transactions on Intelligent Transportation Systems"
code: "https://github.com/ymlasu/para-atm-collection/tree/master/air-traffic-prediction/PIGAT"
pages: "12561–12577"
volume: "25"
doi: "10.1109/tits.2024.3386128"
authors: "Xu, Q., <b>Pang, Y.</b>, Zhou, X., & Liu, Y."
author_rank: 2
citation: "Xu, Q., <b>Pang, Y.</b>, Zhou, X., & Liu, Y. (2024). “PIGAT: Physics-Informed Graph Attention Transformer for Air Traffic State Prediction.” <i>IEEE Transactions on Intelligent Transportation Systems</i>, 25, 12561–12577."
bibtex: |
  @article{xu2024pigat,
    title = {PIGAT: Physics-Informed Graph Attention Transformer for Air Traffic State Prediction},
    author = {Xu, Q. and Pang, Y. and Zhou, X. and Liu, Y.},
    journal = {IEEE Transactions on Intelligent Transportation Systems},
    volume = {25},
    pages = {12561--12577},
    doi = {10.1109/tits.2024.3386128},
    year = {2024}
  }
highlights:
  - value: "36"
    label: "major U.S. airport hubs in the evaluation"
  - value: "8"
    label: "baseline models outperformed"
---

## The problem

Delay at one airport spreads to others, and the pattern of influence changes through the day. A purely statistical model can fit the history and still violate basic flow conservation.

## How it works

PIGAT combines three elements. Graph attention layers learn how airports affect each other, temporal Transformers follow the evolution of each airport, and a dynamic graph generator updates the network structure as conditions change. Differential equations from fluid queueing theory enter the loss function, which ties the predictions to the physics of traffic flow.

## What we found

On real traffic data from 36 major U.S. airport hubs, the model outperformed eight baselines. The code is public.
