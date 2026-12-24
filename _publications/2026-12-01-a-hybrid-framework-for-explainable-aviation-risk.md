---
title: "A Hybrid Framework for Explainable Aviation Risk: Causal Chain Extraction from Safety Reports with Physics-Based Failure Quantification and Interventional Analysis"
collection: publications
category: underreview
area: reliability-ai
representative: true
permalink: /publication/2026-12-01-a-hybrid-framework-for-explainable-aviation-risk
excerpt: "Turns 56,202 aviation safety reports into causal chains with a language model, then attaches physical models to selected factors. An analyst can ask how a gentler turn or earlier carburetor heat would change the modeled probability of a failure."
date: 2026-12-01
venue: "Under review at Knowledge-Based Systems"
arxiv: "https://arxiv.org/abs/2610.35658"
authors: "<b>Pang, Y.</b>, Tian, Y., Zhao, X., Hu, J., Clarke, J., & Jacobsen, H."
author_rank: 1
citation: "<b>Pang, Y.</b>, Tian, Y., Zhao, X., Hu, J., Clarke, J., & Jacobsen, H. (2026). “A Hybrid Framework for Explainable Aviation Risk: Causal Chain Extraction from Safety Reports with Physics-Based Failure Quantification and Interventional Analysis.” <i>arXiv preprint arXiv:2610.35658</i>."
bibtex: |
  @unpublished{pang2026hybrid,
    title = {A Hybrid Framework for Explainable Aviation Risk: Causal Chain Extraction from Safety Reports with Physics-Based Failure Quantification and Interventional Analysis},
    author = {Pang, Y. and Tian, Y. and Zhao, X. and Hu, J. and Clarke, J. and Jacobsen, H.},
    note = {Under review at Knowledge-Based Systems},
    year = {2026},
    eprint = {2610.35658},
    archivePrefix = {arXiv},
    primaryClass = {cs.LG},
    url = {https://arxiv.org/abs/2610.35658}
  }
header:
  teaser: publications/2026-12-01-a-hybrid-framework-for-explainable-aviation-risk.png
figure_caption: "Aggregate causation graph from 55,940 chains extracted from NTSB and FAA reports, layered from organizational factors to aerodynamic states. The graph keeps links stated in at least 300 reports whose lift, a measure of association, is at least 1. Thicker arrows have more reports behind them, and n is the number of reports that contain the factor."
figure_alt: "Layered graph of causal links between factors in aviation accident reports"
code: "https://github.com/YutianPangASU/AviationSafetyReportKnowledgeGraph"
data: "https://doi.org/10.5281/zenodo.23423657"
highlights:
  - value: "55,940"
    label: "valid causal chains extracted from 56,202 NTSB and FAA reports"
  - value: "90.8%"
    label: "of investigator-flagged causes recovered from the narrative alone, on 2,000 sampled reports"
  - value: "0.239 to 0.187"
    label: "modeled loss of control probability in a 35 kt wind once the turn is gentler"
  - value: "0.305 to 0.289"
    label: "modeled engine power loss probability in a humid descent once carburetor heat is applied"
---

## The problem

Accident reports record how investigators reconstructed a sequence of events. Counting factors across reports shows what recurs, but a count cannot say how much the risk would have fallen if the pilot had flown a gentler turn or applied carburetor heat earlier. Physical models can answer that question for a stated flight condition, yet they do not show which failures dominate in practice.

## How it works

A locally served language model reads each report from the National Transportation Safety Board (NTSB) and the Federal Aviation Administration (FAA) and writes an ordered chain of factors. The links from all chains form a graph, which identifies the leading contributing factors of each failure mode. Some of those factors have physical drivers, such as airspeed for a stall or temperature and dewpoint for icing. For these we attach a physical model and, where the reports carry the drivers, calibrate it against how often the factor is reported. A leaky noisy-OR model then combines all contributing factors into one failure probability.

{% include pubfig.html src="/images/publications/2026-12-01-a-hybrid-framework-framework.webp" alt="Diagram of the hybrid framework from safety reports to a failure probability" caption="The framework applied to engine power loss in a humid descent. Solid arrows follow the reports and dashed arrows follow the physics. Carburetor heat applied before ice forms changes only the icing term. Both final probabilities are conditional on a reported event." %}

The graph counts a link only when the chain states it, so a stated cause stays separate from two factors that happen to appear in the same report.

{% include pubfig.html src="/images/publications/2026-12-01-a-hybrid-framework-chains.webp" alt="Two accident records with their extracted causal links and report counts" caption="Links extracted from two NTSB records. Solid arrows mark the pairs counted at right, where open bars count reports that contain both factors and solid bars count reports that link them directly." %}

## Loss of control in flight

The first case study models a Cessna 172 maneuvering at low speed in a 35 kt surface wind. The modeled probability of loss of control rises from a corpus reference of 0.175 to 0.239. Adding about 10 kt of airspeed lowers it to 0.221, while a gentler turn, with a smaller and steadier load factor, lowers it to 0.187.

{% include pubfig.html src="/images/publications/2026-12-01-a-hybrid-framework-loss-of-control.webp" alt="Modeled probability of loss of control for five scenarios" caption="Modeled probability of loss of control, P(Y), for the reference, the maneuver, and three changes to it. The 95% intervals cover the terms fitted to the reports and hold the physical inputs fixed." %}

## Engine power loss

In a humid descent, applying carburetor heat before ice forms cuts the probability assigned to the icing path by a factor of 3.5. The total moves less, from 0.305 to 0.289, because fuel exhaustion and the other causes of power loss remain.

{% include pubfig.html src="/images/publications/2026-12-01-a-hybrid-framework-power-loss.webp" alt="Modeled probability of engine power loss for four scenarios" caption="Modeled probability of engine power loss, P(Y), in a humid descent, with carburetor heat, and with drier air." %}

On reports from 2015 onward, adding the physical score to the report variables raised the area under the receiver operating characteristic curve for icing from 0.550 to 0.580. Using raw temperature and dewpoint instead gave 0.596. The physical model is a slightly weaker predictor, but it lets an analyst trace each change in probability to a specific driver.

## Limits

Every probability is conditional on a reported event, since the archives do not count the flights that ended safely. Few reports carry the measurements that the physical models need, and only 0.44 percent of the links could be checked against a physical constraint. The same language model family extracted the chains and judged them, and most findings in the recall test come from records before 2008.

A related study applies the idea to construction in [our work on crane safety](/publication/2026-11-15-a-knowledge-enhanced-analytical-approach-to-crane-safety).

*This work was supported in part by the NASA University Leadership Initiative project "Autonomous Aerial Cargo Operations at Scale" (80NSSC21M071).*
