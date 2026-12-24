---
title: "Data-Driven Runway and Taxiway Exits Prediction of Landing Aircraft: A Case Study at Hartsfield-Jackson Atlanta International Airport"
collection: publications
category: manuscripts
area: airport-ground
representative: true
permalink: /publication/2026-12-01-data-driven-runway-and-taxiway-exits-prediction
excerpt: "Predicts which runway exit a landing aircraft will take, and whether it will then cross the departure runway or taxi around it. On two years of Atlanta arrivals, accuracy is 86 to 89 percent for the exit and 70 to 74 percent for the routing."
date: 2026-12-01
venue: "Journal of Air Transport Management"
pages: "103063"
volume: "136"
doi: "10.1016/j.jairtraman.2026.103063"
arxiv: "https://arxiv.org/abs/2606.11017"
authors: "Porcayo, A., <b>Pang, Y.</b>*, Thomas, M., & Clarke, J."
author_rank: 1
citation: "Porcayo, A., <b>Pang, Y.</b>*, Thomas, M., & Clarke, J. (2026). “Data-Driven Runway and Taxiway Exits Prediction of Landing Aircraft: A Case Study at Hartsfield-Jackson Atlanta International Airport.” <i>Journal of Air Transport Management</i>, 136, 103063."
bibtex: |
  @article{porcayo2026data,
    title = {Data-Driven Runway and Taxiway Exits Prediction of Landing Aircraft: A Case Study at Hartsfield-Jackson Atlanta International Airport},
    author = {Porcayo, A. and Pang, Y. and Thomas, M. and Clarke, J.},
    journal = {Journal of Air Transport Management},
    volume = {136},
    pages = {103063},
    doi = {10.1016/j.jairtraman.2026.103063},
    year = {2026},
    eprint = {2606.11017},
    archivePrefix = {arXiv},
    primaryClass = {cs.LG},
    url = {https://arxiv.org/abs/2606.11017}
  }
header:
  teaser: publications/2026-12-01-data-driven-runway-and-taxiway-exits-prediction.png
figure_caption: "The two decisions predicted on the north side of Atlanta. The first is the runway exit (pink circles). The second is where the aircraft crosses the departure runway, or whether it takes the end-around taxiway at the far left (light blue circles). Green marks east-flow arrivals and blue marks west-flow arrivals."
figure_alt: "Diagram of the two parallel north runways at Atlanta with candidate exits and crossing points circled"
highlights:
  - value: "86 to 89%"
    label: "accuracy for the runway exit, where one exit takes 83 to 88% of arrivals"
  - value: "70 to 74%"
    label: "accuracy for the crossing point or the end-around route"
  - value: "below 0.008"
    label: "expected calibration error of every boosted model, so predicted probabilities track observed frequencies"
---

## The problem

After landing, an aircraft leaves the runway at one of several exits. On the north side of Hartsfield-Jackson Atlanta International Airport it must then either cross an active departure runway or take a longer taxiway around its end. Which happens depends on approach speed, aircraft type, the ramp where the aircraft will park, and the traffic at that moment. We asked how well both outcomes can be predicted from information available when each decision is made.

## How it works

The model has two stages, in the order the decisions occur in the tower.

- **Stage I**, at touchdown, predicts which of three candidate runway exits the aircraft will use.
- **Stage II**, once the exit is known, predicts the crossing point or the end-around taxiway.

Training data come from airport surface surveillance between January 2022 and December 2023, with 72,439 arrivals in east flow and 109,389 in west flow. They are combined with aircraft type, ramp destination, weather, and traffic rates over the previous 5 to 60 minutes. We compared nine classification methods, and gradient-boosted decision trees performed best overall.

## What we found

| Prediction | Flow | Most common outcome | Accuracy | Macro F1 |
|---|---|---|---|---|
| Runway exit | East | Exit B11, 88.4% | 89.4% | 0.413 |
| Runway exit | West | Exit B3, 83.3% | 86.3% | 0.504 |
| Crossing or end-around | East | Crossing at D, 51.3% | 73.8% | 0.287 |
| Crossing or end-around | West | End-around, 48.7% | 70.4% | 0.545 |

*Results of the LightGBM model. Macro F1 weights every outcome equally, so it exposes weak performance on rare ones.*

Accuracy has to be read next to the most common outcome. For runway exits it is only slightly higher than the share of the usual exit, and the low macro F1 shows that rare exits are often missed.

Approach speed is the strongest predictor of the exit in both flows. For the routing decision, departure rate, ramp destination, and recent crossing rate matter most in east flow. In west flow the ramp and the exit already taken dominate.

{% include pubfig.html src="/images/publications/2026-12-01-data-driven-runway-and-taxiway-exits-prediction-exit-features.webp" alt="Bar chart of feature importance for runway exit prediction in east flow, led by approach speed" caption="Inputs that move the runway exit prediction most in east flow (XGBoost). Bar length is the average effect on the model output, split by exit. Codes such as A321 and B712 are aircraft types." %}

{% include pubfig.html src="/images/publications/2026-12-01-data-driven-runway-and-taxiway-exits-prediction-crossing-features.webp" alt="Bar chart of feature importance for the crossing decision in west flow, led by ramp destination and runway exit" caption="The same analysis for the crossing or end-around decision in west flow. Ramp destination and the runway exit already taken (West_Exit_Flag) have the largest effect." %}

The probabilities are well calibrated, so a controller could read them as confidence. An outcome given a 70 percent chance should occur about 70 percent of the time.

{% include pubfig.html src="/images/publications/2026-12-01-data-driven-runway-and-taxiway-exits-prediction-calibration.webp" alt="Reliability diagrams for runway exits B7, B11 and B13" caption="Predicted probability against observed frequency for the three east-flow exits (LightGBM). Bars near the dashed line indicate good calibration. Exit B13 is rare, so its bars rest on few flights." %}

## Limits

Under similar traffic, weather, and aircraft conditions, the records show different decisions. This likely reflects factors missing from the data, such as controller preference and radio instructions, and it limits what any model can achieve on rare outcomes. Cost-sensitive training helps in part. For west-flow exits it raised macro F1 from 0.482 for the baseline model to 0.595, while accuracy fell from 0.862 to 0.844. The models would need retraining for any other airport. They are meant to inform controllers, who keep the final decision, and tests with controllers in the loop remain future work.

Our work on [understanding pilot and controller radio calls](/publication/2026-09-01-from-voice-to-safety-language-ai-powered) is one possible source of the missing information.

*This work was supported by the NASA University Leadership Initiative project "Autonomous Aerial Cargo Operations at Scale" (80NSSC21M071).*
