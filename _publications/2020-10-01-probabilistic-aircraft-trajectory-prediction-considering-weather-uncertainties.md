---
title: "Probabilistic Aircraft Trajectory Prediction Considering Weather Uncertainties Using Dropout As Bayesian Approximate Variational Inference"
collection: publications
category: conferences
area: enroute
permalink: /publication/2020-10-01-probabilistic-aircraft-trajectory-prediction-considering-weather-uncertainties
excerpt: "Predicts an aircraft's trajectory before takeoff with a confidence interval, using dropout as approximate Bayesian inference."
date: 2020-10-01
venue: "AIAA SciTech 2020 Forum"
doi: "10.2514/6.2020-1413"
authors: "<b>Pang, Y.</b> & Liu, Y."
author_rank: 1
citation: "<b>Pang, Y.</b> & Liu, Y. (2020). “Probabilistic Aircraft Trajectory Prediction Considering Weather Uncertainties Using Dropout As Bayesian Approximate Variational Inference.” <i>AIAA SciTech 2020 Forum</i>, p. 1413."
bibtex: |
  @inproceedings{pang2020probabilistic,
    title = {Probabilistic Aircraft Trajectory Prediction Considering Weather Uncertainties Using Dropout As Bayesian Approximate Variational Inference},
    author = {Pang, Y. and Liu, Y.},
    booktitle = {AIAA SciTech 2020 Forum},
    doi = {10.2514/6.2020-1413},
    pages = {1413},
    year = {2020}
  }
---

A single predicted track says nothing about how far it might be wrong. This paper uses a Bayesian neural network to predict the trajectory from the last filed flight plan and to attach a confidence interval in latitude and longitude. The interval comes from dropout, which acts as an approximation to variational inference and needs little change to an ordinary network.

We tested the model on one day of traffic in the Atlanta en-route center (June 24, 2019) with convective weather from the Corridor Integrated Weather System. Large uncertainty remained in the data after weather was included, which suggested that other factors needed study.

A [follow-up paper](/publication/2020-12-01-probabilistic-aircraft-trajectory-prediction-with-weather-uncertainties) replaces dropout with stochastic variational inference, and the [journal version](/publication/2021-12-01-data-driven-trajectory-prediction-with-weather-uncertainties) covers five centers.
