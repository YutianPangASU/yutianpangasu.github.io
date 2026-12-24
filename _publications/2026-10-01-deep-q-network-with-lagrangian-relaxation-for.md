---
title: "Deep Q-Network With Lagrangian Relaxation for Autonomous Aircraft Landing"
collection: publications
category: conferences
area: tracon
permalink: /publication/2026-10-01-deep-q-network-with-lagrangian-relaxation-for
excerpt: "Teaches an agent to land an aircraft by throttle while keeping the angle of attack within safe limits, using constrained deep Q-learning."
date: 2026-10-01
venue: "AIAA SCITECH 2026 Forum"
doi: "10.2514/6.2026-1983"
authors: "Momit, M. A., Jiang, W., Hussain, B. Z., Ammar, M., Bhujel, S., <b>Pang, Y.</b>, et al., & Hu, J."
author_rank: 3
citation: "Momit, M. A., Jiang, W., Hussain, B. Z., Ammar, M., Bhujel, S., <b>Pang, Y.</b>, et al., & Hu, J. (2026). “Deep Q-Network With Lagrangian Relaxation for Autonomous Aircraft Landing.” <i>AIAA SCITECH 2026 Forum</i>, p. 1983."
bibtex: |
  @inproceedings{momit2026deep,
    title = {Deep Q-Network With Lagrangian Relaxation for Autonomous Aircraft Landing},
    author = {Momit, M. A. and Jiang, W. and Hussain, B. Z. and Ammar, M. and Bhujel, S. and Pang, Y. and Hu, J. and others},
    booktitle = {AIAA SCITECH 2026 Forum},
    doi = {10.2514/6.2026-1983},
    pages = {1983},
    year = {2026}
  }
---

## The problem

Close to the ground an aircraft has little control authority to spare. A learning agent that explores freely there can exceed the safe angle of attack before it learns to land.

## How it works

We posed landing as a constrained Markov decision process with throttle as the control. The method adds an adaptive Lagrangian penalty to standard Q-learning. The penalty keeps the angle of attack within a prescribed range and steers the agent toward a defined touchdown region. Training used a two-dimensional physics simulation with lift, drag, and pitching moment taken from aerodynamic tables.

## What we found

Compared with an ordinary deep Q-network, the constrained version violated the angle-of-attack limit much less often and still landed safely and stably.
