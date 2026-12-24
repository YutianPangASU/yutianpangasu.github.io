---
title: "From Voice to Safety: Language AI Powered Pilot-ATC Communication Understanding for Airport Surface Movement Collision Risk Assessment"
collection: publications
category: manuscripts
area: airport-ground
representative: true
permalink: /publication/2026-09-01-from-voice-to-safety-language-ai-powered
excerpt: "Reads pilot and controller radio calls with language AI, converts them into expected taxi routes, and estimates when two aircraft may collide on the airport surface. Adding air traffic control rules raised the average recognition score (F1) from 0.683 to 0.829."
date: 2026-09-01
venue: "Transportation Research Part C: Emerging Technologies"
pages: "105540"
volume: "184"
doi: "10.1016/j.trc.2026.105540"
arxiv: "https://arxiv.org/abs/2503.04974"
authors: "<b>Pang, Y.</b>*, Kendall, A. P., Porcayo, A., Barsotti, M., Jain, A., & Clarke, J."
author_rank: 1
citation: "<b>Pang, Y.</b>*, Kendall, A. P., Porcayo, A., Barsotti, M., Jain, A., & Clarke, J. (2026). “From Voice to Safety: Language AI Powered Pilot-ATC Communication Understanding for Airport Surface Movement Collision Risk Assessment.” <i>Transportation Research Part C: Emerging Technologies</i>, 184, 105540."
bibtex: |
  @article{pang2026from,
    title = {From Voice to Safety: Language AI Powered Pilot-ATC Communication Understanding for Airport Surface Movement Collision Risk Assessment},
    author = {Pang, Y. and Kendall, A. P. and Porcayo, A. and Barsotti, M. and Jain, A. and Clarke, J.},
    journal = {Transportation Research Part C: Emerging Technologies},
    doi = {10.1016/j.trc.2026.105540},
    volume = {184},
    pages = {105540},
    year = {2026},
    eprint = {2503.04974},
    archivePrefix = {arXiv},
    primaryClass = {eess.AS},
    url = {https://arxiv.org/abs/2503.04974}
  }
header:
  teaser: publications/2026-09-01-from-voice-to-safety-language-ai-powered-replay.webp
figure_caption: "Replay of the September 2024 taxiway collision at Atlanta on the airport&apos;s node-link map. The dots are the two aircraft and the dashed lines are their taxi routes, built with guidance from the radio transcript. The routes share the segment from Txy_E_004 to Txy_E_002, where the conflict occurs."
figure_alt: "Animated map of taxiway nodes at Atlanta with two aircraft moving along overlapping routes"
highlights:
  - value: "0.683 to 0.829"
    label: "average F1 score across seven language models, without and with air traffic control rules"
  - value: "3 to 4 s"
    label: "earlier warning than a Petri-net model in the Atlanta collision replay"
  - value: "3 accidents"
    label: "reconstructed: Haneda 2024, Atlanta 2024, and Tenerife 1977"
---

## The problem

Surface surveillance shows controllers where aircraft are. It does not use what pilots and controllers say to each other, although a substantial share of runway incursions is attributed to errors in that communication. We turn radio transcripts into information that a collision risk model can use.

## How it works

**Understanding the calls.** A language model picks out three items from each transmission: the callsign, the state of the aircraft (taxiing, holding, approaching), and its intended destination. Radio phraseology is regulated, so we encoded rules from two Federal Aviation Administration orders and applied them during training and again to the model output.

**Estimating the risk.** The extracted destinations are matched to nodes on an airport map, which gives an expected taxi route for each aircraft. Taxi speeds are modeled as log-normal distributions. The model then computes, second by second, the probability that both aircraft reach a shared node together.

## What the rules add

We tested seven language models with and without the rules. Average F1 rose from 0.683 to 0.829, mostly because the models missed fewer items. The spread between the best and worst model also narrowed from 0.097 to 0.042, so the choice of language model matters less. The largest models score highest but take about 3.4 to 4 seconds per transmission, while a compact one (DistilBERT) takes about 0.6 seconds with an F1 of 0.818.

## Three accidents, replayed

For each accident we compared our risk model with an alternative based on Petri nets, a standard way to describe interacting processes. The table gives the simulation time at which each model crosses a warning threshold of 0.05 or 0.01.

| Accident | Our model, 0.05 | Petri net, 0.05 | Our model, 0.01 | Petri net, 0.01 |
|---|---|---|---|---|
| Haneda runway, 2024 | 41 s | no warning | 38 s | 43 s |
| Atlanta taxiway, 2024 | 113 s | 117 s | 110 s | 113 s |
| Tenerife runway, 1977 | 450 s | 456 s | 448 s | 452 s |

The Atlanta replay runs for about 120 seconds and the Tenerife replay for 457 seconds. In all three cases the risk stays near zero until the aircraft converge, and it becomes significant only at the node where the collision took place.

{% include pubfig.html src="/images/publications/2026-09-01-from-voice-to-safety-language-ai-powered-atlanta-risk.webp" alt="Risk probability over simulation time for three taxiway nodes at Atlanta" caption="Collision risk over time at the three shared nodes in the Atlanta replay. The solid curve (P<sub>FW</sub>) is our model and the dashed curve (P<sub>PN</sub>) is the Petri-net model. The vertical lines mark when each one crosses the 0.05 threshold." %}

## Limits

The Haneda replay uses assumed taxi speeds from airport design guidance, and the Tenerife speeds are inferred from published timestamps. Only the Atlanta case draws on recorded surface data. The Tenerife transcript also needed extra processing because its phraseology predates current standards. The risk model treats one pair of aircraft at a time and assumes that taxi speed distributions do not change with traffic or weather.

A later study applies the same idea to [runway conflicts with vehicles that surveillance cannot track](/publication/2026-08-01-a-probabilistic-runway-occupancy-conflict-alerting-framework).

*This work was supported by the NASA University Leadership Initiative project "Autonomous Aerial Cargo Operations at Scale" (80NSSC21M071).*
