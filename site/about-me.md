---
layout: base.njk
templateEngineOverride: njk,md
title: Pavan K. Yeddanapudi
note: Cambridge, Massachusetts
permalink: /about-me/
---
<img class="profile-photo" src="/media/pavan.webp" width="722" height="800" alt="{{ site.title }}">
<header class="page-head profile-head">
  <h1>{{ title }}</h1>
  <small>{{ note }}</small>
</header>

I’m an undergraduate at MIT studying artificial intelligence and mathematics. I’m interested in what we can predict about how models learn.

I like studying scaling laws because they connect model performance to quantities we can vary, like model size, training data, and compute.

On the optimization side, I’m interested in how the choice of optimizer changes training. Central flows are one way I’d like to study those dynamics over many updates.

I’m also curious about the connection to Kolmogorov complexity. If a pattern has a short description, does that help explain when a model will learn it or how well it will generalize?

You can reach me at [{{ site.email }}](mailto:{{ site.email }}) or find me on [GitHub]({{ site.github }}).
