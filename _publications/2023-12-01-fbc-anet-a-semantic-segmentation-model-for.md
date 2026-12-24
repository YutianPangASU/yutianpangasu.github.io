---
title: "FBC-ANet: A Semantic Segmentation Model for UAV Forest Fire Images Combining Boundary Enhancement and Context Awareness"
collection: publications
category: manuscripts
area: reliability-ai
permalink: /publication/2023-12-01-fbc-anet-a-semantic-segmentation-model-for
excerpt: "Segments small, partly hidden forest fires in drone images with a lightweight network that sharpens boundaries and uses context."
date: 2023-12-01
venue: "Drones"
pages: "456"
volume: "7(7)"
doi: "10.3390/drones7070456"
authors: "Zhang, L., Wang, M., Ding, Y., Wan, T., Qi, B., & <b>Pang, Y.</b>"
author_rank: 3
citation: "Zhang, L., Wang, M., Ding, Y., Wan, T., Qi, B., & <b>Pang, Y.</b> (2023). “FBC-ANet: A Semantic Segmentation Model for UAV Forest Fire Images Combining Boundary Enhancement and Context Awareness.” <i>Drones</i>, 7(7), 456."
bibtex: |
  @article{zhang2023fbc,
    title = {FBC-ANet: A Semantic Segmentation Model for UAV Forest Fire Images Combining Boundary Enhancement and Context Awareness},
    author = {Zhang, L. and Wang, M. and Ding, Y. and Wan, T. and Qi, B. and Pang, Y.},
    journal = {Drones},
    doi = {10.3390/drones7070456},
    volume = {7},
    number = {7},
    pages = {456},
    year = {2023}
  }
---

## The problem

An early forest fire seen from a drone is small, irregular in outline, and often partly hidden by trees. These are the conditions in which ordinary segmentation networks lose the fire.

## How it works

FBC-ANet is a lightweight encoder and decoder network with two additions. A context-aware module helps the encoder recognize fire pixels from their surroundings, and a boundary enhancement module sharpens the edges in the decoder.

## What we found

On the public FLAME dataset the model segmented small fires better than the baseline.

| Measure on FLAME | FBC-ANet |
|---|---|
| Accuracy | 92.19% |
| F1 score | 90.76% |
| Intersection over union | 83.08% |
