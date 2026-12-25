---
layout: default
title: "Feeds"
description: "Relevance in Zotero's feeds, alerts lists, the Feeds tab."
---

# Feeds

Weavero ranks what arrives in Zotero's feeds by what matters to you, and gives the feeds a tab of their own in the collections pane.

## Relevance in feed views

- A **Relevance** column and sort in feed views, with [Why relevant](#why-relevant) for each item.
- An **In Your Libraries** column, headed by a library icon: the same icon marks each paper you already have, blue when it is in My Library, teal when it is only in a group. Point at it to read which library. Click it for the paper's card, with buttons to open its PDF or to show it in your library. A paper is recognized by its DOI, or by its title. The list can be sorted by this column.
- A **Graphical Abstract** section: as you go down the list, the pictures of the next three items and of the one before are fetched ahead, each from its own publisher.
- Relevance reads titles, keywords and author names written in any script (Chinese, Japanese, Korean, Cyrillic, Greek…).
- In a feed view, the filter and the Advanced Search offer only what a feed item can match.

## Why relevant {#why-relevant}

The **Why relevant** section of a feed item starts with one line: its relevance from 0 to 99, an icon for each reason, and whether the paper is already in your library. Below it, each reason has a line, the one that counts most first. A click on the header folds these lines.

Each reason gives points:

| Reason | Points |
| --- | --- |
| An author you follow, or whose citations you watch | 40, and 10 for each other one |
| A paper you watch | 40 |
| One of your keyword alerts | 25, and 5 for each other one |
| Close to papers in your library | up to 80, from the 5 closest |
| Close to one of your own papers | up to 60 |
| Close to a paper you watch | up to 60 |
| Authors who have papers in your library | up to 10 each, for 3 authors at most |
| A journal you have at least 2 papers from | up to 12, for the one you have most papers from |

The relevance is 100 × points ÷ (points + 40): 40 points give 50, 120 points give 75. It never reaches 100. "Close" compares the words of the titles and abstracts.

- It does not read the full text, and it does not know how often a paper is cited or how well known its journal is.
- It is computed on your computer, from your libraries and your lists.
- The same relevance can sort the [References and Citing Papers](references.md) of a paper.
- A feed that comes with its own scores keeps them: its reasons are shown in its own words, and Weavero's reasons below them do not change its score.

To change it, change the lists below, or turn a kind of reason off: *Relevance Features* in the right-click menu of the Feeds row or of the Feeds tab, or *Settings → Weavero → Literature → Feeds*.

## The lists the ranking uses

- **Followed researchers** are the ones you follow in [Researchers](researchers.md), and **your own papers** those of the record you marked *This Is Me* there. Names you typed in Settings in an earlier version keep counting; *Move to Researchers*, in *Settings → Weavero → Literature → Feeds*, moves them, with *Undo*.
- **Keyword alerts** and **watched papers** are in a window of their own: *Keyword Alerts and Watched Papers…*, in the right-click menu of the Feeds row or of the Feeds tab, or in Settings. As you type an alert, it says how many feed items of the last 30 days it matches.
- **Citation Alerts for a Person**, the third list of that window: type the name of a person whose new citations you want to know about. A feed item they wrote then counts as one by an author you follow. Weavero does not look for the citations itself: the names go into the file that *Export As…* writes (below), for a tool that does.
- **Watch for Citations**, in an item's right-click menu, adds the item to your watched papers, or takes it out.
- **Alerts File**, in the same Feeds menu: *Import…* reads a list of Google Scholar alerts or an alerts file; *Export As…* writes your lists as a JSON file a recommendation tool can read.
- *Rank by Relevance*, in the same menu, turns the ranking on or off.

## The Feeds tab

A **Feeds** tab in the collections pane shows your feeds on their own, with the unread count and the failing feeds in its tooltip. It is off by default in the default layout and in "As in v1.2.5", and on by default in "In the Collection Tree": *Settings → Weavero → Library → Bookmarks Layouts → Feeds tab in the collections pane*.

A save from the browser connector while a view shows its Feeds tab switches that view back to Collections and selects where the item went.

## In Settings {#settings}

In Weavero's Settings each option has one line; this section holds the rest, band by band. The **Learn more** link beside a band opens it here.

### Feeds {#settings-feeds}

- **Feeds**: Weavero ranks the items of your Zotero feeds by how close they are to your libraries: your own papers, the authors and papers you follow, your keyword alerts, the journals you have most papers from. It runs on your computer and changes nothing in your libraries. Only the pictures of the Graphical Abstract section are downloaded, from their publishers.
