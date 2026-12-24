---
title: "A Physics-Enhanced Causal Analysis to Crane Safety Investigation using Accident Reports and Physics Simulations"
collection: publications
category: underreview
area: reliability-ai
permalink: /publication/2026-11-15-a-knowledge-enhanced-analytical-approach-to-crane-safety
excerpt: "Links 7,188 crane safety reports with a tipover simulator. The reports show how severe accidents are, and the simulator estimates how likely a planned lift is to fail. Moving from half to full outrigger extension cut simulated failure probability by a median of 79 percent."
date: 2026-11-15
venue: "Under review at Advanced Engineering Informatics"
authors: "<b>Pang, Y.</b>*, Shin, Y., Barclay, W., Adams, C., Singhose, W., Kendall, A., & Clarke, J."
author_rank: 1
citation: "<b>Pang, Y.</b>*, Shin, Y., Barclay, W., Adams, C., Singhose, W., Kendall, A., & Clarke, J. (2026). “A Physics-Enhanced Causal Analysis to Crane Safety Investigation using Accident Reports and Physics Simulations.” <i>Advanced Engineering Informatics</i>, under review."
bibtex: |
  @unpublished{pang2026crane,
    title = {A Physics-Enhanced Causal Analysis to Crane Safety Investigation using Accident Reports and Physics Simulations},
    author = {Pang, Y. and Shin, Y. and Barclay, W. and Adams, C. and Singhose, W. and Kendall, A. and Clarke, J.},
    note = {Under review at Advanced Engineering Informatics},
    year = {2026}
  }
header:
  teaser: publications/2026-11-15-crane-safety-coupling.webp
figure_caption: "How the reports and the simulator fit together. Reports supply the share of tipover accidents that are fatal, P(F | E). The simulator supplies the probability that a lift with a given setup fails, P(E | θ), and compares the same lift with and without a setup error."
figure_alt: "Diagram linking accident reports, causal graphs, and a crane tipover simulator"
highlights:
  - value: "7,188"
    label: "reports read by a language model, covering 5,723 crane accidents"
  - value: "79%"
    label: "median cut in failure probability from full instead of half outrigger extension, 180 simulated lifts"
  - value: "11%"
    label: "the same median cut on weak ground, where larger mats rank first"
  - value: "1.5%"
    label: "mean absolute error against the crane's load chart in one accident reconstruction"
---

## The problem

Preventing fatal crane accidents requires knowing how a planned lift can fail and which measure would reduce that risk most. Accident reports describe what went wrong, but they leave out the lifts that ended safely, so they cannot give a probability of failure. A physics simulation can give that probability for a specified setup, though it is rarely connected to the causes that investigators record.

## How it works

A language model converts each report into an ordered causal chain built from 55 factor types. We then learn a causal graph for each type of injury and use it to compare the share of fatal accidents with and without a factor, among accidents with similar upstream conditions.

The graphs also point to the setup conditions that matter for a tipover. Those conditions become inputs to a simulator of a mobile crane on outriggers, calibrated on manufacturer load charts. It estimates how often a lift would tip over or break through the ground when the load, wind, and soil strength are uncertain.

{% include pubfig.html src="/images/publications/2026-11-15-crane-safety-simulator.webp" alt="Side and plan views of a mobile crane with the forces used in the tipover simulator" caption="The simulated crane from the side (left) and from above (right). Orange arrows show forces that tend to overturn the crane and blue arrows show weights that hold it down. Dashed pads and edges mark half-extended outriggers. The drawing is not to scale." %}

## What the reports show

Accidents during crane assembly had a higher adjusted fatal share, by 16 percentage points. Accidents that involved an outrigger error had a lower one, by 18 points. Both patterns hold in each of the two report sources. That does not make outrigger errors harmless. About 95 percent of those accidents are tipovers, which are less often fatal than other crane accidents. Reports measure severity once an accident has happened, so they cannot rank safety measures by how many failures they would prevent.

## What the simulator adds

We simulated 180 lifts of a reference crane with half-extended outriggers. Extending them fully reduced the failure probability by a median of 79 percent. On weak ground the reduction was only 11 percent, because the soil under the pads gives way first, and larger mats became the most effective measure.

The simulator can also be applied after an accident. For one fatal tipover it reproduced the load chart of the crane model involved with a mean absolute error of 1.5 percent. In that reconstruction, either full outrigger extension or a load within the rated capacity would have prevented the tipover.

## Limits

The fatality comparisons are associations among reported accidents, and reporting itself depends on severity. The simulator is static, and the reconstruction rests on assumed outrigger positions. It covers tipovers only, which are the primary mechanism in 12 percent of the fatal crane accidents in this sample.

The approach builds on [our work on aviation safety reports](/publication/2026-12-01-a-hybrid-framework-for-explainable-aviation-risk).

*This research was funded by the Sarah Pantip Wong Foundation through the Crane Safety Research Center at the Georgia Institute of Technology.*
