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
My research is on **aerospace safety under uncertainty**. Accurate models of an aerospace operation are hard to build when weather changes, people respond differently, and equipment degrades. I describe the range of plausible outcomes with distributions and confidence intervals, and use them to choose actions and assess risk.

<div class="research-loop">
<div class="research-loop__text" markdown="1">
For each source of uncertainty, I work through the same loop:

* **Understand** what the uncertainty does to the operation.
* **Assess** the risk it creates.
* **Decide** what to do under it.
* **Certify** that the result meets the safety target.
</div>
<div class="research-loop__figure"><img src="/images/research-loop.webp" alt="The research loop drawn as a flight path that climbs from an airport, labeled air traffic today, through four waypoints, understand, assess, decide, and certify, toward satellites in orbit, labeled space traffic next." /></div>
</div>

I apply the loop to three sources of uncertainty:

* **Weather: changing conditions.** To **understand** it, I predict how flights deviate from the filed route in convective weather and quantify the uncertainty of each prediction. To **assess** the risk, I estimate the probability of an unstabilized approach under uncertain winds. I then **decide** how to coordinate landing schedules and descent trajectories in the terminal area under stochastic wind, and **certify** that the optimized descent meets a target probability of a stabilized approach.

* **Human: variable behavior.** To **understand** it, I predict air traffic controller workload with conformal uncertainty bounds, using terminal simulations run with retired controllers. To **assess** its effect, I model how pilot response delays in straight-in and downwind merges limit runway throughput. I then **decide** the landing sequence under uncertain arrival times, and **certify** by evaluating runway conflict alerts that combine controller voice communication with ADS-B surveillance on replays of recorded events.

* **Functional: communication link degradation.** To **understand** it, I measure how delay and loss on the command link change the flight of a remotely piloted aircraft. To **assess** the risk, I estimate mission success across link availability and latency. I then **decide** how aircraft avoid collisions when they cannot exchange coordination messages, using a reactive heading law, and **certify** by deriving the onboard autonomy and link reliability that a system needs to meet a given level of safety.

Selected publications
======
{% include selected-publications.md %}

Visitors
======
{% include visitor-map.html %}
