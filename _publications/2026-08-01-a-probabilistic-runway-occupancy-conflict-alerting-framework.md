---
title: "A Probabilistic Runway Occupancy Conflict Alerting Framework for Real-Time Runway Incursion Detection"
collection: publications
category: underreview
area: airport-ground
permalink: /publication/2026-08-01-a-probabilistic-runway-occupancy-conflict-alerting-framework
excerpt: "Tests whether a driver's radio request to cross a runway can warn of a conflict before surveillance has tracked the vehicle. In a replay of the 2026 LaGuardia accident with a corrected transcript, the modeled warning came about 17 seconds before impact."
date: 2026-08-01
venue: "Under review at AIAA Journal of Aerospace Information Systems"
authors: "Dong, Z., <b>Pang, Y.</b>*, & Clarke, J."
author_rank: 1
citation: "Dong, Z., <b>Pang, Y.</b>*, & Clarke, J. (2026). “A Probabilistic Runway Occupancy Conflict Alerting Framework for Real-Time Runway Incursion Detection.” <i>AIAA Journal of Aerospace Information Systems</i>."
bibtex: |
  @unpublished{dong2026probabilistic,
    title = {A Probabilistic Runway Occupancy Conflict Alerting Framework for Real-Time Runway Incursion Detection},
    author = {Dong, Z. and Pang, Y. and Clarke, J.},
    note = {Under review at AIAA Journal of Aerospace Information Systems},
    year = {2026}
  }
header:
  teaser: publications/2026-08-01-a-probabilistic-runway-occupancy-conflict-alerting-framework-architecture.webp
figure_caption: "The three layers of the framework. Tower speech, aircraft surveillance, and airport geometry are converted into a recommended action for the controller. ETA is the estimated time of arrival, and p<sub>O</sub> is the probability that both parties occupy the runway at the same time."
figure_alt: "Flow diagram from tower audio through clearance logic, time to conflict and risk assessment to a decision engine"
highlights:
  - value: "18 of 18"
    label: "sensitivity tests of the LaGuardia accident in which the estimated overlap exceeded the intervention threshold"
  - value: "about 17 s"
    label: "modeled warning before impact at LaGuardia, with a manually corrected transcript"
  - value: "4.8 s"
    label: "modeled warning before the crew's go-around call at Midway, with the runway entry supplied"
---

## The problem

Airport surveillance can only warn about traffic it can track, and many ground vehicles carry no transponder that broadcasts their position. In March 2026 an arriving aircraft struck a fire truck on a runway at LaGuardia. The surface radar had formed no reliable track of the truck and gave no alert. The driver, however, had asked by radio to cross that runway. We study whether such a request can provide advance warning.

## How it works

- **Clearance logic.** Speech recognition turns tower radio into text. The system keeps a record of active runway clearances and flags pairs that are incompatible.
- **Time to conflict.** Aircraft positions, airport geometry, and vehicle speeds give the time at which each party would reach the crossing.
- **Risk assessment.** The system estimates the probability of simultaneous runway occupancy and recommends an action, such as stopping the vehicle or sending the aircraft around.

## LaGuardia, 2026: speech shows the intent

The truck's request and nearby aircraft tracks were enough to identify the arriving aircraft, even though a transcription error had hidden its landing clearance. The estimated overlap exceeded the intervention threshold in all 18 combinations of clock offset, timing uncertainty, and vehicle speed that we tested. In a separate replay with a manually corrected transcript, the modeled warning preceded impact by approximately 17 seconds.

## Chicago Midway, 2025: surveillance shows the deviation

A crew correctly read back an instruction to hold short of a runway, then entered it in front of an arrival. Speech alone gave no sign of a problem. With the observed entry supplied to the system, the modeled warning preceded the arriving crew's own go-around call by 4.8 seconds. Both warning times include assumed processing and radio delays.

{% include pubfig.html src="/images/publications/2026-08-01-a-probabilistic-runway-occupancy-conflict-alerting-framework-midway.webp" alt="Ground tracks, altitude and distance to the runway intersection for the Midway near miss" caption="Reconstruction of the Midway near miss. Top: aircraft tracks around the runway intersection. Middle and bottom: altitude and distance to the intersection of the arriving aircraft. The dashed line marks the runway entry supplied to the system and the dotted line marks the crew&apos;s go-around call." narrow=true %}

## Limits

Both reconstructions concern events with known outcomes, and neither shows that a warning would have prevented the event. In ten separate recordings processed without supplying the conflict, the system raised two automatic alerts, and neither identified the actual deviation. The probabilistic timing rule can also trigger when there is no conflict. Of 30 aircraft pairs that crossed a LaGuardia runway intersection at separate times, 8 still triggered it after departure acceleration was taken into account, down from 15. A forward-looking evaluation with synchronized recordings and tracks is needed, as are simulator trials with controllers and crews.

The speech component builds on [From Voice to Safety](/publication/2026-09-01-from-voice-to-safety-language-ai-powered).

*This work was supported by the NASA University Leadership Initiative project "Autonomous Aerial Cargo Operations at Scale" (80NSSC21M071).*
