---
title: "Decentralized graph-based multi-agent reinforcement learning using reward machines"
collection: publications
category: manuscripts
area: aam
representative: true
permalink: /publication/2023-10-01-decentralized-graph-based-multi-agent-reinforcement-learning
excerpt: "Lets many agents learn multi-step tasks by describing each task as a small state machine and using information only from nearby agents. In a simulated epidemic across 20 regions, it improved the accumulated reward by 119 percent over a rule-based lockdown policy."
date: 2023-10-01
venue: "Neurocomputing"
pages: "126974"
volume: "564"
doi: "10.1016/j.neucom.2023.126974"
arxiv: "https://arxiv.org/abs/2110.00096"
authors: "Hu, J., Xu, Z., Wang, W., Qu, G., <b>Pang, Y.</b>, & Liu, Y."
author_rank: 3
citation: "Hu, J., Xu, Z., Wang, W., Qu, G., <b>Pang, Y.</b>, & Liu, Y. (2023). “Decentralized graph-based multi-agent reinforcement learning using reward machines.” <i>Neurocomputing</i>, 564, 126974."
bibtex: |
  @article{hu2023decentralized,
    title = {Decentralized graph-based multi-agent reinforcement learning using reward machines},
    author = {Hu, J. and Xu, Z. and Wang, W. and Qu, G. and Pang, Y. and Liu, Y.},
    journal = {Neurocomputing},
    volume = {564},
    doi = {10.1016/j.neucom.2023.126974},
    pages = {126974},
    year = {2023},
    eprint = {2110.00096},
    archivePrefix = {arXiv},
    primaryClass = {cs.MA},
    url = {https://arxiv.org/abs/2110.00096}
  }
header:
  teaser: publications/2023-10-01-decentralized-graph-rl-reward-machine.webp
figure_caption: "Reward machine for one delivery drone. The drone is rewarded for reaching the warehouse (U0 to U1), picking up the package (U1 to U2), and arriving at the destination (U3, red). A low battery ends the task in failure (U4, purple), and every step without progress costs a small penalty."
figure_alt: "State diagram with three task states, a goal state, and a failure state"
highlights:
  - value: "119%"
    label: "higher accumulated reward than a rule-based lockdown policy in the simulated epidemic"
  - value: "19 of 20"
    label: "regions completed their task, while 13 failed under the rule-based policy"
  - value: "1 hop"
    label: "of neighbor information was enough for good performance in that case"
---

## The problem

When many agents learn together, the number of joint situations grows exponentially with the number of agents. Tasks with several steps make this harder. If the reward comes only at the end, an agent rarely completes the whole sequence by chance.

## How it works

A reward machine describes the task of each agent as a few states with labeled transitions, so the agent knows which step it has reached and is rewarded along the way. Each agent learns its own policy from agents within a set number of hops on the graph that connects them. We prove that the influence of other agents decays exponentially with distance, which bounds the error of ignoring the distant ones. After training, agents act independently.

We call the method decentralized graph-based reinforcement learning using reward machines (DGRM). A deep version uses neural networks for large or continuous problems.

## What we found

**Drone delivery.** Six drones on a 4-by-5 grid each collect a package from a warehouse and deliver it. DGRM came close to the known optimal solution. Agents that used only their own information did best here, possibly because larger neighborhoods made the lookup tables too big to learn well.

**Epidemic control.** In a network model of the 20 regions of Italy, each region chose daily between no restrictions, social distancing, travel limits, and lockdown for four weeks. The task was to avoid two straight weeks of hospital overload or of lockdown. With one-hop information, deep DGRM improved the reward by 119 percent over a baseline that locks a region down when its hospitals fill up, and by 218 percent over agents that ignore their neighbors. A second hop added only 4 percent.

{% include pubfig.html src="/images/publications/2023-10-01-decentralized-graph-rl-neighborhood.webp" alt="Training curves of reward for neighborhood sizes from zero to five hops" caption="Training in the epidemic case for neighborhoods of κ hops. Without neighbor information (κ = 0) the reward stays low, and one hop recovers most of the gain." %}

{% include pubfig.html src="/images/publications/2023-10-01-decentralized-graph-rl-regions.webp" alt="Reward of each of 20 regions under the learned policy and the baseline" caption="Reward of each region under deep DGRM and under the lockdown baseline. Large negative values mark regions that failed the task." %}

## Limits

Every agent needs its own reward machine, and the machines are assumed to be known. Learning them from experience, or splitting a team task into individual ones, is left for future work. All results come from simulation.

*This work was supported by the NASA University Leadership Initiative program (NNX17AJ86A).*
