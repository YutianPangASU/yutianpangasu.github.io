---
title: "The Reliability of Remotely Piloted Aircraft System Performance under Aeronautical Communication Uncertainties"
collection: publications
category: manuscripts
area: aam
representative: true
permalink: /publication/2026-10-01-the-reliability-of-remotely-piloted-aircraft-system
excerpt: "Measures how delay and signal loss in the control link affect a remotely piloted aircraft, using more than one million simulated flights for each of two missions. Success drops sharply past a limit, and certain delays defeat the harder mission even without signal loss."
date: 2026-10-01
venue: "Reliability Engineering & System Safety"
pages: "112670"
volume: "272"
doi: "10.1016/j.ress.2026.112670"
arxiv: "https://arxiv.org/abs/2501.07743"
authors: "<b>Pang, Y.</b>*, Kendall, A., & Clarke, J."
author_rank: 1
citation: "<b>Pang, Y.</b>*, Kendall, A., & Clarke, J. (2026). “The Reliability of Remotely Piloted Aircraft System Performance under Aeronautical Communication Uncertainties.” <i>Reliability Engineering & System Safety</i>, 272, 112670."
bibtex: |
  @article{pang2026reliability,
    title = {The Reliability of Remotely Piloted Aircraft System Performance under Aeronautical Communication Uncertainties},
    author = {Pang, Y. and Kendall, A. and Clarke, J.},
    journal = {Reliability Engineering \& System Safety},
    volume = {272},
    pages = {112670},
    doi = {10.1016/j.ress.2026.112670},
    year = {2026},
    eprint = {2501.07743},
    archivePrefix = {arXiv},
    primaryClass = {eess.SY},
    url = {https://arxiv.org/abs/2501.07743}
  }
header:
  teaser: publications/2026-10-01-the-reliability-of-remotely-piloted-aircraft-system.png
figure_caption: "The case study. A pilot on the ground flies an aircraft through waypoints (WP1, WP2) over a radio link. Commands and aircraft states are delayed in each direction by a latency &epsilon;, and the signal can drop out completely for part of the flight."
figure_alt: "Illustration of a remotely piloted aircraft flying between two waypoints with a delayed and interrupted link to a ground station"
highlights:
  - value: "over 1 million"
    label: "simulated flights for each of two waypoint missions"
  - value: "0.063 s"
    label: "one-way delay at which the harder mission fails with no signal loss, while 0.062 s and 0.064 s succeed"
  - value: "Communicability"
    label: "a proposed metric that combines link availability, continuity, and transaction time"
---

## The problem

A remotely piloted aircraft depends on its command and control link. The link adds delay, and sometimes it disappears. Earlier simulation studies tested a handful of delay or loss values. We wanted the complete picture of how both effects together change the chance of completing a mission, using a full flight dynamics model.

## How it works

The aircraft is a simulated F-16 with six degrees of freedom, flown through a sequence of fixed waypoints. Every control command arrives late by twice the one-way latency. The link switches at random between on and off, and its long-run share of time on is the availability. When the link is lost, the flight controller tries to return the aircraft to steady, level flight.

{% include pubfig.html src="/images/publications/2026-10-01-the-reliability-of-remotely-piloted-aircraft-system-missions.webp" alt="Ground tracks of the hard and simple waypoint missions" caption="Ground tracks of the two missions. The hard mission has four waypoints and forces a minimum-radius turn to reach the last one. The simple mission has three." %}

We drew one-way latency between 0 and 0.1 seconds and availability between 0.5 and 1. This gave 1,124,413 simulated flights for the hard mission and 1,109,958 for the simple one.

## What we found

Success falls as latency rises or availability drops. Past a certain point the decline becomes steep. The harder mission needs lower latency and higher availability to reach the same success rate.

{% include pubfig.html src="/images/publications/2026-10-01-the-reliability-of-remotely-piloted-aircraft-system-success-map.webp" alt="Heat maps of mission success rate against availability and latency for two missions" caption="Mission success rate for each combination of availability (horizontal) and one-way latency (vertical). Light areas succeed and dark areas fail. The thin dark line near 0.063 s at high availability in the hard mission is the latency blockage described below." %}

The hard mission also shows an effect we call **latency blockage**. With a perfect signal and a one-way latency of 0.063 seconds, the aircraft keeps circling and never reaches the last waypoint. At 0.062 or 0.064 seconds it completes the mission. More delay is therefore not always worse. The exact values are believed to depend on the mission and the control system.

{% include pubfig.html src="/images/publications/2026-10-01-the-reliability-of-remotely-piloted-aircraft-system-latency-blockage.webp" alt="Three ground tracks at latencies of 0.062, 0.063 and 0.064 seconds, the middle one circling" caption="Ground tracks of the hard mission with no signal loss at three nearly equal one-way latencies. Only the middle case is trapped in a circle." %}

## A single measure of link quality

Aviation standards describe a communication link through separate parameters. We combine three of them into *communicability*, the probability that a message of a given duration, sent at a random time with a given latency, gets through. Plotting mission success against it helps to read off the largest latency a mission can tolerate on a given data link.

## Limits

The simulator is a simplified open-source F-16 model with a linear controller tuned around one flight condition. The missions use static waypoints, whereas many real operations involve several moving aircraft. A theoretical stability analysis that would explain the observed limits is left for future work.

A follow-up asks [how far a better link can make up for less capable autonomy](/publication/2026-10-01-communication-and-autonomy-level-tradeoff-for-autonomous).

*This work was supported by the NASA University Leadership Initiative project "Autonomous Aerial Cargo Operations at Scale" (80NSSC21M071).*
