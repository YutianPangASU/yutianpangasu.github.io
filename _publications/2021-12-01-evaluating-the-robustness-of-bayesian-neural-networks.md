---
title: "Evaluating the Robustness of Bayesian Neural Networks Against Different Types of Attacks"
collection: publications
category: conferences
area: reliability-ai
permalink: /publication/2021-12-01-evaluating-the-robustness-of-bayesian-neural-networks
excerpt: "Tests whether Bayesian neural networks resist manipulated images better than a standard network. On traffic sign and satellite images they kept more accuracy under most adversarial attacks, and making only the final classifier Bayesian worked about as well as a fully Bayesian network."
date: 2021-12-01
venue: "CVPR 2021 Workshop on Adversarial Machine Learning in Real-World Computer Vision Systems"
arxiv: "https://arxiv.org/abs/2106.09223"
authors: "<b>Pang, Y.</b>, Cheng, S., Hu, J., & Liu, Y."
author_rank: 1
citation: "<b>Pang, Y.</b>, Cheng, S., Hu, J., & Liu, Y. (2021). “Evaluating the Robustness of Bayesian Neural Networks Against Different Types of Attacks.” <i>CVPR 2021 Workshop on Adversarial Machine Learning in Real-World Computer Vision Systems</i>."
bibtex: |
  @inproceedings{pang2021evaluating,
    title = {Evaluating the Robustness of Bayesian Neural Networks Against Different Types of Attacks},
    author = {Pang, Y. and Cheng, S. and Hu, J. and Liu, Y.},
    booktitle = {CVPR 2021 Workshop on Adversarial Machine Learning in Real-World Computer Vision Systems},
    year = {2021},
    eprint = {2106.09223},
    archivePrefix = {arXiv},
    primaryClass = {cs.LG},
    url = {https://arxiv.org/abs/2106.09223}
  }
highlights:
  - value: "76% vs 2%"
    label: "traffic sign accuracy under a projected gradient descent attack, Bayesian classifier against standard network"
  - value: "14 tests"
    label: "six kinds of image corruption and eight adversarial attacks, on two datasets"
---

## The question

Small, deliberate changes to an image can make a neural network misread it. This matters for systems that act on camera images, such as autonomous vehicles. Many defenses retrain the network on attacked images, but new attacks keep appearing. Bayesian networks learn a distribution over each weight instead of a single value. We tested whether this alone makes them harder to fool, without any adversarial training.

## What we did

We trained a standard convolutional network (CNN) and two kinds of Bayesian network on the same VGG-16 design. In one, every layer is Bayesian. In the other, only the final classifier is. The data were German traffic signs in 43 classes and satellite images labeled as plane or no plane. Attacked images were generated against the standard network and then shown to every model, and each experiment was run five times.

## What we found

| Attack on traffic signs (test accuracy, %) | Standard CNN | Bayesian classifier only | Fully Bayesian |
|---|---|---|---|
| None | 96.3 | 96.9 | 97.3 |
| Projected gradient descent (PGD) | 2.4 | 76.5 | 78.8 |
| Fast gradient sign (FGSM) | 28.8 | 57.1 | 60.0 |
| Basic iterative (BIM) | 28.4 | 66.7 | 69.3 |
| Carlini and Wagner | 83.8 | 95.4 | 95.8 |
| DeepFool | 4.0 | 19.5 | 20.6 |
| Momentum iterative (MIM) | 2.3 | 58.5 | 62.9 |
| Square | 15.3 | 71.7 | 80.2 |
| SPSA | 3.3 | 3.8 | 3.8 |

*Perturbation budget of 0.10. Both Bayesian networks were trained with Bayes By Backprop.*

Making only the classifier Bayesian gave most of the benefit and took less time to train. On the satellite images the gain under PGD was smaller, from 1.8 to 22.6 percent. For blurred images the standard network was already accurate, so the Bayesian versions added little.

{% include pubfig.html src="/images/publications/2021-12-01-robustness-bayesian-neural-networks-training-time.webp" alt="Box plots of training time for partly and fully Bayesian networks" caption="Training time on the traffic sign data for networks with only a Bayesian classifier (BNN, left) and fully Bayesian networks (F-BNN, right). Labels are the inference methods: Bayes By Backprop (BBB), Flipout, variational inference (VI), and local reparameterization (LRT). The vertical scales differ." %}

## Limits

Bayesian networks still fail when the change is large enough for a person to see, as with SPSA on traffic signs. The attacks were built against the standard network, and attacks designed for Bayesian networks remain to be tested.

A related paper is [Robust Satellite Image Classification with Bayesian Deep Learning](/publication/2022-11-01-robust-satellite-image-classification-with-bayesian-deep).
