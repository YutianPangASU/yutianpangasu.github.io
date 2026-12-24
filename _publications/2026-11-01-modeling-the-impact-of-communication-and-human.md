---
title: "Modeling the Impact of Communication and Human Uncertainties on Runway Capacity in Terminal Airspace"
collection: publications
category: manuscripts
area: tracon
representative: true
permalink: /publication/2026-11-01-modeling-the-impact-of-communication-and-human
excerpt: "Measures how unreliable radio links and human response times reduce the number of aircraft a runway can land. In simulation, voice communication loses merging capacity quickly as the link degrades, while digital datalink and automated vectoring hold up better."
date: 2026-11-01
venue: "Journal of Air Transport Management"
pages: "103048"
volume: "136"
doi: "10.1016/j.jairtraman.2026.103048"
arxiv: "https://arxiv.org/abs/2510.09943"
authors: "<b>Pang, Y.</b>*, Kendall, A., & Clarke, J."
author_rank: 1
citation: "<b>Pang, Y.</b>*, Kendall, A., & Clarke, J. (2026). “Modeling the Impact of Communication and Human Uncertainties on Runway Capacity in Terminal Airspace.” <i>Journal of Air Transport Management</i>, 136, 103048."
bibtex: |
  @article{pang2026modeling,
    title = {Modeling the Impact of Communication and Human Uncertainties on Runway Capacity in Terminal Airspace},
    author = {Pang, Y. and Kendall, A. and Clarke, J.},
    journal = {Journal of Air Transport Management},
    volume = {136},
    pages = {103048},
    doi = {10.1016/j.jairtraman.2026.103048},
    year = {2026},
    eprint = {2510.09943},
    archivePrefix = {arXiv},
    primaryClass = {eess.SY},
    url = {https://arxiv.org/abs/2510.09943}
  }
header:
  teaser: publications/2026-11-01-modeling-the-impact-of-communication-and-human.png
figure_caption: "The merging scenario. Straight-in arrivals are already lined up with the runway. Downwind arrivals must find a large enough gap, receive the turn instruction, and complete a continuous turn to join them."
figure_alt: "Diagram of downwind aircraft turning to merge between straight-in arrivals"
highlights:
  - value: "82 to 10%"
    label: "of merging aircraft turn immediately in light traffic when voice availability drops from 1.0 to 0.6"
  - value: "82 to 49%"
    label: "of them do so when instructions travel over a digital datalink instead"
  - value: "55 of 55"
    label: "recorded Seattle scenarios where an automated planner matched or exceeded historical throughput"
---

## The problem

Many runway capacity estimates treat communication and human response in a simplified way. In practice a radio call takes several seconds, links drop out, and response times vary. These delays matter most when one stream of arrivals must merge into another, because a gap that is open when the controller speaks may have closed by the time the aircraft turns.

## How it works

We built a simulation of two arrival streams sharing one runway. For a downwind aircraft to merge, the link must stay up for the whole message, the pilot must respond, and the turn itself takes 60 seconds. It turns only if the gap between straight-in arrivals will still be large enough by then. Otherwise it keeps flying downwind and tries again.

Pilot response averages 5 seconds. Voice messages last 2 to 7 seconds, with a mean of 4, while datalink messages are nearly instantaneous. Link availability, the share of time the link is usable, is varied from 1.0 down to 0.5. Its model comes from our study of [remotely piloted aircraft under communication uncertainties](/publication/2026-10-01-the-reliability-of-remotely-piloted-aircraft-system).

## What we found

Throughput grows almost linearly with traffic until either stream approaches about 40 aircraft per hour, and then the merge becomes the bottleneck. With voice radio, a weaker link lowers throughput noticeably when downwind demand is high. With datalink the contours barely move.

{% include pubfig.html src="/images/publications/2026-11-01-modeling-the-impact-throughput.webp" alt="Six contour plots of runway throughput for voice and datalink at three availability levels" caption="Runway throughput in aircraft per hour against straight-in demand (horizontal) and downwind demand (vertical). Rows compare voice radio with digital datalink, and columns lower the link availability P<sub>A</sub> from 1.0 to 0.6." %}

The effect is clearer in the share of downwind aircraft that can turn immediately. At about 5 straight-in and 10 downwind aircraft per hour, that share is about 0.82 with a perfect link. At an availability of 0.6 it falls to about 0.10 over voice and 0.49 over datalink.

{% include pubfig.html src="/images/publications/2026-11-01-modeling-the-impact-immediate-turn.webp" alt="Four contour plots of the immediate turn fraction for voice and datalink at two availability levels" caption="Fraction of downwind aircraft that turn without holding, for voice radio (top) and digital datalink (bottom) at link availability P<sub>A</sub> of 1.0 (left) and 0.6 (right). Contour levels differ between panels." %}

## Automated vectoring

In a second study we tested an existing planner that learns vectoring decisions from recorded arrivals at Seattle-Tacoma International Airport. It matched or exceeded the throughput of the historical tracks in all 55 scenarios. We then added traffic and link outages. Throughput stayed nearly constant as availability fell, although fewer aircraft could turn immediately.

{% include pubfig.html src="/images/publications/2026-11-01-modeling-the-impact-planner.webp" alt="Throughput of planned and historical trajectories in 55 traffic scenarios" caption="Throughput of the automated planner (circles) and the historical tracks (squares) in 55 recorded scenarios, sorted by number of aircraft. Red marks scenarios where the planner does better and black marks ties." %}

## Limits

All aircraft belong to one weight class with 64 seconds of spacing, so the results are an upper envelope for mixed traffic. Each run covers one hour, which underestimates holding time at high demand. The availability levels are a sensitivity sweep and are not calibrated to a specific radio system.

*This work was supported by the NASA University Leadership Initiative project "Autonomous Aerial Cargo Operations at Scale" (80NSSC21M071).*
