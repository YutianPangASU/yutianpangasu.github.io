---
title: "Bayesian Spatio-Temporal Graph Transformer Network (B-STAR) for Multi-Aircraft Trajectory Prediction"
collection: publications
category: manuscripts
area: tracon
permalink: /publication/2022-09-01-bayesian-spatio-temporal-graph-transformer-network-b
excerpt: "Predicts the paths of several aircraft near an airport together and attaches an uncertainty estimate to each predicted position. Tested on pedestrian benchmarks and on a week of surveillance tracks around Atlanta, where it handled landing sequences better than departures."
date: 2022-09-01
venue: "Knowledge-Based Systems"
pages: "108998"
volume: "249"
doi: "10.1016/j.knosys.2022.108998"
authors: "<b>Pang, Y.</b>, Zhao, X., Hu, J., Yan, H., & Liu, Y."
author_rank: 1
citation: "<b>Pang, Y.</b>, Zhao, X., Hu, J., Yan, H., & Liu, Y. (2022). “Bayesian Spatio-Temporal Graph Transformer Network (B-STAR) for Multi-Aircraft Trajectory Prediction.” <i>Knowledge-Based Systems</i>, 249, 108998."
bibtex: |
  @article{pang2022bayesian,
    title = {Bayesian Spatio-Temporal Graph Transformer Network (B-STAR) for Multi-Aircraft Trajectory Prediction},
    author = {Pang, Y. and Zhao, X. and Hu, J. and Yan, H. and Liu, Y.},
    journal = {Knowledge-Based Systems},
    doi = {10.1016/j.knosys.2022.108998},
    volume = {249},
    pages = {108998},
    year = {2022}
  }
header:
  teaser: publications/2022-09-01-b-star-architecture.webp
figure_caption: "The B-STAR network. Temporal blocks (blue) learn how each aircraft moves over time, and spatial blocks (yellow) learn how nearby aircraft influence one another. The Bayesian layer in the decoder produces the uncertainty estimate. Adapted from the article, with the input and output maps cropped out."
figure_alt: "Diagram of the B-STAR encoder and decoder"
code: "https://github.com/ymlasu/para-atm-collection/tree/master/air-traffic-prediction/MultiAircraftTP"
---

## The problem

Aircraft close to an airport react to one another, so predicting each path in isolation misses part of the picture. Weather, pilot and controller decisions, and nearby traffic also make the future uncertain. A single predicted path without an error estimate is hard to trust in a safety-critical setting.

## How it works

B-STAR, short for Bayesian Spatio-Temporal Graph Transformer, treats the aircraft in a scene as nodes of a graph. Two aircraft are connected when they are closer than a chosen distance, which we base on separation standards. The network alternates between two kinds of attention. One looks along the past track of each aircraft, and the other looks across its neighbors. It predicts one step, adds the result to the observed track, and repeats.

Uncertainty comes from a Bayesian layer in the decoder. Its weights are probability distributions, so repeated runs give a spread of possible positions. Unlike the common dropout approach, this does not require choosing a dropout ratio in advance.

## Benchmark on pedestrian data

Public benchmarks for interacting agents mostly involve pedestrians, so we first compared B-STAR with eight existing models on the ETH and UCY datasets. The table lists four of those comparisons. B-STAR has lower errors than STAR, the deterministic network it builds on, in all five scenes. It is comparable to STAR with dropout, which is more accurate in three scenes, while B-STAR has the lowest final error in the two ZARA scenes.

| Model | ETH | HOTEL | ZARA1 | ZARA2 | UNIV |
|---|---|---|---|---|---|
| STAR | 0.56 / 1.11 | 0.26 / 0.50 | 0.41 / 0.90 | 0.31 / 0.71 | 0.52 / 1.15 |
| Social GAN | 0.81 / 1.52 | 0.72 / 1.61 | 0.34 / 0.69 | 0.42 / 0.84 | 0.60 / 1.26 |
| Trajectron | 0.65 / 1.12 | 0.35 / 0.66 | 0.34 / 0.69 | 0.29 / 0.60 | 0.52 / 1.10 |
| STAR with dropout | 0.36 / 0.65 | 0.17 / 0.36 | 0.26 / 0.55 | 0.22 / 0.46 | 0.31 / 0.62 |
| **B-STAR** | 0.44 / 0.72 | 0.24 / 0.43 | 0.26 / 0.54 | 0.25 / 0.41 | 0.36 / 0.68 |

*Average / final displacement error. Lower is better.*

## Aircraft around Atlanta

The aviation study uses one week of surveillance tracks near Hartsfield-Jackson Atlanta International Airport, recorded from 2 pm to 10 pm each day in August 2019. Six days were used for training and validation and the last day for testing. The model sees 12 positions at five-second intervals and predicts the next eight.

It follows landing aircraft well, since they line up on parallel approaches. Departures fan out over several routes, and there the model sometimes misses the turn. The estimated uncertainty grows as the prediction reaches further ahead.

{% include pubfig.html src="/images/publications/2022-09-01-b-star-predictions.webp" alt="Predicted and actual aircraft tracks in four test scenes" caption="Four test scenes. Green dots are observed positions, blue dots the actual future track, and red the prediction with its 95% confidence bound. Stars mark the first position. The top left scene shows three parallel tracks predicted closely. The bottom scenes include aircraft whose turn was not predicted. Adapted from the article." %}

{% include pubfig.html src="/images/publications/2022-09-01-b-star-sensitivity.webp" alt="Prediction error against prediction ratio and neighbor distance" caption="Average (ADE) and final (FDE) displacement error when the model is retrained with a longer prediction horizon relative to the observed history (left) and with a different distance threshold in kilometers for connecting aircraft (right). From the article." %}

## Limits

Altitude is not modeled, and the data cover one airport and a small area around it. The full eight-step forecast took 21.66 seconds to compute in this setup, so real-time use would need a faster implementation. A later model, [V-STAR](/publication/2026-09-01-v-star-vectornet-augmented-spatio-temporal-attention), adds the published departure procedures as an input.

*This work was supported by the NASA University Leadership Initiative (NNX17AJ86A).*
