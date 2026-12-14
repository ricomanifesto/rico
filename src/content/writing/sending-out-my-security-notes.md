---
title: Sending Out My Security Notes
description: Fluent security summaries often hide what is still unconfirmed, and standalone dashboards are easy to forget. Security & GRC Notes sends short evening briefings across active exploitation, governance shifts, practitioner discussions, and primary sources, and stays quiet when nothing new clears validation.
publishedAt: 2026-11-23
updatedAt: 2026-12-14
topics:
  - Cybersecurity
  - Threat intelligence
  - Newsletter
image:
  path: /images/writing/sending-out-my-security-notes.png
  alt: Calm editorial header card for Sending Out My Security Notes on Rico Manifesto.
heroImage:
  src: /images/writing/evening-notes.jpg
  webpSrcSet: /images/writing/evening-notes-640.webp 640w, /images/writing/evening-notes-1280.webp 1280w
  darkSrc: /images/writing/evening-notes-dark.jpg
  darkWebpSrcSet: /images/writing/evening-notes-dark-640.webp 640w, /images/writing/evening-notes-dark-1280.webp 1280w
  width: 2048
  height: 1280
  alt: Three notes in green, terracotta, and gold tucked into one stone envelope.
draft: false
---

Before I move a patch up the queue, I want to know who’s actually seen the vulnerability exploited. I’ll read the advisory, then check whether anyone’s had trouble with the patch or already shipped a detection rule. Same goes for a regulatory change. I want to read the original text before I change a control.

I built three open-source pipelines so I could follow a report back to its source and see where the coverage was thin. That helped, but on a busy day I still had to remember to check three sites: [SentryDigest](https://sentrydigest.ricomanifesto.com/), [SentryInsight](https://sentryinsight.ricomanifesto.com/), and [GRCInsight](https://grcinsight.ricomanifesto.com/).

[Security & GRC Notes](https://newsletter.ricomanifesto.com/) brings those runs into one email around 8 p.m. Central. It covers active exploitation, governance and control assurance, Practitioner Pulse, and a curated security radar. If nothing new passes validation that day, there’s no email.

Practitioner Pulse is where you’ll find the researcher discussions and disclosures. It checks X, infosec.exchange, Bluesky, Hacker News, oss-security, and the public Nuclei and Sigma detection repositories. It groups related posts across platforms, includes shorter threads, and keeps the caveats people raised in the discussion. Even when several people are talking about the same report, it stays labeled as community reporting. Unvetted proof-of-concept repos carry a sandbox warning.

If a story shows up across multiple inputs, it runs once. Each claim links back to its primary source, and you can see when a question is still open or a feed only provided a headline. Items with tracked CVEs include current signals from CISA KEV, ENISA EUVD, and FIRST EPSS. You can also follow a story back through the last 30 days of coverage without those archive links counting as additional sources.

I don’t edit each issue by hand before it goes out, so please read the linked source before you act on an item. If something looks off, just hit reply. It comes straight to me.

[Subscribe to Security & GRC Notes by email](https://newsletter.ricomanifesto.com/)
