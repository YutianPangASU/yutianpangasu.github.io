---
title: "Optimal maintenance scheduling under uncertainties using Linear Programming-enhanced Reinforcement Learning"
collection: publications
category: manuscripts
area: reliability-ai
permalink: /publication/2022-11-01-optimal-maintenance-scheduling-under-uncertainties-using-linear
excerpt: "Schedules maintenance under random degradation and repair outcomes, using reinforcement learning strengthened by linear programming."
date: 2022-11-01
venue: "Engineering Applications of Artificial Intelligence"
pages: "104655"
volume: "109"
doi: "10.1016/j.engappai.2021.104655"
authors: "Hu, J., Wang, Y., <b>Pang, Y.</b>, & Liu, Y."
author_rank: 3
citation: "Hu, J., Wang, Y., <b>Pang, Y.</b>, & Liu, Y. (2022). “Optimal maintenance scheduling under uncertainties using Linear Programming-enhanced Reinforcement Learning.” <i>Engineering Applications of Artificial Intelligence</i>, 109, 104655."
bibtex: |
  @article{hu2022optimal,
    title = {Optimal maintenance scheduling under uncertainties using Linear Programming-enhanced Reinforcement Learning},
    author = {Hu, J. and Wang, Y. and Pang, Y. and Liu, Y.},
    journal = {Engineering Applications of Artificial Intelligence},
    doi = {10.1016/j.engappai.2021.104655},
    volume = {109},
    pages = {104655},
    year = {2022}
  }
---

## The problem

Components degrade at random, and a repair does not always restore them as expected. A maintenance policy has to keep the system reliable at the lowest cost while both remain uncertain.

## How it works

We formulated the task as a Markov decision process and solved it with a rollout form of reinforcement learning strengthened by linear programming. It handles deterministic and stochastic scheduling over an infinite horizon, and it can be used online as actual degradation and maintenance outcomes are observed.

## What we found

The method reached a suitable policy efficiently, with accuracy similar to existing methods.
