---
title: "Data-driven trajectory prediction with weather uncertainties: A Bayesian deep learning approach"
collection: publications
category: manuscripts
area: enroute
representative: true
permalink: /publication/2021-12-01-data-driven-trajectory-prediction-with-weather-uncertainties
excerpt: "Predicts aircraft trajectories around convective weather with a Bayesian deep network, returning a mean track and a confidence interval from the filed flight plan and weather data."
date: 2021-12-01
venue: "Transportation Research Part C: Emerging Technologies"
pages: "103326"
volume: "130"
doi: "10.1016/j.trc.2021.103326"
authors: "<b>Pang, Y.</b>, Zhao, X., Yan, H., & Liu, Y."
author_rank: 1
citation: "<b>Pang, Y.</b>, Zhao, X., Yan, H., & Liu, Y. (2021). “Data-driven trajectory prediction with weather uncertainties: A Bayesian deep learning approach.” <i>Transportation Research Part C: Emerging Technologies</i>, 130, 103326."
bibtex: |
  @article{pang2021data,
    title = {Data-driven trajectory prediction with weather uncertainties: A Bayesian deep learning approach},
    author = {Pang, Y. and Zhao, X. and Yan, H. and Liu, Y.},
    journal = {Transportation Research Part C: Emerging Technologies},
    doi = {10.1016/j.trc.2021.103326},
    volume = {130},
    pages = {103326},
    year = {2021}
  }
---

## The problem

Strategic planning relies on the last filed flight plan, but aircraft steer around storms. A useful predictor should say where the flight will probably go and how sure it is.

## How it works

The network nests three components. Convolutional layers read the convective weather around the planned position, recurrent layers follow the flight through time, and fully connected layers produce the track. We then made the whole network Bayesian and estimated its weight distributions with variational inference, so every prediction comes with a confidence interval.

{% include pubfig.html src="/images/publications/2021-trc-trajectory-framework.webp" alt="Flow chart of the trajectory prediction framework from raw data to prediction" caption="Overview of the framework, from data processing and weather feature extraction to the predicted track. From the published article." %}

## What we found

We validated the model on Sherlock flight and weather data for five en-route centers during severe convective weather.

- Adding the weather explicitly reduced the deviation from the flown track further than using the flight plan alone.
- Variational inference was more robust than Monte Carlo dropout, whose result depends on the dropout ratio.
- A deterministic version of the network also predicted well but gives no measure of its uncertainty.

{% include pubfig.html src="/images/publications/2021-trc-trajectory-examples.webp" alt="Predicted tracks with confidence bounds compared with flight plans and flown tracks" caption="One flight in latitude (left) and longitude (right). Both predictions follow the flown track more closely than the filed plan does, and the band is the 95 percent confidence bound of the Bayesian model. From the published article." %}

## Limits

For most flights the model removes less than half of the deviation, whichever center is considered. Intent, onboard events, and other causes are present in the data only implicitly.
