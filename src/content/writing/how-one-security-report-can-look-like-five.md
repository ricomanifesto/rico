---
title: How One Security Report Can Look Like Five
description: I can read five different articles about a vulnerability and still have to go back to the original report to figure out what’s actually been confirmed. That’s one of the reasons I built Security & GRC Notes.
publishedAt: 2026-11-23
updatedAt: 2026-12-14
topics:
  - Cybersecurity
  - Threat intelligence
  - Newsletter
image:
  path: /images/writing/how-one-security-report-can-look-like-five.png
  alt: Calm editorial header card for How One Security Report Can Look Like Five on Rico Manifesto.
heroImage:
  src: /images/writing/evening-notes.jpg
  webpSrcSet: /images/writing/evening-notes-640.webp 640w, /images/writing/evening-notes-1280.webp 1280w
  darkSrc: /images/writing/evening-notes-dark.jpg
  darkWebpSrcSet: /images/writing/evening-notes-dark-640.webp 640w, /images/writing/evening-notes-dark-1280.webp 1280w
  width: 2048
  height: 1280
  alt: Isometric stone model where one origin block splits into five echoed channels that reconverge through a sluice gate into a stone envelope holding jade, terracotta, ochre, and slate-cobalt notes.
draft: false
---

Say a security researcher posts that they’re investigating possible exploitation of a vulnerability. A couple of security publications pick it up, someone shares one of the articles on X, and the other makes its way to Hacker News.

By the time I come across a summary of the discussion, multiple sources are reporting active exploitation.

If I follow all five links back to the original researcher, I still have one person investigating *possible* exploitation.

Before I move a patch up the queue, I’d like to know what happened to the word *possible*.

What’s interesting is that one of the most useful things I might find in all of that coverage is a reply halfway down a thread from someone who had to roll back the patch. I’d want to know which version they were running and what broke, especially if I’m running the same version.

That reply doesn’t confirm exploitation, but it could change how I approach deploying the patch.

I have a similar problem with regulatory changes. I’ll read someone’s interpretation of a new requirement, but before I make a change to a control, I want to see the actual language and understand who it applies to.

## I’d given myself three more websites to check

I built [SentryDigest](https://sentrydigest.ricomanifesto.com/), [SentryInsight](https://sentryinsight.ricomanifesto.com/), and [GRCInsight](https://grcinsight.ricomanifesto.com/) so I could follow these stories back to their original sources and see where the information was incomplete.

All three are open source, and they made that part of my research considerably easier.

The thing I hadn’t accounted for was how often I’d remember to visit all three sites on a busy day.

So I started bringing the findings together into a single email and made it available to anyone who might find it useful.

[Security & GRC Notes](https://newsletter.ricomanifesto.com/) goes out in the evening and covers actively exploited vulnerabilities, governance and control assurance, practitioner discussions, and other security developments worth following.

If nothing new passes validation that day, there’s no email.

## What I wanted to keep from the discussions

One of the things I wanted to be careful about when putting the newsletter together was losing the context people add to a story after it’s published.

Someone may have already written a detection rule, identified a limitation in a proposed mitigation, or raised a question the original advisory didn’t address.

That’s where Practitioner Pulse comes in. It follows discussions and disclosures across X, infosec.exchange, Bluesky, Hacker News, oss-security, and the public Nuclei and Sigma repositories.

Related discussions are grouped together, including shorter threads that might otherwise get overlooked. The caveats people raise stay with the story, and community reporting is still identified as such regardless of how many people are discussing it. Unvetted proof-of-concept repositories also carry a sandbox warning.

If the same story comes through several feeds, it appears once. You can follow individual claims back to their primary sources and see when a question is still open or when a feed only provided a headline.

For tracked CVEs, I’ve also included current information from CISA’s Known Exploited Vulnerabilities catalog, ENISA’s European Vulnerability Database, and FIRST’s Exploit Prediction Scoring System.

You can look back through the previous 30 days of coverage to see how a story developed without those earlier issues being counted as additional sources.

![Five echoed links collapsing to one primary source with possible exploitation intact while preserving a buried patch rollback reply](../../../public/images/writing/source-echo-collapse.svg)

## What I’d like to see in tomorrow’s email

Going back to the researcher investigating possible exploitation, I’d be interested in knowing what they eventually found, even if it turns out their initial suspicion was wrong.

That would be a much more useful update to me than another ten articles covering their original post.

The newsletter is assembled automatically, and I don’t review each issue by hand before it goes out. Please read the linked sources before acting on anything in it.

And if you come across something that doesn’t look right, just hit reply. It comes straight to me.

**[Subscribe to Security & GRC Notes](https://newsletter.ricomanifesto.com/)**

It’s free. No tracking pixels, no click tracking, and you can unsubscribe at any time.
