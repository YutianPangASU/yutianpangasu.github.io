---
title: "V-STAR: VectorNet-Augmented Spatio-Temporal Graph Transformer for Procedure-Aware Aircraft Trajectory Prediction"
collection: publications
category: underreview
area: tracon
permalink: /publication/2026-09-01-v-star-vectornet-augmented-spatio-temporal-attention
excerpt: "Gives an aircraft trajectory predictor the published departure procedures as an explicit input. On 29 days of Atlanta departures, average and final position errors fell by 25.3 and 27.9 percent relative to our earlier B-STAR model, which has no access to the procedures."
date: 2026-09-01
venue: "Under review at IEEE Transactions on Intelligent Transportation Systems"
authors: "<b>Pang, Y.</b>, Hu, J., Iyer, H., Zhao, X., & Clarke, J."
author_rank: 1
citation: "<b>Pang, Y.</b>, Hu, J., Iyer, H., Zhao, X., & Clarke, J. (2026). “V-STAR: VectorNet-Augmented Spatio-Temporal Graph Transformer for Procedure-Aware Aircraft Trajectory Prediction.” <i>IEEE Transactions on Intelligent Transportation Systems</i>."
bibtex: |
  @unpublished{pang2026vstar,
    title = {V-STAR: VectorNet-Augmented Spatio-Temporal Graph Transformer for Procedure-Aware Aircraft Trajectory Prediction},
    author = {Pang, Y. and Hu, J. and Iyer, H. and Zhao, X. and Clarke, J.},
    note = {Under review at IEEE Transactions on Intelligent Transportation Systems},
    year = {2026}
  }
header:
  teaser: publications/2026-09-01-v-star-comparison.webp
figure_caption: "Four test scenarios around Atlanta (KATL), chosen among those where V-STAR improves most. The top two rows show B-STAR and V-STAR predictions with two standard deviation uncertainty ellipses, against the track actually flown (GT Future). The lower three rows show, in the color of each aircraft, the five procedures that receive the most attention at each of the three stages."
figure_alt: "Grid comparing B-STAR and V-STAR predictions and procedure attention in four scenarios"
highlights:
  - value: "25.3%"
    label: "lower average displacement error than B-STAR over a 12-step horizon"
  - value: "27.9%"
    label: "lower final displacement error than B-STAR on the same held-out days"
  - value: "253"
    label: "published departure procedures given to the model as input"
  - value: "16.7 ms"
    label: "added computing time per batch"
---

## The problem

The tools that space traffic and detect conflicts near an airport rely on short-term forecasts of where each aircraft will be. Departing aircraft normally follow one of a limited set of published routes, known as standard instrument departures. These routes are available in navigation databases before any aircraft takes off. Most data-driven predictors never see them and have to infer the route structure from past tracks.

## How it works

V-STAR extends [B-STAR](/publication/2022-09-01-bayesian-spatio-temporal-graph-transformer-network-b), our earlier network for predicting several interacting aircraft together. It adds a second branch that reads the published procedures. Each procedure becomes a line of waypoints with its altitude and speed restrictions, encoded in the way that VectorNet encodes road lanes for self-driving cars.

Every aircraft in the scene then looks up this set of procedures at three depths of the network and weighs them by relevance. Surveillance data do not say which procedure an aircraft was assigned, so during training an auxiliary loss steers the attention toward procedures that lie close to the flown path. To our knowledge, V-STAR is the first aircraft trajectory predictor that takes published terminal-area procedures as a structured input.

## What we found

The experiments use 29 days of airport surveillance data from Hartsfield-Jackson Atlanta International Airport. The period matches one cycle of the navigation database, so the tracks and the 253 procedures are consistent. The last seven days were held out for testing. Relative to B-STAR, the best V-STAR configuration reduced the average displacement error by 25.3 percent and the final displacement error by 27.9 percent over 12 prediction steps. It added 16.7 ms of computing time per batch. A substantial share of the gain came from the auxiliary loss.

{% include pubfig.html src="/images/publications/2026-09-01-v-star-zoom.webp" alt="Enlarged comparison of B-STAR and V-STAR predictions in two scenarios" caption="Samples 1 and 4 enlarged. For the aircraft at the lower right of each panel, B-STAR (top) drifts away from the flown track, shown as a dark line, while V-STAR (bottom) stays close to it. Gray lines are the published procedures." narrow=true %}

## Limits

The evaluation covers departures from one airport that stay near a published procedure. Arrivals, and departures that controllers direct far from every procedure, are outside its scope. The best V-STAR model is also much larger than B-STAR, so part of the improvement may come from model size, and we have not yet separated the two effects. Altitude is not modeled.

The attention maps show which procedures the network weighs. They should not be read as an explanation of the forecast, because that would require tests in which the procedures are perturbed.

*This work was supported in part by the NASA University Leadership Initiative project "Autonomous Aerial Cargo Operations at Scale" (80NSSC21M071) and by an Early Career Scholars award from the University of North Dakota.*
