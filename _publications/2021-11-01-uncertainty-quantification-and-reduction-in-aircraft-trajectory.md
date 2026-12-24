---
title: "Uncertainty quantification and reduction in aircraft trajectory prediction using Bayesian-Entropy information fusion"
collection: publications
category: manuscripts
area: enroute
permalink: /publication/2021-11-01-uncertainty-quantification-and-reduction-in-aircraft-trajectory
excerpt: "Fuses position data with physical constraints in a trajectory simulator to estimate the probability of an incident and the time remaining before it."
date: 2021-11-01
venue: "Reliability Engineering & System Safety"
pages: "107650"
volume: "212"
doi: "10.1016/j.ress.2021.107650"
authors: "Wang, Y., <b>Pang, Y.</b>, Chen, O., Iyer, H. N., Dutta, P., Menon, P. K., & Liu, Y."
author_rank: 2
citation: "Wang, Y., <b>Pang, Y.</b>, Chen, O., Iyer, H. N., Dutta, P., Menon, P. K., & Liu, Y. (2021). “Uncertainty quantification and reduction in aircraft trajectory prediction using Bayesian-Entropy information fusion.” <i>Reliability Engineering & System Safety</i>, 212, 107650."
bibtex: |
  @article{wang2021uncertainty,
    title = {Uncertainty quantification and reduction in aircraft trajectory prediction using Bayesian-Entropy information fusion},
    author = {Wang, Y. and Pang, Y. and Chen, O. and Iyer, H. N. and Dutta, P. and Menon, P. K. and Liu, Y.},
    journal = {Reliability Engineering \& System Safety},
    volume = {212},
    doi = {10.1016/j.ress.2021.107650},
    pages = {107650},
    year = {2021}
  }
---

## The problem

A warning is only useful if it arrives before the incident. That requires a prediction of the trajectory, its uncertainty, and the time left to act.

## How it works

Pilot behavior and weather enter a high-fidelity trajectory simulator as random variables. The Bayesian-Entropy method then updates them with two kinds of information: observations such as position reports, and physical constraints such as the location of the runway. The updated distributions give the probability of an adverse event and the time remaining to it.

## What we found

Two realistic examples show that the method can provide advance warning, which would give pilots and controllers time to act.
