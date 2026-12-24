---
title: "Spatio-temporal Anomaly Detection, Diagnostics, and Prediction of the Air-traffic Trajectory Deviation using Convective Weather"
collection: publications
category: conferences
area: enroute
permalink: /publication/2019-09-01-spatio-temporal-anomaly-detection-diagnostics-and-prediction
excerpt: "Treats a flight's departure from its plan as an anomaly, then detects it, traces it to convective weather, and predicts the probability of the next deviation."
date: 2019-09-01
venue: "Annual Conference of the PHM Society, Vol. 11"
doi: "10.36001/phmconf.2019.v11i1.854"
authors: "Zhao, X., Yan, H., Li, J., <b>Pang, Y.</b>, & Liu, Y."
author_rank: 3
citation: "Zhao, X., Yan, H., Li, J., <b>Pang, Y.</b>, & Liu, Y. (2019). “Spatio-temporal Anomaly Detection, Diagnostics, and Prediction of the Air-traffic Trajectory Deviation using Convective Weather.” <i>Annual Conference of the PHM Society, Vol. 11</i>."
bibtex: |
  @inproceedings{zhao2019spatio,
    title = {Spatio-temporal Anomaly Detection, Diagnostics, and Prediction of the Air-traffic Trajectory Deviation using Convective Weather},
    author = {Zhao, X. and Yan, H. and Li, J. and Pang, Y. and Liu, Y.},
    booktitle = {Annual Conference of the PHM Society, Vol. 11},
    doi = {10.36001/phmconf.2019.v11i1.854},
    year = {2019}
  }
---

## The problem

Weather and human decisions pull flights away from their filed plans, and the combined effect is hard to capture in a single trajectory model. We treated the deviation itself as an anomaly and asked three separate questions about it.

## How it works

- **Detection.** A CUSUM control chart flags the point at which a trajectory departs from its flight plan.
- **Diagnosis.** The flagged sequences are linked to convective weather data, and XGBoost with time-series features ranks which weather factors matter most.
- **Prediction.** A hidden Markov model and a convolutional LSTM estimate, point by point, the probability that a pilot will deviate from the plan.

The pipeline was demonstrated on real flights from New York JFK to Los Angeles LAX.
