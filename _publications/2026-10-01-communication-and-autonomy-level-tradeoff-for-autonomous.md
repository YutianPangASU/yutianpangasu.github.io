---
title: "Impact of the Performance of Autonomy and Communication Subsystems on the Level-of-Safety of Partially Autonomous Machine Systems"
collection: publications
category: underreview
area: aam
permalink: /publication/2026-10-01-communication-and-autonomy-level-tradeoff-for-autonomous
excerpt: "Expresses the safety of a partially autonomous system in closed form, from the performance of its autonomy and its communication link. One criticality ratio sets how far a better link can stand in for better autonomy."
date: 2026-10-01
venue: "Under review at Reliability Engineering & System Safety"
arxiv: "https://arxiv.org/abs/2611.33629"
authors: "<b>Pang, Y.</b>* & Clarke, J."
author_rank: 1
citation: "<b>Pang, Y.</b>* & Clarke, J. (2026). “Impact of the Performance of Autonomy and Communication Subsystems on the Level-of-Safety of Partially Autonomous Machine Systems.” <i>arXiv preprint arXiv:2611.33629</i>."
bibtex: |
  @unpublished{pang2026communication,
    title = {Impact of the Performance of Autonomy and Communication Subsystems on the Level-of-Safety of Partially Autonomous Machine Systems},
    author = {Pang, Y. and Clarke, J.},
    note = {Under review at Reliability Engineering \& System Safety},
    year = {2026},
    eprint = {2611.33629},
    archivePrefix = {arXiv},
    primaryClass = {eess.SY},
    url = {https://arxiv.org/abs/2611.33629}
  }
header:
  teaser: publications/2026-10-01-communication-and-autonomy-level-tradeoff-for-autonomous-frontier.webp
figure_caption: "Combinations of autonomy and link availability that give the same level of safety, here a budget of 10<sup>-9</sup> failures per flight hour. MTBI is the mean time between interventions. Each curve is one value of the criticality ratio &rho;, and points above a curve meet the budget. When &rho; is small, a highly available link greatly lowers the MTBI needed. The curves are exact at zero latency and optimistic otherwise."
figure_alt: "Curves of required mean time between interventions against communication availability for several criticality ratios"
highlights:
  - value: "about 100×"
    label: "cut in the required time between interventions at a criticality ratio of 0.01, perfect link versus none"
  - value: "2×"
    label: "the most that a perfect link can offer at a criticality ratio of 1"
  - value: "5 parameters"
    label: "describe the system, three for autonomy and two for the communication link"
---

## The problem

A growing number of vehicles run on their own and call a remote human only when they meet a situation they cannot handle. Safety then rests on two subsystems. The autonomy determines how often help is needed and how much time there is to give it. The communication link determines whether help can arrive, and how late. These are usually evaluated separately, which leaves open how much a better link can make up for weaker autonomy.

## How it works

Three measurable quantities describe the autonomy:

- the **mean time between interventions**, or how rarely help is needed
- the **urgency**, the mean time available before failure
- the **complexity**, the mean time to understand the situation, decide, and act

The link is described by its **availability** and its **latency**. An intervention succeeds if the link is up and the response, including the delay, fits within the time available. With exponentially distributed times this probability has a closed form. Combined with how often help is needed, it gives a residual failure rate per hour that can be compared with a safety budget.

## The criticality ratio

The tradeoff is shaped by one dimensionless number, the criticality ratio &rho;. It is the complexity plus the latency, divided by the urgency. In other words, it compares the time an intervention takes with the time there is.

| Criticality ratio &rho; | Reduction in required time between interventions, perfect link against no link |
|---|---|
| 0.01 | about 100 times |
| 0.02 | about 50 times |
| 0.1 | 11 times |
| 1 | 2 times |

*Values hold for fixed autonomy parameters. At the same ratio, any latency in the link lowers the benefit further.*

When interventions are quick relative to the time available, investing in the link pays off. As the ratio approaches one, most of the safety has to come from the autonomy itself.

## Two illustrations for remotely piloted aircraft

In a routine function with a mean urgency of 60 seconds, the time between interventions dominates. Across most of the map, better availability changes the failure rate by less than one severity class.

{% include pubfig.html src="/images/publications/2026-10-01-communication-and-autonomy-level-tradeoff-for-autonomous-risk-map.webp" alt="Map of residual failure rate against autonomy and communication availability" caption="Routine function. Color is the mean residual failure rate per flight hour. The horizontal axis is the base-10 logarithm of the mean time between interventions. Solid lines meet each safety budget on average, and dashed lines meet it at 95% assurance." %}

In a rare but more urgent function, with a mean urgency of 30 seconds, the link decides the outcome. Meeting a budget of 10<sup>-7</sup> per flight hour on average requires a latency below about 0.45 seconds even if the link is always available. At 95 percent assurance, no link meets that budget under the assumed uncertainty.

{% include pubfig.html src="/images/publications/2026-10-01-communication-and-autonomy-level-tradeoff-for-autonomous-link-map.webp" alt="Map of residual failure rate against communication availability and latency, with a small compliant corner" caption="Urgent function. The hatched corner is the only region that meets the budget on average. Shaded bands show representative latencies for line of sight, beyond line of sight, and satellite links." %}

## Limits

The parameter values are assumed, so the illustrations do not establish the safety of any aircraft. The model leaves out queues of simultaneous requests and human errors unrelated to time pressure, and it treats an outage as lasting for the whole intervention window. We propose a simulation procedure to estimate the autonomy parameters for a real design, but it has not been demonstrated yet.

The model follows our simulation study of [remotely piloted aircraft under communication uncertainty](/publication/2026-10-01-the-reliability-of-remotely-piloted-aircraft-system), in which the autonomy was held fixed.

*This work was supported by the NASA University Leadership Initiative project "Autonomous Aerial Cargo Operations at Scale" (80NSSC21M071).*
