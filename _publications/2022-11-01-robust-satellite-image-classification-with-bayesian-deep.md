---
title: "Robust Satellite Image Classification with Bayesian Deep Learning"
collection: publications
category: conferences
area: reliability-ai
permalink: /publication/2022-11-01-robust-satellite-image-classification-with-bayesian-deep
excerpt: "Shows that Bayesian layers make a satellite image classifier more robust to adversarial attack, without adversarial training."
date: 2022-11-01
venue: "2022 Integrated Communication, Navigation and Surveillance Conference (ICNS)"
pages: "1–8"
doi: "10.1109/icns54818.2022.9771496"
authors: "<b>Pang, Y.</b>, Cheng, S., Hu, J., & Liu, Y."
author_rank: 1
citation: "<b>Pang, Y.</b>, Cheng, S., Hu, J., & Liu, Y. (2022). “Robust Satellite Image Classification with Bayesian Deep Learning.” <i>2022 Integrated Communication, Navigation and Surveillance Conference (ICNS)</i>."
bibtex: |
  @inproceedings{pang2022robust,
    title = {Robust Satellite Image Classification with Bayesian Deep Learning},
    author = {Pang, Y. and Cheng, S. and Hu, J. and Liu, Y.},
    booktitle = {2022 Integrated Communication, Navigation and Surveillance Conference (ICNS)},
    pages = {1--8},
    doi = {10.1109/icns54818.2022.9771496},
    year = {2022}
  }
---

Image classifiers can be fooled by very small, deliberate changes to the input, in extreme cases a single pixel. For satellite monitoring in safety-critical settings that is a serious weakness.

We show that a Bayesian formulation makes the classifier considerably more robust without adversarial training. Placing the stochastic layers in the classifier, after an ordinary convolutional feature extractor, was enough, and the extractor itself did not need to be stochastic. The Bayesian posterior can also serve as an early sign that a deployed system is being attacked.

A companion study on benchmark attacks is [Evaluating the Robustness of Bayesian Neural Networks Against Different Types of Attacks](/publication/2021-12-01-evaluating-the-robustness-of-bayesian-neural-networks).
