---
layout: default
title: "Tabs and windows"
description: "Pinned tabs, tab groups, split view, Lock Tab, tab sessions, reader windows with their own tabs."
---

# Tabs and windows

Tab and window management on top of Zotero's tab bar. Each piece has its own switch in *Settings → Weavero → Tabs and Windows*. The "List all tabs" dropdown's grouping by library and its filters are on the [Filters](filters.md#the-tabs-menu) page: that is the tabs *menu*; this page is tab *management*.

<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/7-tabs-split-view-dark.png"><img src="../screenshots/readme/7-tabs-split-view.png" width="880" alt="Zotero's main window with pinned tabs, a tab group and two PDFs in a split view"></picture></figure>

## Pinned tabs

Drag a tab into the pinned region (or *Pin Tab* in the tab's right-click menu) for a Firefox-style tab with only its icon. Pins persist across restarts, never scroll out of view when the tab bar overflows, and go away by themselves if the item is deleted.

- **On a Zotero that pins tabs itself** (the Zotero 11 beta after beta 4), every pin is Zotero's own: its *Pin Tab* / *Unpin Tab* serves every tab (*Pin N Tabs* for a selection), pins you made with Weavero become Zotero's, and Weavero keeps the icon look and the drag in and out of the pinned region.
- **A pinned library tab** (*My Library* or a group, on a Zotero with library tabs of its own) shows its name beside its icon, as wide as the name needs, so it stays easy to find. For the icon alone, uncheck *Show the library tab's name when it is pinned* in *Settings → Weavero → Tabs and Windows* (the default for every library tab), or uncheck *Show Tab Name* in one library tab's right-click menu for that tab alone.
- **Any other pinned tab** can show its name too, to stand out: *Show Tab Name* in that tab's right-click menu (on pinned tabs only), remembered for that item.

## Tab groups

Named, color-coded groups on the tab bar: click to collapse or expand, hover to preview, right-click to rename, recolor, ungroup or close. Add tabs with the *Add Tab to Group ▸* submenu or by dragging; saved groups can be reopened from the "List all tabs" dropdown.

**Groups move between windows as a whole**: drag the group's chip onto any other main or reader window (released anywhere on it) and every member travels with it; drag it onto the desktop to pop the group into a new window of its own.

## Split view

Two tabs side by side in one window, as in Firefox: right-click a tab → *Add Split View* and pick the other tab from the list, or select two tabs and choose *Open in Split View*.

- **Opening beside**: in the items list, *Open PDF in Split View* (EPUB, Snapshot, Note) opens it beside the library, as <kbd>Ctrl</kbd>+<kbd>Enter</kbd> (<kbd>⌘</kbd>+<kbd>Return</kbd>) does; links in notes and annotation comments offer *Open Link in Split View*, as <kbd>Ctrl/Cmd</kbd>+click does. From a tab already in a split, the link goes to the other side (see [Where a link opens](links.md#where-a-link-opens)). The library can stay beside every tab as a side panel, and a document beside the library follows the selected item.
- **In the tab bar**: the two tabs keep their order and sit together, joined as one pair, and drag as one block (a pinned tab leaves the pinned tabs while it is in a split and goes back afterwards).
- **Using it**: everything in both sides answers the first click; drag the bar between them to resize (double-click it for half and half).
- **Each side is complete in itself**: its own item pane, sidebars and pinned item-pane sections, opened, closed and sized per side and independently of your normal tabs, which get their panes back as they were when you separate the split. Two PDFs side by side start with their panes closed.
- **Each side is laid out for its own width**, as a window of that width would be: narrower than the 930 px at which Zotero stacks a window, or with *View → Layout → Stacked*, it takes Zotero's stacked layout (a document's item pane under it, inside its side; a library's items list above its item pane), and back to the standard layout as you widen it, each side on its own and without changing Zotero's layout setting (on Zotero 10 a library side keeps Zotero's layout).
- **Its menus**: a side whose item pane is closed shows its tab's icon and title in its bottom corner, with a menu to *Separate Tabs*, *Reverse Tabs*, *Close Tab* (that side's tab only: the other one then shows alone; not on a tab that stays open, such as a pinned one) or *Close Both Tabs* (a setting turns these labels off); the tab menu has *Separate Split View* and *Reverse Tabs*.

Splits come back after a restart and with tab sessions.

## Lock a tab on one side

Right-click any tab → *Lock Tab*: it moves to the left side of the window, and the right side shows whichever tab you select in the tab bar (lock the tab you are on, and the tab you viewed before it comes up on the right).

- **It stays in view**: switch tabs, close them, or open an item from a locked library (<kbd>Enter</kbd> or a double-click opens it on the other side): the locked tab stays, and with no other tab open it takes the whole window again. It is not a preview: selecting items in a locked library changes nothing on the other side.
- **The lock comes first**: a tab that is in a split view of its own shows alone beside the locked tab, and its split view is back when you unlock.
- **It is a split view like the others** (drag the bar between the two sides to resize them, each side keeps its own panes, *Reverse Tabs* moves the locked tab to the right), except that no tab moves in the tab bar.
- **How it shows**: the locked tab is framed in gold in the tab bar, with a gold padlock on the corner of its icon, pinned or not; its tooltip says it is locked. While the locked tab is the one you are on, the tab shown beside it is shaded in the tab bar.
- **Collapsing it**: click the locked tab to collapse its side: the tab you are on takes the whole window, as a tab alone, and the lock stays on (switching tabs still changes what you see). Click it again to bring the locked side back at its width; dragging the locked tab still moves it in the tab bar. *Collapse Locked Tab* / *Expand Locked Tab* in its right-click menu do the same, and a press inside the locked side selects it.
- **Unlocking**: *Unlock Tab* in its right-click menu, or *Separate Split View*; closing the locked tab unlocks it too.

One locked tab per window (locking another moves the lock); it comes back after a restart and with tab sessions.

## Tab sessions

The current workspace (every window and its tabs) is always kept in the current session, shown at the top of the "List all tabs" dropdown. *+ New session* opens a fresh, empty workspace while the one you were in stays in the list; clicking a saved session switches to it, and the one you leave keeps its tabs. Right-click a session to rename or delete it.

- **Sorting**: the list shows the newest session first by default; the sort control on the *Sessions* header (the same dropdown-plus-arrow as the annotations pane) switches it to name or last-used order and flips the direction (remembered across restarts); sorting on a date shows it under each session, and a session's tooltip always carries when it was created and last used. Every list of sessions (*Move Window to*, *Move to Session* and *List all tabs*) follows that sort.
- **Moving tabs to a session**: *Move Tab → Move to Session* on a tab's menu (main or reader window, Zotero 9 and 10 reader windows included) moves the tab, or the selected tabs, into another saved session: they leave this window and wait as the last tabs of that session's first window until you switch to it. A document the session already holds is not added twice; pinned, Researchers and library tabs stay where they are.
- **Bookmarking a session**: *Bookmark Session* bookmarks a tab session. A click on such a bookmark, or *Switch to This Session* in its menu, asks first, then switches (*Settings → Weavero → Tabs and Windows → Ask before a session bookmark switches sessions*). A bookmark whose session is gone stays, dimmed.

## Moving tabs between windows

- **Several tabs at once**: <kbd>Ctrl/Cmd</kbd>+click to add or remove a tab, <kbd>Shift</kbd>+click for a range, then move or close them together.
- **Moving and tearing off reader tabs**: drag a reader tab into another window, or use *Move to New Window*. For PDFs the move does not reload the document: it keeps the scroll position, the zoom and the text selection (other attachment types reload); the tab keeps its identity.
- **Drag and drop in the "List all tabs" popup**: reorder tabs, drag them between windows (main or reader) or into groups, with a preview of where they will land, and drag a group's header row to move the whole group. Moves from the popup happen **in the background**: the tab you are reading keeps the focus, and moved tabs arrive unloaded until you select them.
- **Reopen a closed window or group**: <kbd>Ctrl/Cmd</kbd>+<kbd>Shift</kbd>+<kbd>T</kbd>, or the matching right-click entry.

## Reader windows

- **Several tabs in a reader window**: a separate reader window gets its own tab bar: hold several documents and notes in one window, with a Firefox-style **+** button (opens Zotero's item picker to add a tab, right after the last tab) and its own "List all tabs" button. Reader windows and their tabs, groups included, are restored on restart.
- **An item pane in reader windows**: a separate reader window can show the same item pane as the main window (Info, Attachments, Related, Notes, Tags, Libraries and Collections), resizable, its width remembered.
- **A reader toolbar that fits**: when a PDF's toolbar has no room (a narrow window, a side of a split view), the controls that do not fit move into a *More Tools* button at its end, in the order Zotero plans for its own reader ([zotero/zotero#4185](https://github.com/zotero/zotero/issues/4185)): plugin buttons and annotation tools first, then zoom, then navigation. The sidebar button, the page number and the item-pane button always stay.

## Main windows

- **Several main windows**: open a new main window with <kbd>Ctrl</kbd>+<kbd>N</kbd> (<kbd>⌘N</kbd> on macOS) or *File → New Main Window* (a reader window's File menu has it too; on Windows and Linux the hamburger menu carries the same three entries as the File menu: *New Tab…*, *New Reader Window…*, *New Main Window*). The items' right-click menu gains *New Window*, to open the selected items, together, in a new main window. Any collection, library or saved search opens in a new main window too: middle-click it, or right-click → *Open in New Window* (<kbd>Shift</kbd>+click and <kbd>Ctrl</kbd>+click keep Zotero's meaning: selecting several collections).
- **The collection you were in stays put**: a right-click opens the menu for the row under the pointer (a thin dashed outline marks it) without moving the selection or your items list, through the menu's action too, so a cancelled dialog leaves nothing changed; a sub-collection you create or rename from that menu is outlined where it appears while you stay put (an empty collection is nothing to look at).
- One switch, *Settings → Weavero → Tabs and Windows → Multiple main windows*, governs every route, Ctrl+N included. On Windows, Weavero also works around Zotero's occasional ghost of a right-click menu left on screen while a dialog opened from it is up.

### Advanced Search in a new window

*Edit → Advanced Search in New Window*, <kbd>Shift</kbd>+click or middle-click the Advanced Search funnel (Shift+click works on *Edit → Advanced Search* too), or right-click the funnel → *Open in New Window*. A second main window opens on your whole library with Advanced Search already open, so the first window keeps showing what you were looking at. It opens at a modest size rather than the main window's (it remembers the size you give it), like the separate Advanced Search window of Zotero 9, and without the collections and item panes: the search and its results (a setting brings the panes back).

Zotero's own shortcut, <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd> (<kbd>⇧⌘F</kbd>), does it too: the old separate-window reflex, back (a switch under *Settings → Weavero → Tabs and Windows → Multiple main windows* gives the shortcut back to Zotero's search in the window). Zotero 10 and 11; Zotero 9's Advanced Search is already a separate window.

### Maximize across monitors

With several monitors side by side, right-click a window's maximize button to fill two or more of them (*Maximize to Left + Middle*, *Maximize to All Three*, …), the taskbar left free. The restore button, or a double-click on the title bar, puts the window back. Not on macOS, where that button is the system's. Details: [Extras](extras.md#maximize-across-monitors).

## On a Zotero with its own windows

Zotero 11 is bringing several main windows and library tabs of its own ([zotero/zotero#6035](https://github.com/zotero/zotero/pull/6035)). On such a Zotero, Weavero leaves windows, tear-off and moves between windows to Zotero, and keeps its features in every window and library tab: on the first start, the windows Weavero saved open once as Zotero's own, with their tabs, collections, titles and hidden collections; saved windows, tab groups (moved with Zotero's own move), tab sessions, pinned tabs and the items-list filter work there. On Zotero 10 and the current Zotero 11 beta, nothing changes.

<div align="center"><img src="../screenshots/09-tabs-and-windows.png" width="900" alt="Two Zotero windows: the main window's tab bar shows pinned tabs, color-coded tab groups, and window controls moved into the bar (compact title bar); a second reader window in front has its own tab group and an item pane on the right"></div>

## Smaller things

- The *Find Full Text* / *Retrieve Metadata* window gets minimize and maximize buttons, and its Minimize button minimizes it instead of closing it (*Minimize and maximize buttons on the Find Full Text window*, on by default).
- On Windows, Weavero runs no native code of its own: the taskbar icons, separate taskbar buttons and badge use Firefox's own Windows services, and the startup restore does not slide new windows behind yours.
- When another Zotero of the same installation runs, *Help → Check for Updates* says that the check waits for it.
