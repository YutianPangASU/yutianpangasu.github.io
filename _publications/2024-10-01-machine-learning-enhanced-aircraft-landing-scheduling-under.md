---
title: "Machine Learning-Enhanced Aircraft Landing Scheduling under Uncertainties"
collection: publications
category: manuscripts
area: tracon
permalink: /publication/2024-10-01-machine-learning-enhanced-aircraft-landing-scheduling-under
excerpt: "Learns how long arriving flights will take to land, including the uncertainty, and uses that to choose the landing order. In three delayed periods at Atlanta, the schedules cut total landing time by 17.2 percent on average compared with first come, first served."
date: 2024-10-01
venue: "Transportation Research Part C: Emerging Technologies"
pages: "104444"
volume: "158"
doi: "10.1016/j.trc.2023.104444"
arxiv: "https://arxiv.org/abs/2311.16030"
code: "https://github.com/ymlasu/para-atm-collection/tree/master/flight-operations"
authors: "<b>Pang, Y.</b>, Zhao, P., Hu, J., & Liu, Y."
author_rank: 1
citation: "<b>Pang, Y.</b>, Zhao, P., Hu, J., & Liu, Y. (2024). “Machine Learning-Enhanced Aircraft Landing Scheduling under Uncertainties.” <i>Transportation Research Part C: Emerging Technologies</i>, 158, 104444."
bibtex: |
  @article{pang2024machine,
    title = {Machine Learning-Enhanced Aircraft Landing Scheduling under Uncertainties},
    author = {Pang, Y. and Zhao, P. and Hu, J. and Liu, Y.},
    journal = {Transportation Research Part C: Emerging Technologies},
    doi = {10.1016/j.trc.2023.104444},
    volume = {158},
    pages = {104444},
    year = {2024},
    eprint = {2311.16030},
    archivePrefix = {arXiv},
    primaryClass = {cs.AI},
    url = {https://arxiv.org/abs/2311.16030}
  }
header:
  teaser: publications/2024-10-01-machine-learning-enhanced-aircraft-landing-scheduling-under.png
figure_caption: "Overview of the method. Flight tracks, weather, and flight events form the input data (I). Quantile gradient boosting predicts arrival time distributions (II), and a traveling salesman problem with time windows (TSP-TW) sets the landing order (III). The optimized sequence is compared with first come, first served, or FCFS (IV)."
figure_alt: "Four-panel diagram from flight data to prediction, sequencing, and the optimized landing order"
highlights:
  - value: "17.2%"
    label: "less total landing time than first come, first served, averaged over three case studies"
  - value: "118 to 78 s"
    label: "arrival time error (RMSE) after adding flight events, weather, and separate holding regimes"
  - value: "28,181"
    label: "arrivals from August 2019 behind the prediction model"
---

## The problem

When arrivals bunch up, controllers usually land aircraft in the order they arrive and send the rest into holding loops. In recorded flights to Hartsfield-Jackson Atlanta International Airport, we found holding in most of the delayed cases, usually between 100 and 40 nautical miles (NM) from the airport. By then there is little room to reorder traffic. If the landing order were set about 200 NM out, aircraft could adjust their speed instead of circling.

{% include pubfig.html src="/images/publications/2024-10-01-ml-aircraft-landing-scheduling-delays.webp" alt="Scatter plot of flight time near Atlanta over one day with three clusters of long delays" caption="Flight time between 100 and 40 NM from Atlanta for each arrival on August 1, 2019. Three periods of severe delay start at around 13:20, 16:00, and 21:00 local time." %}

{% include pubfig.html src="/images/publications/2024-10-01-ml-aircraft-landing-scheduling-holding.webp" alt="Ground track of one arrival with holding loops before landing" caption="Track of one delayed arrival from the northwest. The aircraft circles between the 100 NM (green) and 40 NM (orange) marks before it continues to the runway." %}

## How it works

- **Predict.** A gradient boosting model gives each aircraft an arrival time distribution. Its inputs are position, speed, aircraft type, nearby traffic, hourly weather, and counts of holding, reroute, and go-around events. Separate models cover light, moderate, and heavy holding, because delay grows differently in each.
- **Separate.** The uncertainty of two arrival times is combined with the required minimum separation. The result is a spacing that keeps the chance of a separation violation at a chosen level.
- **Sequence.** The landing order is solved as a traveling salesman problem with time windows. Aircraft are the stops, the spacing is the travel time between them, and the objective is the shortest total landing time.

## What we found

| Prediction model | RMSE (s) | MAE (s) |
|---|---|---|
| Flight and traffic features | 118.1 | 42.1 |
| With flight events | 93.8 | 38.1 |
| With weather | 98.9 | 37.8 |
| With both | 83.0 | 36.7 |
| With both, one model per holding regime | **78.2** | **35.7** |

*RMSE is the root mean square error and MAE the mean absolute error of the predicted arrival time.*

We then rescheduled nine consecutive arrivals to Runway 26R in each of the three delay periods. Compared with the recorded first come, first served (FCFS) landings, the time from the first landing to the last fell by 17.2 percent on average. Aircraft moved by up to six places in the landing order.

{% include pubfig.html src="/images/publications/2024-10-01-ml-aircraft-landing-scheduling-case1.webp" alt="Distance to landing over time for nine arrivals under recorded and optimized schedules" caption="Case study 1: nine arrivals between 13:20 and 13:45 on August 1, 2019. Black lines are the recorded flights under FCFS and red lines are the optimized schedule. The two lowest rows compare the landing times." %}

## Limits

The study uses one month of data from one control center and schedules a single runway. Each case was kept to nine aircraft for computational reasons, which is a planning horizon of roughly ten minutes. Weather enters only at hourly resolution. Some aircraft would have to speed up to meet the new order, and fuel burn is not part of the objective.

Our later work plans the whole trajectory of each arrival: [Trajectory-Based Optimization for Air Traffic Control in the Terminal Maneuvering Area](/publication/2026-07-01-trajectory-based-optimization-for-air-traffic-control).

*This work was supported by the NASA University Leadership Initiative program (NNX17AJ86A).*
