---
title: "Conditional Generative Adversarial Networks (CGAN) for Aircraft Trajectory Prediction considering weather effects"
collection: publications
category: conferences
area: enroute
permalink: /publication/2020-11-01-conditional-generative-adversarial-networks-cgan-for-aircraft
excerpt: "Generates plausible aircraft tracks conditioned on the flight plan and the weather, and reads a confidence interval from repeated samples."
date: 2020-11-01
venue: "AIAA SciTech 2020 Forum"
doi: "10.2514/6.2020-1853"
authors: "<b>Pang, Y.</b> & Liu, Y."
author_rank: 1
citation: "<b>Pang, Y.</b> & Liu, Y. (2020). “Conditional Generative Adversarial Networks (CGAN) for Aircraft Trajectory Prediction considering weather effects.” <i>AIAA SciTech 2020 Forum</i>, p. 1853."
bibtex: |
  @inproceedings{pang2020conditional,
    title = {Conditional Generative Adversarial Networks (CGAN) for Aircraft Trajectory Prediction considering weather effects},
    author = {Pang, Y. and Liu, Y.},
    booktitle = {AIAA SciTech 2020 Forum},
    doi = {10.2514/6.2020-1853},
    pages = {1853},
    year = {2020}
  }
---

This paper casts trajectory prediction as conditional generation. A generator proposes a track given the last filed flight plan and the weather, and a discriminator learns to tell generated tracks from flown ones. Convolutional layers extract the weather features, and an LSTM layer produces the track.

Sampling the generator's input noise many times yields a set of plausible tracks, and from them a confidence interval. On one day of traffic in the Indianapolis en-route center (June 24, 2019), the mean prediction reduced overall variance more than our earlier model did.
