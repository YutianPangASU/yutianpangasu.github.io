---
permalink: /
title: "About me"
seo_title: "Homepage"
author_profile: true
wallpaper: /images/wallpapers/wall1-bg.webp
redirect_from: 
  - /about/
  - /about.html
---

I am a postdoctoral research fellow in the Department of Aerospace Engineering & Engineering Mechanics at The University of Texas at Austin, working with Prof. John-Paul Clarke. My research focuses on **aerospace safety under uncertainty**: I develop methods to predict how aircraft will move, to optimize decisions, and to assess the safety of those decisions when the operating conditions are uncertain. The applications are in **smart aviation, including air transportation, air traffic control, advanced air mobility, and advanced aerial operations**, and they extend to space traffic. I use both **methods that learn from data (machine learning and AI) and methods based on models (optimization and simulations)**. My work cuts across disciplines, spanning aerospace engineering, data science and artificial intelligence, computer engineering, transportation engineering, industrial engineering and operations research, human factors, and geographic information systems.

<img src="/images/overview-web.webp" alt="Overview of my research expertise: air transportation, air traffic control, advanced air mobility, and advanced aerial operations, addressed with complementary data-driven and model-driven methods combined into hybrid methods, and a path from a NASA-sponsored Ph.D. at ASU through Thales and a UT Austin postdoc to startup products, delivering deployment-ready solutions." style="width: 100%; border-radius: 6px;" />

My path has crossed the spectrum from models to data in stages. My Ph.D. at Arizona State University, sponsored by a NASA aviation data science project that ran five years, was data-driven work: from probabilistic deep learning to graph models that predict air traffic behavior from operational data at massive scale. My postdoc at UT Austin has added the model-driven side, with flight simulation, trajectory optimization, and hybrid methods that couple the two traditions. Throughout, the solutions are built to be ready for deployment, rather than merely staying on paper.

Alongside academia, I have **industry experience**. I worked full-time at Thales Group as a machine learning engineer in San Jose, California, where I worked on machine learning for certified air traffic systems and built a background in security and privacy research for critical industries. A solution I developed there, an embedding protection tool, is now part of the Thales data security platform. Moreover, experience at **multiple startups** (across aerospace, autonomous driving, and healthcare) has demonstrated my capacity for **bold innovation and hands on execution**, delivering products across different industries. Currently, I serve as **co-founder and CTO of [Wyzzy](https://wyzzy.ai/)**, an agentic-AI healthcare startup whose product is deployed in dental offices in Dallas, Texas. In aviation, I am **technical advisor to [Marshall Labs](https://www.marshall-labs.co)**, a research lab building a virtual world of air traffic control in which AI controllers are pretrained and fine-tuned for safety, and I work closely with **[GeoSpatios](https://www.geospatios.com)** on information fusion and decision support for flight operations, field testing our systems on its infrastructure.

_I am always open to collaborations and am actively looking for research opportunities worldwide. Please reach me at **yutian DOT pang AT outlook DOT com**, or send me a direct message through the panel on the right edge of this page._

Research areas
======
My research is on **aerospace safety under uncertainty**. Accurate models of an aerospace operation are hard to build when weather changes, people respond differently, and equipment degrades. I describe the range of plausible outcomes with distributions and confidence intervals, and use them to choose actions and assess risk. Each source of uncertainty goes through the same four steps: **understand** what it does to the operation, **assess** the risk it creates, **decide** under it, and **certify** the result.

1. **Weather: changing conditions.** Convective weather and wind in civil aviation operations, from predicting trajectory changes to evaluating and designing airport approaches:
   * **Understand:** predict how flights deviate from the filed plan in convective weather, with the uncertainty of each prediction quantified.
   * **Assess:** estimate the probability of an unstabilized approach under uncertain winds for continuous descent and delayed deceleration procedures.
   * **Decide:** coordinate landing schedules and descent trajectories in the terminal area under stochastic wind.
   * **Certify:** verify that an optimized descent procedure meets a target probability of a stabilized approach.
2. **Human: variable behavior.** Pilot and controller behavior in terminal and airport operations, and the decisions and alerts that depend on it:
   * **Understand:** predict air traffic controller workload with conformal uncertainty bounds, from terminal simulations with retired controllers.
   * **Assess:** model how pilot response delays in straight-in and downwind merges limit runway throughput.
   * **Decide:** optimize the landing sequence under uncertain arrival times.
   * **Certify:** evaluate runway conflict alerts that combine controller voice communication with ADS-B surveillance, tested on replays of recorded events.
3. **Functional: communication link degradation.** The tradeoff between automation and the communication link, from flight performance to safety requirements:
   * **Understand:** measure how delay and loss on the command link change the flight of a remotely piloted aircraft.
   * **Assess:** estimate mission success across link availability and latency.
   * **Decide:** avoid collisions with a reactive heading law when aircraft cannot exchange coordination messages.
   * **Certify:** derive the onboard autonomy and link reliability that a system needs to meet a given level of safety.

Research agenda
======
Going forward, my agenda is **assured autonomy**: intelligent aerospace systems whose safety and performance are assured at every level of autonomy, from basic automation through partial automation and conditional autonomy to highly and fully autonomous operation.

* **Foundations:** simulation and learning, used together. Simulation guides learning, and learned models serve as surrogates for simulation.
* **Focuses:** safety, security, risk, robustness, and verification.

The agenda has three directions:

* **Communication and automation tradeoffs.** Quantify how onboard automation can maintain safety and performance as communication links degrade, in air, space, and ground systems and in remote surgery.
* **Fully autonomous agentic systems.** Design agents that perceive, predict, plan, and act in changing conditions, then verify that they meet safety constraints and test how they recover from failures.
* **Automated air and space traffic control.** Build a common traffic control platform for conventional air traffic control, urban air mobility, and space traffic, which predicts conflicts and coordinates routes and maneuvers.

Selected publications
======
{% include selected-publications.md %}

Visitors
======
{% include visitor-map.html %}
