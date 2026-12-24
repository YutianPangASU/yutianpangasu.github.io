---
title: "Optimizing Same-Day Delivery: A Framework Incorporating Vehicle Capacity and Time Guarantees"
collection: publications
category: underreview
area: aam
representative: true
permalink: /publication/2026-06-01-optimizing-same-day-delivery-a-framework-incorporating
excerpt: "Helps design a same-day delivery service by choosing how large a zone one vehicle serves and when it leaves the depot, under limited capacity and a time guarantee. In an Austin case study, measured road detours raise the two-hour fleet from 66 to 82 vehicles."
date: 2026-06-01
venue: "Under review at International Journal of Systems Science: Operations & Logistics"
authors: "Liang, J., <b>Pang, Y.</b>*, & Clarke, J."
author_rank: 1
citation: "Liang, J., <b>Pang, Y.</b>*, & Clarke, J. (2026). “Optimizing Same-Day Delivery: A Framework Incorporating Vehicle Capacity and Time Guarantees.” <i>International Journal of Systems Science: Operations & Logistics</i>."
bibtex: |
  @unpublished{liang2026optimizing,
    title = {Optimizing Same-Day Delivery: A Framework Incorporating Vehicle Capacity and Time Guarantees},
    author = {Liang, J. and Pang, Y. and Clarke, J.},
    note = {Under review at International Journal of Systems Science: Operations & Logistics},
    year = {2026}
  }
header:
  teaser: publications/2026-06-01-optimizing-same-day-delivery-a-framework-incorporating.png
figure_caption: "Area reachable within 30 minutes of driving from a depot in downtown Austin, the service region of the case study. The colors mark driving times of up to 7.5, 15.5, 21.9, and 30 minutes. Basemap from OpenStreetMap contributors and CARTO."
figure_alt: "Map of driving-time rings around a depot in Austin, Texas"
highlights:
  - value: "66 to 82"
    label: "vehicles for a two-hour guarantee across Austin, once measured road detours are included"
  - value: "30 minutes"
    label: "of driving from a downtown depot defines the service region, split into four quadrants"
---

## The problem

A same-day delivery service has to settle its design before the first order arrives. It needs to know how large a zone one vehicle can cover, how often the vehicle should leave the depot, and what delivery time it can promise. Most research addresses the daily dispatching problem. The few design studies usually rest on restrictive assumptions about vehicle capacity and depot location.

This is joint work led by Jianhua Liang. It asks which schedule and service zone let a single vehicle deliver the most orders when its capacity is limited and each order carries a time guarantee.

## How it works

Planning every tour exactly would be too slow for comparing many designs. We use a continuous approximation instead, which estimates the length of a delivery tour from the area of the zone and the number of stops.

The analysis narrows down which schedules need to be considered. For a given zone, an optimal schedule can be found in which the vehicle leaves again as soon as it returns and takes as many waiting orders as it can carry. The time guarantee then becomes a restriction on the zone area. What remains is a search over two quantities, the number of trips per day and the size of the zone.

{% include pubfig.html src="/images/publications/2026-06-01-same-day-delivery-schedule.webp" alt="Timeline of a delivery schedule with three trips" caption="A schedule with the optimal structure and three trips. Each colored segment on the time axis is a period in which orders are collected, and the arc of the same color is the trip that delivers them. New orders are accepted until T_cut, and the vehicle is back at the depot by T_e." %}

The same framework has a version that maximizes profit. It illustrates how a designer can meet a short time guarantee and still remain profitable.

## Case study in Austin

The case study covers the area within a 30-minute drive of a downtown depot, divided into four quadrants. Routes on real streets are longer than straight lines, so we recalibrated the tour-length estimate with detours measured on the Austin road network. The correction is largest in the west, where the Hill Country and Lake Austin leave few direct roads.

{% include pubfig.html src="/images/publications/2026-06-01-same-day-delivery-quadrants.webp" alt="Map of the four Austin service quadrants around the depot" caption="The four service quadrants and their areas. The western quadrant is the smallest because the terrain and the lake restrict driving in that direction. Basemap from OpenStreetMap contributors and CARTO." narrow=true %}

A single vehicle cannot cover any of the quadrants within a two-hour guarantee, so each one has to be divided into smaller zones. With the idealized tour-length estimate, the four quadrants together need 66 vehicles. With the recalibrated estimate they need 82, an increase of about 24 percent.

## Limits

The model designs one vehicle and one zone at a time, and the best way to partition a city remains an open question. Vehicle speed is constant, so congestion is not represented. The tour-length estimate does not correct for strongly elongated zones. The planned schedule also treats orders as a continuous quantity, and a dispatcher needs an additional rule to follow it with real orders.

*This work was supported by the NASA University Leadership Initiative project "Autonomous Aerial Cargo Operations at Scale" (80NSSC21M071).*
