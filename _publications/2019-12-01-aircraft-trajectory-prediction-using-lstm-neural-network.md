---
title: "Aircraft trajectory prediction using LSTM neural network with embedded convolutional layer"
collection: publications
category: conferences
area: enroute
permalink: /publication/2019-12-01-aircraft-trajectory-prediction-using-lstm-neural-network
excerpt: "Embeds convolutional layers in LSTM cells to predict a flight's track before takeoff from its filed plan and the convective weather along the route."
date: 2019-12-01
venue: "11th Annual Conference of the Prognostics and Health Management Society"
doi: "10.36001/phmconf.2019.v11i1.849"
authors: "<b>Pang, Y.</b>, Xu, N., & Liu, Y."
author_rank: 1
citation: "<b>Pang, Y.</b>, Xu, N., & Liu, Y. (2019). “Aircraft trajectory prediction using LSTM neural network with embedded convolutional layer.” <i>11th Annual Conference of the Prognostics and Health Management Society</i>."
bibtex: |
  @inproceedings{pang2019aircraft,
    title = {Aircraft trajectory prediction using LSTM neural network with embedded convolutional layer},
    author = {Pang, Y. and Xu, N. and Liu, Y.},
    booktitle = {11th Annual Conference of the Prognostics and Health Management Society},
    doi = {10.36001/phmconf.2019.v11i1.849},
    year = {2019}
  }
highlights:
  - value: "47.0%"
    label: "of predicted tracks were closer to the flown track than the filed plan"
  - value: "12.3%"
    label: "reduction in overall variance on held-out flights"
---

## The problem

Before takeoff, the best available description of a flight is its last filed plan. When storms sit along that route the aircraft will probably not follow it, and the plan becomes a poor prediction.

## How it works

We placed convolutional layers inside the cells of an LSTM network, so that each time step reads the convective weather around the planned position. The inputs are the last filed flight plan and the time-varying Echo Top weather map. The training target is the track that was flown.

## What we found

The data cover three months of flights from New York JFK to Los Angeles LAX, from November 2018 to early February 2019. On held-out flights, 47.0 percent of the predicted tracks were closer to the flown track than the filed plan was, and the overall variance fell by 12.3 percent. The method is not tied to this city pair.
