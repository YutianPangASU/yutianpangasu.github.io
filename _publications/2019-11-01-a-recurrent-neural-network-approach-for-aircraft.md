---
title: "A Recurrent Neural Network Approach for Aircraft Trajectory Prediction with Weather Features From Sherlock"
collection: publications
category: conferences
area: enroute
permalink: /publication/2019-11-01-a-recurrent-neural-network-approach-for-aircraft
excerpt: "Recurrent networks that predict aircraft trajectories using weather features from NASA's Sherlock data warehouse."
date: 2019-11-01
venue: "AIAA AVIATION 2019 Forum"
doi: "10.2514/6.2019-3413"
authors: "<b>Pang, Y.</b>, Yao, H., Hu, J., & Liu, Y."
author_rank: 1
citation: "<b>Pang, Y.</b>, Yao, H., Hu, J., & Liu, Y. (2019). “A Recurrent Neural Network Approach for Aircraft Trajectory Prediction with Weather Features From Sherlock.” <i>AIAA AVIATION 2019 Forum</i>, p. 3413."
bibtex: |
  @inproceedings{pang2019recurrent,
    title = {A Recurrent Neural Network Approach for Aircraft Trajectory Prediction with Weather Features From Sherlock},
    author = {Pang, Y. and Yao, H. and Hu, J. and Liu, Y.},
    booktitle = {AIAA AVIATION 2019 Forum},
    doi = {10.2514/6.2019-3413},
    pages = {3413},
    year = {2019}
  }
---

This was an early step in our work on learning trajectories together with the weather around them. A recurrent neural network predicts the flown track, with weather features taken from NASA's Sherlock data warehouse, which stores flight tracks, flight plans, and weather products for the U.S. airspace.

Two later papers extend it. The first [places convolutional layers inside the LSTM cells](/publication/2019-12-01-aircraft-trajectory-prediction-using-lstm-neural-network) so the network reads weather maps directly. The second is a [Bayesian model that also reports confidence intervals](/publication/2021-12-01-data-driven-trajectory-prediction-with-weather-uncertainties).
