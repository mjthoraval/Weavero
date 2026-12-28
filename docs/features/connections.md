---
layout: default
title: "The Connections window"
description: "A map of the papers around a paper: what it cites, what cites it, and what lies between, from your own libraries."
---

# The Connections window

A paper in the center, and around it the papers that citations link to it: what it cites, what cites it, and those linked through others. Weavero reads the citations from the PDFs of your libraries; what it asks online, and when, is in [What goes online](references.md#online).

The Connections window is still on trial: it is on in the beta versions of Weavero and off in the others. To switch it on or off: *Settings → Weavero → Literature → [Connections and Suggested](references.md#settings-connections)*, *Connections window*.

**To open it**: right-click a paper, several papers or a collection, and choose *Show Connections*; or use the window button in the header of the [Connections section](extras.md#item-pane) of the item pane. There is one Connections window: opening another paper shows it there, and *Back* and *Forward* (<kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>→</kbd>) go through the papers you had in the center.

## Read the map {#map}

- **Color**: a green dot is a paper of your libraries with a PDF or EPUB, a blue dot one without, a ring a work you do not have.
- **Size, distance and position** depend on the view (below). The legend under the map says what they mean now.
- **Edge**: papers of your libraries whose references are not known stand apart, at the border of the map, beside the papers that cite them.
- **Point at a paper** for its lines and a box with the main facts: how many papers link it to the center, how close it is, how many of your papers cite it.
- **Click a paper** for its card, in place of the list: its details, what can be done with it (open its PDF, show it in the library, put it in the center), and why it is on the map. When it is not linked to the center directly, the papers between the two come onto the map: you can point at them and click them too.

<kbd>Esc</kbd>, or a click on the empty map, closes the card and goes back to the list.

## Choose a view {#views}

- **What Matters Most Here**: which papers belong most to this one, and to which subject. Near the center means strongly linked; large means cited by many of your papers. A new paper stands far out, as few papers cite it yet.
- **Through Time**: what came first, and what came of it. The years go from left to right.
- **What I Am Missing**: the works your papers cite and you do not have. A work that fewer than 3 of your papers cite is left out, unless it is linked to the paper in the center.
- **What I Have Worked On**: large dots have many of your notes and annotations, faint ones have none.

*Display* changes the size, the distance and the position one by one; the view is then your *Own Choice*.

## How many papers {#cursor}

The slider over the map shows more or fewer papers: *Show 300 of 1,240 papers*. The papers linked directly to the center come first, then the most strongly connected; the others are in the list. The map draws 600 papers at most. When some papers linked directly are not drawn, because their links are weak, the line says how many.

With the keyboard, the arrow keys change the number by 10 and <kbd>Page Up</kbd> / <kbd>Page Down</kbd> by 50; <kbd>Home</kbd> and <kbd>End</kbd> go to the fewest and the most.

**Zooming is separate**: the wheel zooms around the pointer, and the further in, the more papers show their names. A drag moves the map, also when all of it is in sight; in *Through Time*, once you have zoomed in. <kbd>Ctrl</kbd> (<kbd>⌘</kbd> on macOS) with <kbd>+</kbd>, <kbd>-</kbd> and <kbd>0</kbd> zooms in, zooms out and shows the whole map, as the three buttons do.

## Look at one topic {#topics}

Papers that cite each other stand together, and each group carries the words its titles share, or *Around* and the paper they cite most when they share none. Point at a name to see why its papers stand together.

Click a name to look at that topic alone: the list shows only its papers, and only its papers have lines and can be clicked; the rest of the map stays behind, pale. <kbd>Esc</kbd> closes an open card first, then lets go of the topic; a click on the empty map does the same.

## Filter {#filters}

The search field and the funnel over the map filter the map and the list together: by words, years, journal, author, collection, tag, by how many of your papers cite a paper, and by your notes and annotations. The tiles beside them keep the papers with a PDF, those without, or the works you do not have, and so do the three colors of the legend: a click shows only these, <kbd>Alt</kbd>+click hides them. What you chose is written after the funnel, each choice with its own **×**, and **Clear** takes everything off.

## Several papers in the center {#seeds}

*Add to Seeds*, on a paper's card, keeps the papers in the center and adds this one beside them, up to 20; the map then shows what is linked to any of them. *Remove from Seeds* takes one out. *Show Connections* on several papers, or on a collection, opens the map with all of them in the center; with more than 20, those added last.

## References that are not known {#unknown}

Click *References not known* in the legend: the list shows these papers, with the reason for each. What *Get Their References* and *Look for Their DOIs* send, and when, is in [What goes online](references.md#online).
