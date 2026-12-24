---
title: "Probabilistic Aircraft Trajectory Prediction with Weather Uncertainties using Approximate Bayesian Variational Inference to Neural Networks"
collection: publications
category: conferences
area: enroute
permalink: /publication/2020-12-01-probabilistic-aircraft-trajectory-prediction-with-weather-uncertainties
excerpt: "Puts probability distributions on every layer of a trajectory prediction network, giving more reliable uncertainty than dropout."
date: 2020-12-01
venue: "AIAA AVIATION 2020 Forum"
doi: "10.2514/6.2020-2897"
authors: "<b>Pang, Y.</b>, Wang, Y., & Liu, Y."
author_rank: 1
citation: "<b>Pang, Y.</b>, Wang, Y., & Liu, Y. (2020). “Probabilistic Aircraft Trajectory Prediction with Weather Uncertainties using Approximate Bayesian Variational Inference to Neural Networks.” <i>AIAA AVIATION 2020 Forum</i>, p. 2897."
bibtex: |
  @inproceedings{pang2020probabilisticb,
    title = {Probabilistic Aircraft Trajectory Prediction with Weather Uncertainties using Approximate Bayesian Variational Inference to Neural Networks},
    author = {Pang, Y. and Wang, Y. and Liu, Y.},
    booktitle = {AIAA AVIATION 2020 Forum},
    doi = {10.2514/6.2020-2897},
    pages = {2897},
    year = {2020}
  }
---

Dropout is a convenient way to obtain uncertainty from a neural network, but its result depends on the chosen dropout rate. Here the convolutional, recurrent, and fully connected layers all carry probability distributions over their weights, trained with stochastic variational inference.

On traffic in the Atlanta en-route center (June 24, 2019), this version reduced variance more than the dropout-based method and gave more reliable uncertainty estimates. The same formulation provides a simple rule for pruning weights, so the model needs far fewer parameters than an ensemble.

The full study appeared as [Data-driven trajectory prediction with weather uncertainties](/publication/2021-12-01-data-driven-trajectory-prediction-with-weather-uncertainties).
