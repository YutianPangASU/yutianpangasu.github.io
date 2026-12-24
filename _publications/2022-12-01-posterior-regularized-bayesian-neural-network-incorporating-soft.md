---
title: "Posterior Regularized Bayesian Neural Network Incorporating Soft and Hard Knowledge Constraints"
collection: publications
category: manuscripts
area: reliability-ai
representative: true
permalink: /publication/2022-12-01-posterior-regularized-bayesian-neural-network-incorporating-soft
excerpt: "Builds engineering knowledge, such as known limits and trends, into a Bayesian neural network during training. The constrained networks predicted better overall than unconstrained ones in a simulation and in case studies on aircraft landing and solar power."
date: 2022-12-01
venue: "Knowledge-Based Systems"
pages: "110043"
volume: "259"
doi: "10.1016/j.knosys.2022.110043"
arxiv: "https://arxiv.org/abs/2210.08608"
authors: "Huang, J., <b>Pang, Y.</b>, Liu, Y., & Yan, H."
author_rank: 2
citation: "Huang, J., <b>Pang, Y.</b>, Liu, Y., & Yan, H. (2022). “Posterior Regularized Bayesian Neural Network Incorporating Soft and Hard Knowledge Constraints.” <i>Knowledge-Based Systems</i>, 259, 110043."
bibtex: |
  @article{huang2022posterior,
    title = {Posterior Regularized Bayesian Neural Network Incorporating Soft and Hard Knowledge Constraints},
    author = {Huang, J. and Pang, Y. and Liu, Y. and Yan, H.},
    journal = {Knowledge-Based Systems},
    doi = {10.1016/j.knosys.2022.110043},
    volume = {259},
    pages = {110043},
    year = {2022},
    eprint = {2210.08608},
    archivePrefix = {arXiv},
    primaryClass = {cs.AI},
    url = {https://arxiv.org/abs/2210.08608}
  }
header:
  teaser: publications/2022-12-01-posterior-regularized-bayesian-neural-network-incorporating-soft.png
figure_caption: "A soft constraint in a simple example. The network is told that y lies between 2.5 and 3 when x is between -0.3 and 0.3, and the pink band marks the values this rules out. With the constraint (blue) the prediction passes through the allowed gap. Without it (black) the prediction drops into the excluded region."
figure_alt: "Two predicted curves, one passing through the allowed gap in a shaded band and one crossing the excluded region"
highlights:
  - value: "0 of 200"
    label: "simulated test points broke a constraint, against 77 for the unconstrained network"
  - value: "675 to 454"
    label: "altitude constraint violations in landing prediction, without and with the constraints"
  - value: "0.0018 to 0.0011"
    label: "mean squared error for solar inverter power, without and with the constraint"
---

## The problem

Bayesian neural networks (BNNs) report uncertainty with each prediction, but they learn only from data. Where data are scarce or noisy, their predictions can break physical laws or engineering limits. Writing such knowledge into the prior is hard, because the weights of a deep network have no physical meaning.

## How it works

We score how well the output of the network respects each rule and add that score to the training objective. We call the result a posterior regularized BNN (PR-BNN). A rule can be a range, a trend, or a curve shape, and several can be combined. Soft constraints allow rare violations, while hard constraints must hold. For hard constraints, an augmented Lagrangian method sets the weight of each rule during training, which avoids manual tuning.

## What we found

**Simulation.** The training data covered only part of the test range. The unconstrained network drifted through the upper bound, with a mean squared error of 0.232. With two bounds and a non-decreasing trend as hard constraints, the error fell to 0.0052 with no violations. An existing method, the output-constrained BNN (OC-BNN), violated a constraint at every weight setting we tried.

{% include pubfig.html src="/images/publications/2022-12-01-posterior-regularized-bnn-simulation.webp" alt="Four panels of fitted curves with bounds and uncertainty bands" caption="Learning a curve from data that end near x = 0.65. (a) Unconstrained BNN. (b, c) OC-BNN with two weight settings. (d) PR-BNN with hard constraints." %}

**Aircraft landing.** From 7,542 landings on Runway 26R at Atlanta, the network used 35 seconds of flight to predict the last 15 before touchdown. Soft constraints lowered the continuous ranked probability score, an error measure for probabilistic forecasts, from 0.0180 to 0.0107. Errors in latitude and course barely changed.

{% include pubfig.html src="/images/publications/2022-12-01-posterior-regularized-bnn-landing.webp" alt="Predicted and recorded altitude against longitude for one landing" caption="One landing, in normalized units. Over the last 15 seconds the constrained prediction (red) stays closer to the recorded track (green) than the unconstrained one (blue). Marker size shows the uncertainty." %}

**Solar power.** The operating rule here is that an inverter cuts its output when its transistors overheat. Adding it lowered the mean squared error of predicted power from 0.0018 to 0.0011, and from 0.0037 to 0.0017 in peak hours.

*This work was supported by the NASA University Leadership Initiative program (NNX17AJ86A) and the U.S. Department of Energy (DE-EE0009354).*
