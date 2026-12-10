---
layout: default
title: "Feeds — Weavero"
description: "Relevance in Zotero's feeds, alerts lists, the Feeds tab."
---

{% include features-nav.html %}

# Feeds

Weavero's feed features are described in the 1.3.0 release notes for now.

## From the 1.3.0 release notes

What [Weavero 1.3.0](https://github.com/mjthoraval/Weavero/releases/tag/v1.3.0) added here, as its release notes say it:

**Feeds**

- A Relevance column and sort in feed views, with "Why relevant" for each item, an In Library column, and a Graphical Abstract section. Relevance reads titles, keywords and author names written in any script (Chinese, Japanese, Korean, Cyrillic, Greek…).
- Settings → Weavero → Feeds keeps the lists the ranking uses (followed authors, watched papers, citation alerts, keyword alerts). Import… reads a list of Google Scholar alerts or an alerts file; Export Alerts File writes them as a JSON file a recommendation tool can read.
- In a feed view, the filter and the Advanced Search offer only what a feed item can match.
- A **Feeds** tab in the collections pane shows your feeds on their own, with the unread count and the failing feeds in its tooltip. It is off by default in the default layout and in "As in v1.2.5", and on by default in "In the Collection Tree": Settings → Weavero → Extras, "Feeds tab in the collections pane". A save from the browser connector while a view shows its Feeds tab switches that view back to Collections and selects where the item went.
