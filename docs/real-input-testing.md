# Real-input testing — the pre-release hand pass

Weavero's automated specs drive the UI with synthetic events
(`dispatchEvent`, `element.click()`, the dev bridge's click and key tools).
Those events are **untrusted** (`isTrusted: false`), and Zotero, Firefox and
the operating system treat a real mouse or keyboard differently in ways a
spec cannot see. Each case below is one where a green spec has, or could
have, hidden a dead real click. This page is the short pass to run by hand
before a release (about 15–20 minutes); the exhaustive matrix is
[gesture-testing](gesture-testing.md), and the other hand-only protocols are
[restart-testing](restart-testing.md), [disable-testing](disable-testing.md),
[resilience-testing](resilience-testing.md) and
[taskbar-overlay-testing](taskbar-overlay-testing.md).

**The item pane's sections.** *References*, *Citing Papers*, *Item Links* and
*Backlinks* are by default lines of one *Connections* section. Where a check
names one of these sections, click *Show All* on its line first, then do the
check there; do it again after *Show as Four Sections*, in the right-click
menu of the section's header.

## Why a synthetic event proves nothing here

1. **The reader cancels presses in `reader.html`.** Its FocusManager calls
   `preventDefault()` on every `pointerdown` outside a short exemption list
   (inputs, `[contenteditable="true"]`, `.annotation`, `.thumbnails-view`,
   `.outline-view`, … — zotero/reader `src/common/focus-manager.js`). A
   cancelled pointerdown sends no `mousedown`, no `mouseup` and no
   `contextmenu` to the page, and no native drag can start from it. A spec
   that dispatches `mousedown` directly drives a handler that a real press
   never reaches (issue #68).
2. **Chrome listeners drop untrusted events.** A synthetic `command` is not
   delivered to a chrome `addEventListener` listener at all; menus need a
   real click.
3. **Window drag areas eat real presses.** The tab bar, the title bar and the
   reader toolbar's empty space carry `-moz-window-dragging: drag`: the OS
   takes a real press there and no DOM event fires, while a dispatched event
   works.
4. **Popups die on real input.** The mouseup that ends a real right-click
   closes a popup not opened as a context menu, and opening a panel over
   another panel rolls the first one up. Neither happens to dispatched
   events.
5. **Drags are native sessions.** A dispatched `dragstart` starts no OS drag:
   no drag image, no drop feedback, no drop into another window.
6. **Scrollbars are native-anonymous content.** A real press on a scrollbar
   targets its thumb or slider, which `contains()` and `composedPath()` miss;
   a dispatched one is retargeted and hides the bug (issue #55).
7. **Keys and pointers carry more than their name.** A real Alt goes through
   Firefox's menubar machinery; a synthetic MouseEvent has `detail: 0` and an
   unknown input source (which Zotero's code reads as "keyboard"); a real
   wheel's step size depends on the device; a tooltip needs a pointer held
   still; a real press moves focus.

## Before you start

- A **development profile with a test library** — never a real or shared
  library. In it: a PDF with a few highlights whose comments hold an
  `https://` link and a `zotero://open-pdf` link, a document with an
  outline (Weavero's Outline tab on), two position bookmarks, a note holding
  a link, a tab group of two tabs, an item with children.
- Run on the Zotero version the release targets first; Windows 11 adds the
  overlay-scrollbar case. ⌘ for Ctrl on macOS.
- Tick what passed; for a failure write what you did and what happened.
  **Always** cases run before every release; the others when the release
  touched that area (each case names its code).

## Reader: comments and links

- [ ] **Always.** Close the reader sidebar, click a highlight, then click
      the comment's text in the pop-down under it → the field opens for
      editing; click its link → the link opens.
      *Code:* `src/modules/reader.ts` (the popup press handler).
      *Why by hand:* FocusManager cancels the press there; only a real press
      shows whether the handler is on `pointerdown` (issue #68).
- [ ] In the sidebar, click a comment's link → it opens; click the plain
      text → the editor opens, the caret where you clicked.
      *Code:* `src/modules/reader.ts`. *Why:* the sidebar card is exempt
      (`.annotation`), the pop-down is not — the two must both work.
- [ ] Middle-click the same link → a tab opens in the background; no
      autoscroll cursor, and nothing is pasted on Linux.
      *Code:* `src/modules/open-where.ts`, `src/modules/reader.ts`.
      *Why:* autoscroll and middle-click paste are native defaults that only
      a real middle button triggers.

## Reader sidebar: Outline, Bookmarks, Annotations

- [ ] **Always.** Drag an Outline entry onto another place → a drag image
      follows, the drop line shows, the entry lands where the line was.
      Same for a row of the reader's Bookmarks tab.
      *Code:* `src/modules/reader-panels.ts` (row `pointerdown` +
      `dragstart`). *Why:* a cancelled pointerdown blocks the native drag;
      the row stops the event before FocusManager sees it, and only a real
      drag shows that this still holds.
- [ ] **Always.** Right-click the Annotations tab button (the sort menu) and
      the Outline tab button (the display options) → each menu opens and
      **stays open** after you release the button.
      *Code:* `src/modules/reader-panels.ts` (`auxclick` button 2).
      *Why:* FocusManager suppresses `contextmenu` there; the real press
      also sends the mouseup that closes a wrongly opened popup.
- [ ] The Outline tab's figures as pictures, a figure the text names: at its
      right *Mentions · N* and one line per place (*p. 8*, *p. 8 (2)*). Rest on
      a line → the picture of that part of the page beside the panel, the words
      that name the figure tinted; a click → the PDF there. Again with Ctrl
      (Cmd), with Shift, with the middle button → beside, a new window, a tab
      behind, once each. M on the row goes to its mentions, ↓ along them, Enter
      chooses. Ctrl+wheel over a figure → larger or smaller, the figure stays
      under the pointer; two fingers spread on a touchpad do the same.
      *Code:* `src/modules/outline-rows.ts` (`_wvOlvColumn`),
      `src/modules/outline-pictures.ts` (`_wvOlvResize`). *Why:* only a real
      middle button and a real touchpad show what they send.
- [ ] A PDF whose text names its figures: *Fig. 2* in the text is printed in
      the figures' colour; click it → the page goes to the figure, and the mark
      before its caption is ringed. Click the mark → *Mentions · N*, the place
      you came from marked ↩; rest on a line → its picture; click it → back
      there. Select text starting on the mark's line → the text is selected.
      Rest on a bare *(2.3)* that names an equation → that equation, larger;
      click it → the page goes there.
      *Code:* `src/modules/outline-marks.ts`. *Why:* the reader takes real
      presses on its pages itself.
- [ ] The outline with its figures as lines (text mode): drag a section slowly
      over a figure's line and drop it there → the blue line stands under the
      lines of the section above, and the section lands there, not at the end.
      Select a section, click a figure's line, press Delete → nothing is
      deleted. Rest on a line → its picture beside the panel; ↓ and ↑ go
      through sections and lines, one blue ring at a time.
      *Code:* `src/modules/outline-lines.ts`, `src/lib/olv-lines.ts`. *Why:* a
      spec's drag has no pointer, and the reader's focus manager moves the
      focus only for a real arrow key.
- [ ] The switch at the right end of the Outline panel's header: click its
      second button → the figures with their pictures, its first → the outline
      again, scrolled as it was. Scroll to a figure or click a section, switch
      → that figure, or the section's own, is in sight. Tab into the switch, →,
      Space → switched, the focus still there; Tab → the tiles.
      *Code:* `src/modules/outline-modes.ts`. *Why:* the reader's focus manager
      takes Tab and the arrows first, for real keys only.
- [ ] Click an empty part of the Outline panel, press `+` then `-` → all
      entries expand, then collapse.
      *Code:* `src/modules/reader-panels.ts` (the main-window press
      handler that focuses the panel). *Why:* the panel's own `mousedown`
      handler never runs for a real press there; the main-window one does the
      work, and a spec reaches the wrong one.
- [ ] Click an empty part of the sidebar, press Ctrl+F → the panel's search
      box takes focus; click the page, press Ctrl+F → the reader's find bar.
      *Code:* `src/modules/reader-panels.ts` (the Ctrl+F router and its
      last-press tracker). *Why:* the tracker reads real presses, which only
      the main window's document sees.
- [ ] Middle-click a bookmark row → it opens in a background tab, no
      autoscroll. *Code:* `src/modules/reader-panels.ts` (row `mousedown`
      button 1 + `auxclick`). *Why:* autoscroll starts only from a real
      middle press, and in `reader.html` FocusManager may cancel the
      `mousedown` that stops it; a dispatched `auxclick` shows neither.
- [ ] Drag an annotation card from the sidebar, then a text selection from
      the page, onto the Bookmarks tab button → the button highlights while
      over it; drop → the Bookmarks tab opens with a new bookmark. With the
      Bookmarks tab open, drag an annotation over a closed folder → it
      springs open; end the drag → it closes again.
      *Code:* `src/modules/reader-panels.ts` (the tab's `dragover`/`drop`,
      the `reader.html` `dragstart`/`dragend` trackers, the spring folders).
      *Why:* the drag starts inside `reader.html` as a native session
      (cause 5): a dispatched `dragstart` carries no data the drop can read
      and opens no folder on hover.
- [ ] **Always** (Windows 11). With a long annotation list, press its thin
      scrollbar and drag → the bar stays wide for the whole drag. Open a
      Weavero popup that scrolls (a long comment, the relations popup) and
      drag its scrollbar → the popup stays open.
      *Code:* `src/modules/reader.ts` (`_wvReaderScrollbarPressFix`),
      `src/lib/dismiss.ts` (its `wvWithin` test, from `src/lib/dom.ts`).
      *Why:* real scrollbar presses
      target native-anonymous parts that a dispatched event never hits.

## Reader page and toolbar

- [ ] **Always.** Open a position bookmark so its pin shows. Click the pin
      without moving → nothing moves; drag it by the head → it follows from
      the grab point, and the page text is not selected on the way; drop on
      the page → the bookmark re-anchors there.
      *Code:* `src/modules/reader-panels.ts` (pin `pointerdown`, the
      document-level move and up handlers). *Why:* the drag threshold, the
      pdf.js text selection and pointer capture only behave as in use with a
      real pointer. Full set:
      [gesture-testing](gesture-testing.md#reader-pin-bookmarks-after-touching-pin-drag--_wvreadershowpin).
- [ ] Right-click Weavero's undo or redo arrow in the reader toolbar → the
      history menu opens; click the toolbar's empty space → it closes.
      *Code:* `src/modules/reader-panels.ts` (`_wvTabShowHistoryMenu`).
      *Why:* the empty toolbar is a window drag area: a real press there
      fires no event unless the menu set it to `no-drag`.

## Menus and popups

- [ ] **Always.** Right-click an `https://` link in a comment in the items
      list or the item pane → the menu with Copy Link opens and stays after
      the release; Copy Link → the clipboard has the URL; a click elsewhere,
      including inside a reader tab, closes it.
      *Code:* `src/modules/pane.ts` (the URL menu). *Why:* the release of a
      real right-click and presses in other documents are what close it.
- [ ] In the items list, click a comment's popup icon → the comment popup
      opens and stays, the row selection follows Zotero's rules; click the
      icon again → it closes. *Code:* `src/modules/pane.ts`,
      `src/modules/annotation.ts`. *Why:* Zotero selects rows on the real
      mousedown and moves focus; the popup must survive both.
- [ ] Right-click a link in a note → Open Link in Split View, Copy Link,
      Edit Link…, Unlink; the menu stays after the release.
      *Code:* `src/modules/note-editor.ts`. *Why:* Firefox sends no
      `contextmenu` when the right button's `mousedown` was cancelled, so the
      note frame's left-press swallowing must leave the right button alone;
      only a real right-click sends that chain, and its release closes a
      popup not opened as a context menu (cause 4).
- [ ] **Open state** (light and dark; the item pane at its normal width and
      at its narrowest). Open a cited paper in a tab, go back to the citing
      paper, open a citation's reference menu → New Tab has the grey
      "selected" background, its tooltip names the tab, the PDF row's New Tab
      button shows without the pointer on the row; one click goes to the tab
      and the tab count does not change.
      *Code:* `src/modules/open-state.ts`, `src/modules/refs.ts`
      (`_wvRefsMenu`, `_wvRefsChildRow`, `wvRefsBtnCSS`). *Why:* the tooltip
      and the look under a real pointer, and the window really coming forward,
      are what a spec cannot see.
- [ ] Open state, beside: put the cited paper beside the citing one (Split
      View), open the menu again → Split View is marked; a click leaves the
      split as it is.
- [ ] Open state, another window: move the cited paper's tab to a second main
      window, open the menu from the first → New Window is marked, its tooltip
      names the other window; a click brings that window to the front on its
      tab. Then restart Zotero (the tab comes back unloaded) and click New
      Window → it reaches the tab, no new window.
- [ ] Open state, the popup and the section: hover a citation in the text →
      the same marks on the citation popup's row (its buttons stay shown).
      Close the cited tab while the item pane's References section is visible
      → the row's mark goes within a moment.
- [ ] Open state, Split's words and click: open the cited paper in two tabs
      of the window, put the second one beside the citing paper, open the
      menu → Split View's tooltip names the tab beside; a click keeps that one
      (not the first tab). Take the split apart, open the menu → the tooltip
      says which tab moves, and that tab is the one that moves.
- [ ] Open state, a Zotero 10 reader window: open the citing paper in a
      reader window, the cited one in a tab of the main window; hover a
      citation → the popup row's New Tab is marked and names the tab, and a
      click goes to that tab in the main window (no new tab).
      *Code:* `src/modules/open-where.ts` `_wvOpenActWin`, one host for the
      mark and the click.
- [ ] Open state, keys: in the menu, move the highlight onto a marked button
      with the arrow keys → the highlight is still visible over the mark.
      *Why:* the menu's real keyboard highlight (`_moz-menuactive`) against
      `--fill-quarternary`.
- [ ] The card's two drop-down menus. Open the card of a reference held by
      several libraries, click **+1 ▾** → its menu drops; click the abstract →
      the menu closes, the card stays; the same on the title, and on the
      abstract's scrollbar once **More** has opened it. Click **+1 ▾** again,
      then **Copy As ▾** → the first menu closes, the second opens; Escape →
      only the menu closes. A click outside the card closes both.
      *Code:* `src/modules/refs.ts` `refsCopyAsMenuButton`. *Why:* Gecko
      itself rolls up menus on a real press, by rules a dispatched one skips.
- [ ] **macOS** (issue #88). In a reader tab, click a row's ⋯ in the item
      pane's References section → the card; click Copy As → its menu drops;
      move over Citation, Bibliography... → each entry highlights, nothing
      under the card highlights; click Citation → the clipboard has it. Open
      it again, click the card's abstract "More" → the card and Copy As still
      take the pointer. Open Copy As once more and switch to another
      application (⌘-Tab) → the card and its menu both close.
      *Code:* `src/modules/refs.ts` `refsMenuMacFadeWire`. *Why:* Zotero's
      macOS menu fade makes a clicked menupopup mouse-transparent and holds
      the close of a submenu in a menugroup; a spec emulates Zotero's
      listeners, only a real pointer and a real deactivation show the window
      behaviour.
- [ ] Reference menu and the wheel (MJT 2026-12-06). With enough tabs open
      that the tab bar scrolls, open a reference's menu (a mark in a PDF's
      reference list, a citation's ⋯, a right-click on a References row),
      move the pointer onto the tab bar and turn the wheel → the menu closes
      and the tab bar scrolls (Windows: the same turn; Linux and macOS: the
      next turn). The same over the PDF page → the menu closes, the page
      scrolls. Open Copy As first, then the wheel outside → both close. A
      wheel INSIDE the menu (a long card, Show N More) still scrolls the menu.
      *Code:* `src/modules/refs.ts` (`refsMenuWheelRollup`). *Why:* Gecko eats
      an outside wheel in its widget layer while a menu is open (no DOM event
      exists); only a real wheel reaches that code.

- [ ] Reference menu, a click then a key. Open the menu of a reference whose
      item has more than eight attachments, click **Show N More** and leave the
      pointer where it is, press Down → the first of the rows just shown is
      highlighted (Up, in a menu opened again: the row just before them). Then,
      for a reference that several items fit, choose one, click **Change**,
      click **Let Weavero Decide**, press Down → the highlight is on a **Use
      This Item** where that button was, not on the menu's first entry.
      *Code:* `src/modules/refs.ts` (`refsKeysFrom`, `refsFromStep`). *Why:*
      Firefox takes the highlight away when an entry goes from under the
      resting pointer. The specs send trusted mouse events at a chosen point,
      but no real cursor rests on the menu, and the system may send moves of
      its own as the menu changes size under it.

## Items list and collections

- [ ] **Always.** Click a link in an annotation comment row of the items
      list → it opens; Ctrl+click → beside the current tab; Shift+click → a
      new window; click the comment's plain text → the row is selected as
      usual. *Code:* `src/modules/pane.ts`, `src/modules/open-where.ts`.
      *Why:* the real press races Zotero's own mousedown selection and drag
      start; modifiers on a real click come from the OS.
- [ ] Click the hidden-children badge on a filtered row → the hidden
      children show; the row is not dragged, toggled or reselected.
      *Code:* `src/modules/filter.ts` (badge `mousedown`/`mouseup`).
      *Why:* Zotero's items tree selects on the real `mousedown` (on
      `mouseup` for modifier clicks and draggable rows) and starts a native
      drag from a real press and move; a dispatched `mousedown` starts no
      drag and skips the rest of the chain.
- [ ] With several main windows on, middle-click a collection → it opens
      in a new main window, no autoscroll. With hidden collections on,
      right-click the Group Libraries header → Weavero's menu (hide the
      section, show hidden group libraries), not Zotero's.
      *Code:* `src/modules/pane.ts` (the collections-pane press handlers).
      *Why:* these capture handlers must run before Zotero's own: its tree
      selects the row on the real `mousedown` and opens its native menu on
      the real right-click; autoscroll starts only from a real middle press,
      and a dispatched `contextmenu` opens no native menu.
- [ ] In the item pane's References section, double-click the text of a
      reference you have with a PDF → its PDF opens, as a double-click on
      that item in the items list opens it; the single click before it still
      shows the entry in the PDF (in a reader tab), once. Double-click a
      Citing Papers row → the citing paper's file opens, as from the items list;
      in a reader tab a single click still opens it at the citation. In the
      LIBRARY's item pane: a single click only selects the row (nothing
      opens), a double-click opens ONE tab, and the row's ⋯ → Go to the
      Reference in “…” opens the paper at the reference (MJT 2026-12-20,
      "Click selects"). A reference you do not have: a double-click does
      nothing new. A double-click on a row's button: only the button acts.
      *Code:* `src/modules/refs.ts` (`_wvRefsViewItem`, the row's
      `dblclick`), `src/modules/cited-by.ts` (`_wvCbSecRow`). *Why:* the
      spec (`test/refs-dblclick.spec.js`) stubs `ZoteroPane.viewItems`; only
      a real double-click shows Zotero opening the file, the OS's
      double-click interval and the two clicks before it.
- [ ] In a big library, click a pinned collection and the My Library pin of
      the Bookmarks Toolbar in turn → the pin looks pressed at once, then the
      selected row and the list change together; never the new row beside the
      old list. The My Library pin, then at once a collection's → only the
      collection comes, never its row beside My Library's list. While My
      Library loads, click another row of the tree → that row wins, and stays
      under the pointer. *Code:* `src/modules/jump-room.ts`
      (`_wvJrGo`, `_wvJrPress`),
      `src/modules/left-pins.ts` (`lpGoing`). *Why:* the spec
      (`test/jump-same-place.spec.js`) reads each frame before its paint;
      only the eye sees what the screen shows, on a library of one's own.

## Tabs and windows

- [ ] **Always.** Click a tab group's chip → the group collapses; click
      again → it expands; press the chip and move → the whole group drags,
      and dropping it elsewhere in the strip moves it there.
      *Code:* `src/modules/tab-groups.ts` (chip press, release, `dragstart`;
      the `no-drag` rule). *Why:* the tab strip is a window drag area — a
      chip without `no-drag` gets no real event at all.
- [ ] **Always.** Drag a reader tab down out of the strip → it tears off
      into its own window, which is focused, the document still at the same
      place; drag it back into the strip → it merges.
      *Code:* `src/modules/tabs.ts`. *Why:* a native drag session and OS
      window focus cannot be dispatched. Full set:
      [gesture-testing](gesture-testing.md#tab-drags-main-window).
- [ ] Hover a collapsed group's chip → its tabs preview after a moment;
      move away → it goes. *Code:* `src/modules/tab-groups.ts`.
      *Why:* the preview is a panel opened after a delay from the chip's
      `mouseenter` and kept by the pointer crossing into it; only a real
      pointer gives that timing and the leave that must close it.
- [ ] In a reader window with more tabs than fit, turn the mouse wheel over
      the tab strip → one notch moves the strip by at least about a third of
      a tab's width; a touchpad scrolls it smoothly. A creep of a few pixels
      per notch is a FAIL: the handler adds `deltaY` to `scrollLeft` without
      reading `deltaMode`, so a wheel that reports lines moves about 3 px.
      *Code:* `src/modules/reader.ts`
      (`_wvWTWireTabsWheelScroll`). *Why:* a real wheel's step and units
      depend on the device; a dispatched one carries what the test chose.
- [ ] With two saved sessions, right-click a reader tab → Move Tab → Move
      to Session → hover the other session's name, move back over Move to
      Start and down again → the entry and its list stay in place (no flicker,
      no second entry); click the session → the tab goes away at once, and
      switching to that session shows it as its first window's last tab. Do
      the same from a reader window's own tab strip (Zotero 10).
      *Code:* `src/modules/sessions.ts` (`_wvBuildMoveToSessionMenu`,
      `_wvMoveTabsToSession`), `src/modules/reader.ts` (the window's tab
      menu). *Why:* a submenu inside Move Tab inside the tab menu; only a real
      pointer opens and closes the three levels in the order the bubble guard
      has to survive, and a spec cannot click an open menu's entry.
- [ ] (Zotero 11) With several main windows open, one of them showing a
      PDF, work in a window without the PDF and restart Zotero → once
      everything has loaded, the window you were in is in front with the
      focus. Restart again and, while the windows still load, click in
      another window → the focus stays where you clicked; Weavero does not
      pull it back. Run it on an idle machine (Windows refuses to move the
      foreground otherwise).
      *Code:* `src/modules/upstream-fixes.ts` (`_wvStartRestoreFocusFix`, a
      temporary workaround for
      [forum thread 134825](https://forums.zotero.org/discussion/134825)).
      *Why:* it reacts only to real input (`isTrusted`), and to OS window
      focus across a restart; a spec can do neither, and the test runner
      cannot restart.
- [ ] (Windows; a Zotero where Weavero restores the windows itself, such
      as Zotero 10) With two main windows and two reader windows open, work
      in one main window and restart Zotero, touching nothing → that window
      ends in front with the focus; each other window may show in front for
      a moment as it opens, then goes behind it. Restart again and, while
      the windows still load: (1) click inside another window, on its PDF
      page too → the focus stays where you clicked; (2) click another MAIN
      window's title bar (or a reader window's with "Hide title bar" on) →
      the same; (3) Alt+Tab to another Zotero window → it stays in front;
      (4) click another Zotero window's taskbar button → it may be sent
      behind once while it is still opening (Weavero cannot see a taskbar
      click); click it again once it has loaded → it stays; (5) from another
      application (a browser), Alt+Tab, Win+number or the Start menu onto a
      Zotero window still opening → it may be sent behind once (Weavero sees
      no key pressed outside Zotero); again once it has loaded → it stays;
      (6) with "Hide title bar" off (the default), click a reader window's
      own title bar while it is still opening → it may be sent behind once
      (a native title bar sends Weavero nothing); a click inside its page,
      or on its title bar once it has loaded, sticks. Known limit, to judge
      here: (7) during a restart, take a screenshot with Win+Shift+S and
      press Esc → if a window raises itself in the next 8 s, it may keep
      the focus (the Windows key's release went to the screenshot tool, so
      Weavero still counts the key as held).
      *Code:* `src/modules/tabs.ts` (`_wvBgRestoreStart`). Since 2026-12-02
      it uses no native code: it no longer slides a new window under yours
      without activating it, and reads your switches from Gecko's events on
      Zotero's windows (`pointerdown`, `mousedown`,
      `draggableregionleftmousedown`, Alt and the Windows key) instead of
      the OS input state. *Why:* the order of real windows on screen, OS
      activation, a title-bar press, Alt+Tab, keys pressed in another
      application and the taskbar cannot be dispatched, and the runner
      cannot restart; `test/bg-restore-guard.spec.js` drives the same
      handlers with dispatched events only (on Windows and, through a
      spec-only switch, on the Linux jobs with Zotero 10).

## Keyboard

- [ ] **Always** (Windows, Linux). With the menu bar hidden (Hide Title
      Bar), tap Alt → the menu bar shows with its first menu active; tap Alt
      again → it hides; Alt+F opens File; hold Alt and click somewhere → no
      toggle; AltGr (Ctrl+Alt) never toggles it. Same in a reader window;
      there also reveal it with Alt, then click a reader toolbar button →
      the menu bar hides; reveal it again and click the sidebar's empty
      part → it hides.
      *Code:* `src/lib/menubar.ts` (`wvAltReveal`), `src/modules/reader.ts`
      (the compact menu bar's `reader.html` press handlers). *Why:* the menu
      activation is Firefox's own handler for real Alt presses; in a reader
      window, FocusManager cancels the press in `reader.html` (cause 1), so
      the `mousedown`/`mouseup` listeners there may never run for a real
      click, and a cancelled press moves no focus either.
- [ ] **Changed: reader window's tab list.** In a reader window with tabs
      from two windows and a stored session, open the tab list (its ▾):
      Arrow Down / Up move the blue highlight over the shown rows only (not
      under a collapsed window, not a filtered-out row), Home / End jump to
      the first / last, Enter opens the highlighted row; type a word in
      Search Tabs, then the same over the rows that stay.
      *Code:* `src/modules/reader.ts` (`_wvWTKbdRows`, the panel's `keydown`
      listener). *Why:* the keys arrive from the focused search field inside
      a XUL panel; a synthetic key event reaches the listener but proves
      nothing about focus there, and the walked rows were empty until
      issue #78's commit 10.
- [ ] **Changed: the tabs funnel's keyboard.** Open List all Tabs, then
      its funnel. Escape → the funnel's popup closes and the funnel keeps
      the focus; Escape again → the List all Tabs panel closes. With 11 or
      more tags on the open tabs: click the Filter Tags field, type a few
      letters → the chips narrow and the panel's Search Tabs field keeps
      its text; Enter → the first chip shown is picked, the field is
      emptied and keeps the focus; Arrow Down → the first chip; Arrow
      Right / Left → the next / previous chip; Arrow Up on the first chip →
      the field; Space on a chip → picked, the focus stays on that chip.
      No key typed in the popup moves the panel's own highlight.
      *Code:* `src/modules/tabs.ts` (`_wvTabsFilterPopupToggle`'s keydown
      listener, `_wvTabsTagBlock`, `_wvTabsTagFieldGuard`). *Why:* the
      popup sits inside Zotero's XUL panel, whose own `keydown` and its
      Search Tabs field's `blur` handler (`tabsMenuPanel.js`) take keys and
      focus back; a synthetic event reaches the listeners but proves
      nothing about focus or about the native panel's Escape.
- [ ] **New: References and Citing Papers from the keyboard.** In the
      library's item pane, then a reader tab's: Tab through the section's
      header → the focus lands on one row, its ring visible; Arrow Down / Up →
      the next rows; Tab → out of the list; Shift+Tab → back on the row last
      used. Space on a chip of the header (*with a PDF*) → the list narrows
      and the chip keeps the focus; Alt+Enter → those rows go.
      *Code:* `src/lib/row-stop.ts`, `src/modules/refs.ts`
      (`_wvRefsSecChips`). *Why:* the specs press trusted keys in one
      window; the way there, from Zotero's own item pane, is walked by hand.
- [ ] **New: the Researchers tab from the keyboard.** From its search field,
      Tab → the funnel, Shift+Tab (twice) → Add; Enter on Add → its menu
      opens and **stays**; Escape. Enter on the funnel → its popup, Tab
      through the tiles, Enter shows one, Alt+Enter hides one, Escape → back
      on the funnel. On a researcher's page the same with the Publications'
      funnel and the sources' one; a filter's chip: Enter opens the popup, Enter
      on its × takes it off. The same funnel in Publications' own window. A
      click with the mouse on any of them leaves no focus ring.
      *Code:* `src/lib/popup-keys.ts`, `src/modules/people-table.ts`
      (`_wvPeopleAddBtnMake`). *Why:* Zotero presses a focused button itself
      on Enter and Space (`zoteroPane.js` `handleKeyDown`), without its Alt,
      after Weavero's own handler; and the system may keep Alt+Space (the
      window's menu on Windows) or Alt+Enter for itself.
- [ ] **New: List All Tabs' two buttons.** Open List All Tabs, Tab from
      Search Tabs → the funnel; Shift+Tab → the gear; Enter → its popup, the
      first choice focused; Space → changed, the focus still there; Escape →
      the popup closes, the list stays, the gear has the focus. A click with
      the mouse on either gives the focus back to Search Tabs, as before.
      *Code:* `src/modules/tabs.ts` (`_wvTabsMenuBtnKeys`,
      `_wvTabsTagFieldGuard`). *Why:* the native panel's own Escape, and
      Zotero's field taking the focus back on its blur.
- [ ] **New: with a screen reader** (NVDA or Narrator, Orca, VoiceOver): the
      chips of the References header say what they count and their state; the
      researcher suggestions are read as the arrows move; each × says which
      filter it takes off; a paper of Citing My Work is read by its title.
      *Code:* `src/lib/dom.ts` (`wvActiveOption`). *Why:* the specs read the
      attributes, not what is spoken.

- [ ] **New: the collections pane's button in the Trash.** Select the Trash,
      collapse the collections pane with its button, press Ctrl/Cmd+F, then
      Shift+Tab → the button at the start of the items toolbar has the focus
      ring; Enter opens the pane again. *Code:* `_wvCollPaneToggleKeys` in
      `src/modules/pane.ts`. *Why:* Zotero sends a real key on from a disabled
      button, and only a real press shows the ring.

## Notes and hover cards

- [ ] Click a link in a note → it opens; Ctrl+click → beside; middle-click
      → in the background. *Code:* `src/modules/note-editor.ts` (the note
      frame's press handlers). *Why:* the note editor's own link popup and
      caret react to the whole real chain (`pointerdown`, `mousedown`,
      `mouseup`, `click`), which Weavero swallows in the capture phase; a
      spec dispatches one event of it. Middle-click autoscroll and Linux's
      middle-click paste are native defaults only a real button starts.
- [ ] Hold the pointer still on a note link → its tooltip or card appears
      after a short delay; move → it goes.
      *Code:* `src/modules/note-editor.ts`. *Why:* the delay is timed from
      real pointer movement.
- [ ] Rest the pointer on a Backlinks row → its card shows after a moment;
      move away → it goes; click a row → no card from that click; Tab to a
      row → the card at once. *Code:* `src/modules/backlinks.ts`.
      *Why:* the card checks `:hover`, which only a real pointer sets.
- [ ] In a PDF's reference list click a dot in the margin, then rest the
      pointer on a place of the column beside the card (a reference in none
      of your libraries: click its grey ring, the same column) → after half a second a picture of
      that place, beside the menu, which stays open at its size, no tooltip
      over it; move off → it goes; Escape → the picture goes, Escape again →
      the menu. The same on a place of the column's *N more…* submenu, the
      picture beside the submenu. On macOS too.
      Then each of these:
      - a dark PDF page (View → Appearance, dark, with the page recoloured):
        the picture dark as the page, its text readable, its tint visible;
      - a two-column paper: the picture shows the citation's column only;
      - a small window, and a page number at the window's edge: the picture
        stays inside the window, cut at its sides around the citation, or
        none when it would be narrower than 240 px;
      - Windows display scaling at 125 %: the picture sharp, the citation
        tinted exactly (not a few points beside its words);
      - the keyboard through the section's places (↑ / ↓): the picture of
        each place at once on its visible focus, gone with Escape or Tab;
      - a click on a place, or Enter on a page number, still goes to the
        citation, marked on its words (Josserand 2016 p. 775, *Josserand &
        Thoroddsen 2016*: the mark starts on "Josserand", not 8 points
        left of it), the picture gone;
      - the picture above the PDF (a reader tab with the item pane open):
        never under the page.
      *Code:* `src/modules/cite-preview.ts`, `src/lib/cite-box.ts`. *Why:* the
      menu is an OS window; only a real pointer and real keys show what it
      does to them, and only a real screen at a real scale shows where the
      picture and its tint land.
- [ ] The column of places in a reference's card (plan row AC). In a PDF's
      reference list click the dot of a reference you have that the paper
      cites (Josserand 2016: *Klaseboer, Manica & Chan 2014*): a column
      beside the title and abstract, at the card's right, drawn as a side
      pane: Zotero's side-pane tint (lighter grey in light, a step lighter
      than the menu in dark), Zotero's pane line between it and the item
      (clearly visible, not the faint line of before), from the menu's top
      edge down to the line above the attachments (or the menu's bottom
      when there is none), and to the menu's right edge -- no gap, its
      top-right corner rounded with the menu's; that line above the
      attachments edge to edge too, the two lines meeting. Its header
      Zotero's cite icon (sharp at 16 px) then *Cited on · N*, N every
      place, semibold, in the lesser grey, on the card's first line, light
      and dark; rest the pointer on it → the tooltip says what the column
      is. One line per place, *p. 790*, then *p. 790
      (2)* for a second place on that page; more than seven places → seven
      lines in sight and Zotero's scroll bar at the right, seen without
      pointing at it, no number under it. The attachments under it all, the menu's whole
      width; the buttons at the card's foot. A reference the paper never
      cites (or Zotero links none to it) → no column, the card as wide as
      before. Then:
      - rest on a place → after half a second its picture to the right of
        the menu, the menu neither moving nor resizing; a click → the PDF
        at the citation, marked on its words;
      - the keyboard: ↓ through the buttons, then the places, each picture
        at once; Enter → the place; Escape → the picture, then the menu;
      - more than seven places (Barenblatt 1996): the wheel over the column
        scrolls it, never the page behind, also at its first and last place;
        the picture goes as it scrolls, then the picture of the place now
        under the pointer comes; ↓ reaches every place and brings it into
        sight; the bar can be dragged;
      - the picture beside the card, never behind or over it, with the card
        near the window's left edge, then near its right edge; the same from
        the list of a right-click on the row in the References section
        (*Cited on ▸*: page and sentence): clear of that list AND of its menu;
      - the References section draws no line under the row (MJT 2026-12-20
        16:11);
      - a reference in none of your libraries (its grey ring, or a
        right-click on its References row) shows the same column beside the
        ring's card (next case);
      - the narrowest window that still shows the menu, and Windows at
        125 %: nothing cut in the column (its header whole), no second line
        in a place's label, the tint still reaching the edges;
      - the highlight of a place (pointer or ↓) still reads on the tint.
      *Code:* `src/modules/refs.ts` (`_wvRefsCardCites`, `_wvRefsCitesPlaces`),
      `src/modules/cites-list.ts`, `src/modules/cite-preview.ts`.
      *Why:* the menu is sized by its first layout and drawn by the OS;
      only a real menu shows the column's width, its keys and its pictures
      as they are.
- [ ] The card's buttons and the cited item's rows (MJT 2026-12-03). Open
      the card of a reference you have with two PDFs (or a PDF and an EPUB
      or a snapshot), light and dark:
      - the buttons at the card's foot: New Tab and New Window are Zotero's
        own icons (as in the items list's *Open in New Tab / Window*), Split
        View all grey (no blue pane), Copy As set a little apart from the
        three;
      - under *Attachments*, each row is plain: its icon, its name, no
        chevron; the icons start under the card's type icon and the
        caption's word. Rest the pointer on a document's row → New Tab,
        Split View, New Window appear at its end (the same icons and
        tooltips as the card's), its name does not move; off the row → they
        go. A click on the row → the document opens as from Zotero's
        Attachments section (a reader tab); a click on a button → New Tab,
        the split view or a new window. A DjVu or a link row: no buttons, a
        click opens it as before; a file missing from the disk → greyed with
        *File Not Found*, its buttons too.
      - keys: ↓ through the card's buttons, then row by row (never onto a
        row's hidden buttons); on a document's row its buttons show; → or
        Tab along them, ← back; ↓ from a button → the next row; Enter on a
        row opens it, on a button does what it says;
      - a long file name: cut with an ellipsis, the menu no wider; six or
        more rows → the *Attachments and Notes* submenu, its rows the same.
      *Code:* `src/modules/refs.ts` (`_wvRefsChildRow`, `refsGridKey`,
      `CARD_CSS`). *Why:* hover and the menu's highlight are only real with
      a real pointer and real keys in an OS-drawn menu.
- [ ] The grey ring's card (MJT 2026-12-03). In a PDF's reference list rest
      the pointer on a grey ring (a reference in none of your libraries) →
      *Not in your libraries.* / *Click to see where it is cited.* (*Click for
      details.* when the paper's places are not known), no link, one tooltip
      only. Click it → no browser; the card, light and dark: a grey ring where
      a work's card has its icon, the entry's number in bold, the reference
      as printed (no trailing *[CrossRef]* / *[Google Scholar]*), *Not in your
      libraries* muted under it; the column of places beside it as for a work
      you have (none: the card alone, narrower); under the edge-to-edge line
      *Open in Browser* with Zotero's globe, at its end, muted, the address
      without *https://* (an entry with a DOI or a link) or *searches
      Crossref, then Google Scholar*. No attachments, no buttons. Then:
      - click the ring again → the menu closes and does not reopen; click a
        third time → it opens;
      - ↓ through the places, then *Open in Browser*; Enter → the entry in
        the browser (a moment's lookup without a link of its own), the ring
        showing *Looking up…* meanwhile; Escape → the menu closes;
      - a right-click on that reference's row in the References section →
        the same card; the globe on that row and on a citation popup's row
        still opens the browser at once;
      - Arabic or Hebrew as Zotero's language: the card mirrored.
      *Code:* `src/modules/refs.ts` (`_wvRefsWebMenu`, `_wvRefsWebCard`,
      `refsMarkClosesMenu`). *Why:* the second click's press rolls the menu
      up in the OS before the page sees it -- a scripted click never does;
      the menu is drawn by the OS.

- [ ] The outline button's list (a PDF with two outlines, the reader's
      sidebar on its Outline tab): click the outline's name at the top
      right, then ↓ → its first line has a ring; ↓ and ↑ go round, Enter
      shows that outline and closes the list; Escape closes it, and the
      keys then go to the page. The same with the header's **+** and with
      a right-click on the Outline tab, → and ← on a line with ▸.
      *Code:* `src/lib/ctx-menu-keys.ts`, `src/modules/reader-panels.ts`
      (`_wvOutlineWireMenuDismiss`). *Why:* Zotero's reader handles the
      same keys itself, before Weavero, and moves the focus after a delay.

- [ ] The Bookmarks tab's menus (the reader's sidebar on its Bookmarks tab):
      click a section's sort button, then ↓ → the first line has a ring; ↓
      and ↑ go round and pass over the greyed directions, Enter sorts and
      closes the menu, Enter again opens it on its first line. The same with
      the section's **+**, and with a right-click on a bookmark, → and ← on
      *Add Bookmark ▸*; Escape closes each. The Annotations tab's sort
      button (sorted by a date, the button is under the tabs) likewise.
      *Code:* `src/lib/ctx-menu-keys.ts`, `src/modules/reader-panels.ts`
      (`_wvShowReaderBmSortMenu`, `_wvShowReaderBmAddMenu`,
      `_wvReaderShowBmContextMenu`). *Why:* as the outline button's list, and
      the bookmarks list has arrow keys of its own.

## Panes and splitters

- [ ] Drag the People pane's splitter → the pane resizes; double-click it →
      the pane toggles. Drag the split-view divider → both sides resize.
      *Code:* `src/modules/people-pane.ts`, `src/modules/tab-split.ts`
      (pointer capture). *Why:* Gecko splitters and pointer capture do not
      move for dispatched events. More:
      [gesture-testing](gesture-testing.md#side-panes-drag-collapse-reopen-after-touching-splitters-or-the-reader-window-item-pane).
- [ ] (Touchscreen or pen, when one is at hand) Drag the reader pin and the
      People pane's splitter with a finger or the pen, and lift outside the
      window, or let the system take the gesture → no drag stays stuck: the
      next move does not drag, the pin and the pane stay where they were
      dropped. *Code:* the `pointercancel` handlers in
      `src/modules/reader-panels.ts` (pin) and `src/modules/people-pane.ts`
      (splitter). *Why:* only the system sends a real `pointercancel` (it
      takes over a touch or pen gesture); a dispatched one tests nothing of
      that hand-over.

## When a case fails

Note the Zotero version, the platform and the exact gesture, then go through
the [bugfix skill](https://github.com/mjthoraval/Weavero/blob/main/.claude/skills/bugfix/SKILL.md): a real-input failure
usually needs a handler moved to a different event (`pointerdown` instead of
`mousedown`, `auxclick` instead of `contextmenu`), a `no-drag` area or an
inside test with `wvWithin`. A spec can still guard the logic behind the
handler; this page stays the guard for the gesture itself.
