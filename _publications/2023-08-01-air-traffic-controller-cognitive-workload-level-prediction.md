---
title: "Air Traffic Controller Workload Level Prediction using Conformalized Dynamical Graph Learning"
collection: publications
category: manuscripts
area: enroute
representative: true
permalink: /publication/2023-08-01-air-traffic-controller-cognitive-workload-level-prediction
excerpt: "Estimates how loaded an approach controller is from the changing layout of traffic alone. In simulations with six retired controllers, a graph network that follows the airspace over time was more accurate than regression, hand-crafted features, and a static graph model."
date: 2023-08-01
venue: "Advanced Engineering Informatics"
pages: "102113"
volume: "57"
doi: "10.1016/j.aei.2023.102113"
arxiv: "https://arxiv.org/abs/2307.10559"
code: "https://github.com/ymlasu/para-atm-collection/tree/master/air-traffic-prediction/ATC-Workload-Prediction"
authors: "<b>Pang, Y.</b>, Hu, J., Lieber, C., Cooke, N., & Liu, Y."
author_rank: 1
citation: "<b>Pang, Y.</b>, Hu, J., Lieber, C., Cooke, N., & Liu, Y. (2023). “Air Traffic Controller Workload Level Prediction using Conformalized Dynamical Graph Learning.” <i>Advanced Engineering Informatics</i>, 57, 102113."
bibtex: |
  @article{pang2023air,
    title = {Air Traffic Controller Workload Level Prediction using Conformalized Dynamical Graph Learning},
    author = {Pang, Y. and Hu, J. and Lieber, C. and Cooke, N. and Liu, Y.},
    journal = {Advanced Engineering Informatics},
    doi = {10.1016/j.aei.2023.102113},
    volume = {57},
    pages = {102113},
    year = {2023},
    eprint = {2307.10559},
    archivePrefix = {arXiv},
    primaryClass = {cs.LG},
    url = {https://arxiv.org/abs/2307.10559}
  }
header:
  teaser: publications/2023-08-01-air-traffic-controller-cognitive-workload-level-prediction.png
figure_caption: "Human-in-the-loop experiment at the Arizona State University TRACON simulation facility. Researchers acting as pseudo-pilots fly arrivals into Phoenix while a retired controller manages the traffic. A pop-up window every three minutes asks for a workload rating or poses a situational awareness (SA) question."
figure_alt: "Simulation facility, pseudo-pilots, controller station, radar display, and the pop-up workload and awareness questions"
highlights:
  - value: "0.74"
    label: "micro F1 in the high-workload scenario without disruptions, against 0.58 for a static graph network"
  - value: "6 controllers"
    label: "retired, each working three 25-minute arrival scenarios into Phoenix"
  - value: "3 minutes"
    label: "of recent traffic, sampled every 5 seconds, feeds each workload estimate"
---

## The problem

When traffic demands more than a controller can handle, efficiency drops and safety suffers. A reliable workload forecast would help with staffing and shift planning. Sensors such as heart rate monitors measure strain directly, but they are intrusive and raise privacy concerns. Models based on traffic mostly rely on hand-crafted features and miss how the aircraft are arranged. We asked whether workload can be predicted from the recorded traffic itself.

## The experiment

Six retired controllers handled simulated arrivals into Phoenix Sky Harbor at the terminal radar approach control (TRACON) laboratory of Arizona State University. Each completed a baseline trial with up to 6 aircraft, a high-workload trial with up to 21, and a high-workload trial with four disruptions: turbulence, lost radio contact, a runway switch, and a minimum-fuel aircraft. They rated their workload from 1 (low) to 7 (high) at 3, 12, and 21 minutes.

## How it works

Each aircraft is a node in a graph, and the edges carry the distances between aircraft. The graph changes as aircraft enter and leave. An evolving graph convolutional network (EvolveGCN) reads three minutes of these graphs and scores the seven workload levels. Conformal prediction then turns the scores into a range of plausible levels, using held-out data to set the cut-off for a chosen error rate. A less certain model returns a wider range.

{% include pubfig.html src="/images/publications/2023-08-01-air-traffic-controller-workload-framework.webp" alt="Diagram of the evolving graph network followed by a conformal prediction set over seven workload levels" caption="Aircraft positions at successive times form a sequence of graphs (left). The network scores each workload level, and the levels that pass the conformal threshold form the predicted set (right)." %}

## What we found

| Method (micro F1, higher is better) | Baseline | High workload | High workload with disruptions |
|---|---|---|---|
| Linear regression, traffic density | 0.306 | 0.307 | 0.323 |
| Linear regression, density and separation | 0.331 | 0.383 | 0.350 |
| Neural network, hand-crafted features | 0.364 | 0.455 | 0.459 |
| Static graph network | 0.404 | 0.580 | 0.526 |
| Evolving graph network | **0.545** | **0.740** | **0.695** |

Adding the minimum separation between aircraft helped even the linear model. Learning from the graph over time helped much more. The one exception is the macro-averaged score in the baseline scenario, where the small neural network was marginally ahead (0.283 against 0.277).

{% include pubfig.html src="/images/publications/2023-08-01-air-traffic-controller-workload-prediction-sets.webp" alt="Aircraft count, reported workload, and predicted workload range over a 25-minute trial" caption="One test participant in the high-workload trial without disruptions, with time in seconds. Blue: aircraft under control. Red: reported workload, held between ratings. Orange: predicted range at a tolerated error rate of 5 percent." %}

Coverage of the predicted ranges was close to the target in the baseline scenario. It fell short in both high-workload scenarios, so there the ranges indicate uncertainty but do not guarantee it is captured.

{% include pubfig.html src="/images/publications/2023-08-01-air-traffic-controller-workload-coverage.webp" alt="Bar charts of measured coverage against target coverage in three scenarios" caption="Measured coverage (bars) against the target (dashed lines) for three target levels. Prediction sets are grouped by size before coverage is computed, with two groups (top) or five (bottom)." %}

## Limits

This is a simulation study with six participants, and real operations can differ widely from it. The original workload ratings were of poor quality and had to be corrected. The model also does not represent the different strategies that controllers use for the same traffic.

Workload prediction also feeds our work on [dynamic airspace sectorization](/publication/2024-12-01-dynamic-airspace-sectorization-with-machine-learning-enhanced).

*This work was supported by the NASA University Leadership Initiative program (NNX17AJ86A).*
