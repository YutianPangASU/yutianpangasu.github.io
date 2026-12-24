---
title: "Air Traffic Density Prediction using Bayesian Ensemble Graph Attention Network (BEGAN)"
collection: publications
category: manuscripts
area: enroute
permalink: /publication/2023-09-01-air-traffic-density-prediction-using-bayesian-ensemble
excerpt: "Forecasts air traffic density near busy terminals with its uncertainty, by combining Bayesian graph attention models trained on overlapping sections of airspace."
date: 2023-09-01
venue: "Transportation Research Part C: Emerging Technologies"
pages: "104225"
volume: "153"
doi: "10.1016/j.trc.2023.104225"
authors: "Xu, Q., <b>Pang, Y.</b>, & Liu, Y."
author_rank: 2
citation: "Xu, Q., <b>Pang, Y.</b>, & Liu, Y. (2023). “Air Traffic Density Prediction using Bayesian Ensemble Graph Attention Network (BEGAN).” <i>Transportation Research Part C: Emerging Technologies</i>, 153, 104225."
bibtex: |
  @article{xu2023air,
    title = {Air Traffic Density Prediction using Bayesian Ensemble Graph Attention Network (BEGAN)},
    author = {Xu, Q. and Pang, Y. and Liu, Y.},
    journal = {Transportation Research Part C: Emerging Technologies},
    volume = {153},
    pages = {104225},
    doi = {10.1016/j.trc.2023.104225},
    year = {2023}
  }
---

## The problem

Traffic density near a busy terminal changes with interactions across the surrounding airspace, and it is not deterministic. Flow managers need the likely density and its spread.

## How it works

BEGAN divides a large airspace into overlapping sections and trains a model on each. A graph attention network captures how neighboring grid cells influence one another, and an LSTM follows the change over time. The predicted distributions are then combined into a single forecast for the whole region.

## What we found

The model was evaluated around Atlanta (KATL) and Orlando (KMCO). In tightly controlled airspace, adding known rules and operating knowledge to the learning improved the result.
