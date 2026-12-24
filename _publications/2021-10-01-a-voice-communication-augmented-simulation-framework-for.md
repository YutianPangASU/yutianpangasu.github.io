---
title: "A Voice Communication-Augmented Simulation Framework for Aircraft Trajectory Simulation"
collection: publications
category: manuscripts
area: tracon
permalink: /publication/2021-10-01-a-voice-communication-augmented-simulation-framework-for
excerpt: "Drives an aircraft trajectory simulation with controller voice commands and checks pilot compliance by Bayesian model selection."
date: 2021-10-01
venue: "IEEE Transactions on Intelligent Transportation Systems"
pages: "7310–7320"
volume: "23"
doi: "10.1109/tits.2021.3068476"
authors: "Wang, Y., <b>Pang, Y.</b>, Gorceski, S., Kostiuk, P., Mohen, M. T., Menon, P. K., & Liu, Y."
author_rank: 2
citation: "Wang, Y., <b>Pang, Y.</b>, Gorceski, S., Kostiuk, P., Mohen, M. T., Menon, P. K., & Liu, Y. (2021). “A Voice Communication-Augmented Simulation Framework for Aircraft Trajectory Simulation.” <i>IEEE Transactions on Intelligent Transportation Systems</i>, 23, 7310–7320."
bibtex: |
  @article{wang2021voice,
    title = {A Voice Communication-Augmented Simulation Framework for Aircraft Trajectory Simulation},
    author = {Wang, Y. and Pang, Y. and Gorceski, S. and Kostiuk, P. and Mohen, M. T. and Menon, P. K. and Liu, Y.},
    journal = {IEEE Transactions on Intelligent Transportation Systems},
    volume = {23},
    pages = {7310--7320},
    doi = {10.1109/tits.2021.3068476},
    year = {2021}
  }
---

## The problem

Operations near an airport are run largely by voice. A trajectory predictor that cannot hear the controller's instruction will miss the turn or descent that follows it.

## How it works

The framework feeds controller voice commands into an aircraft trajectory simulation. Bayesian model selection then compares the observed track with the simulated response to each command and judges whether the pilot is complying.

## What we found

In tests with recorded traffic from NASA's Sherlock data warehouse, the framework simulated and monitored flight level changes accurately and updated the approach procedure. It could serve as an assistant that helps controllers monitor compliance.

The idea of using voice as a source of safety information returns in [From Voice to Safety](/publication/2026-09-01-from-voice-to-safety-language-ai-powered).
