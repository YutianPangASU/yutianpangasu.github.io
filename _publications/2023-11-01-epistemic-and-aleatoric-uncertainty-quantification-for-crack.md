---
title: "Epistemic and aleatoric uncertainty quantification for crack detection using a Bayesian Boundary Aware Convolutional Network"
collection: publications
category: manuscripts
area: reliability-ai
representative: true
permalink: /publication/2023-11-01-epistemic-and-aleatoric-uncertainty-quantification-for-crack
excerpt: "A crack detection network that reports how sure it is, separating uncertainty due to limited training data from noise in the image. Training it to sharpen crack boundaries raised detection scores and lowered calibration error on two benchmark datasets."
date: 2023-11-01
venue: "Reliability Engineering & System Safety"
pages: "109547"
volume: "240"
doi: "10.1016/j.ress.2023.109547"
arxiv: "https://arxiv.org/abs/2302.06827"
authors: "Rathnakumar, R., <b>Pang, Y.</b>, & Liu, Y."
author_rank: 2
citation: "Rathnakumar, R., <b>Pang, Y.</b>, & Liu, Y. (2023). “Epistemic and aleatoric uncertainty quantification for crack detection using a Bayesian Boundary Aware Convolutional Network.” <i>Reliability Engineering & System Safety</i>, 240, 109547."
bibtex: |
  @article{rathnakumar2023epistemic,
    title = {Epistemic and aleatoric uncertainty quantification for crack detection using a Bayesian Boundary Aware Convolutional Network},
    author = {Rathnakumar, R. and Pang, Y. and Liu, Y.},
    journal = {Reliability Engineering \& System Safety},
    volume = {240},
    doi = {10.1016/j.ress.2023.109547},
    pages = {109547},
    year = {2023},
    eprint = {2302.06827},
    archivePrefix = {arXiv},
    primaryClass = {cs.CV},
    url = {https://arxiv.org/abs/2302.06827}
  }
header:
  teaser: publications/2023-11-01-epistemic-and-aleatoric-uncertainty-quantification-for-crack.png
figure_caption: "Example crack detections. From left to right: input image, prediction, ground truth, epistemic uncertainty, and aleatoric uncertainty."
figure_alt: "Grid of crack images with predicted cracks, true cracks, and two uncertainty maps"
highlights:
  - value: "0.80 vs 0.71"
    label: "F1 score on DeepCrack, against a baseline trained without the boundary losses"
  - value: "0.70 vs 0.64"
    label: "F1 score on CrackForest, against the same baseline"
  - value: "0.104 vs 0.147"
    label: "expected calibration error on DeepCrack, where lower is better"
---

## The problem

Cameras make it practical to inspect roads and concrete structures at scale. Maintenance decisions, however, depend on where a crack ends and on whether the detection can be trusted. A standard network gives a single answer, often with too much confidence, and gives no warning when images in the field differ from its training data.

## How it works

We built a Bayesian Boundary Aware Convolutional Network (B-BACN), which labels every pixel as crack or background and attaches two kinds of uncertainty.

- **Epistemic uncertainty** reflects what the model has not learned. The network runs 25 times with random units switched off (Monte Carlo dropout), and the spread of the answers is measured.
- **Aleatoric uncertainty** reflects noise in the image and is learned as an extra output.

Two added training losses pull the predicted crack outline toward the true boundary and improve the overlap with the labeled region.

## What we found

| Test data | Model | F1 score | Calibration error |
|---|---|---|---|
| DeepCrack | Baseline | 0.709 | 0.147 |
| DeepCrack | B-BACN | **0.801** | 0.104 |
| DeepCrack | B-BACN, temperature scaled | 0.796 | **0.090** |
| CrackForest | Baseline | 0.639 | 0.099 |
| CrackForest | B-BACN | **0.699** | 0.076 |
| CrackForest | B-BACN, temperature scaled | 0.697 | **0.059** |

{% include pubfig.html src="/images/publications/2023-11-01-crack-detection-uncertainty-dropout.webp" alt="Epistemic uncertainty, calibration error, and F1 score against dropout ratio for two models" caption="Effect of the dropout ratio on DeepCrack. The boundary aware network (orange, labeled ABLIOU) has a higher F1 score and a lower expected calibration error (ECE) than the baseline (blue) at every ratio tested." %}

We also trained on CrackForest and tested on DeepCrack, which the network had not seen. Epistemic uncertainty and calibration error rose, while aleatoric uncertainty changed little. This suggests that epistemic uncertainty can warn of a shift in the data.

{% include pubfig.html src="/images/publications/2023-11-01-crack-detection-uncertainty-shift.webp" alt="Four line plots comparing uncertainty and calibration error on familiar and unseen data" caption="B-BACN trained on CrackForest (CFD) with a growing number of images, then tested on CFD and on the unseen DeepCrack data. Epistemic uncertainty and calibration error (ECE) are higher on the unseen data, while aleatoric uncertainty is similar." %}

## Limits

Monte Carlo dropout is easy to add, but its uncertainty did not shrink steadily toward zero with more training data. Calibration was weaker for crack pixels than for background, and it worsened on unseen and noisy images. Of the alternatives we compared, Concrete Dropout had the lowest epistemic uncertainty and the highest F1 score on DeepCrack (0.811).

Related work: [Bayesian Approach for Uncertainty Quantification of Neural Networks-Based Crack Diagnostics](/publication/2025-12-01-bayesian-approach-for-uncertainty-quantification-of-neural).

*This work was supported by the Competitive Academic Agreement Program of the Pipeline and Hazardous Materials Safety Administration, U.S. Department of Transportation (693JK31950002CAAP).*
