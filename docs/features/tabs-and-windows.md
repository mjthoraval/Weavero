---
layout: default
title: "Tabs and windows"
description: "Pinned tabs, tab groups, split view, Lock Tab, tab sessions, the tabs menu, reader windows with their own tabs."
---

# Tabs and windows

Tab and window management on top of Zotero's tab bar. Most pieces have a switch in *Settings → Weavero → Tabs and Windows*; pinned tabs, moving tabs, *Recently Closed* and *Maximize across monitors* are among those that have none.

<figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/readme/7-tabs-split-view-dark.png"><img src="../screenshots/readme/7-tabs-split-view.png" width="880" alt="Zotero's main window with pinned tabs, a tab group and two PDFs in a split view"></picture></figure>

## Pinned tabs

Drag a tab into the pinned region (or *Pin Tab* in the tab's right-click menu) for a Firefox-style tab with only its icon. Pins persist across restarts, never scroll out of view when the tab bar overflows, and go away by themselves if the item is deleted.

- **On a Zotero that pins tabs itself** (Zotero 11), every pin is Zotero's own: its *Pin Tab* / *Unpin Tab* serves every tab (*Pin N Tabs* for a selection), pins you made with Weavero become Zotero's, and Weavero keeps the icon look and the drag in and out of the pinned region.
- **A pinned library tab** (*My Library* or a group, on a Zotero with library tabs of its own) shows its name beside its icon, as wide as the name needs, so it stays easy to find. For the icon alone, uncheck *Show the library tab's name when it is pinned* in *Settings → Weavero → Tabs and Windows → Tab Bar* (the default for every library tab), or uncheck *Show Tab Name* in one library tab's right-click menu for that tab alone.
- **Any other pinned tab** can show its name too, to stand out: *Show Tab Name* in that tab's right-click menu (on pinned tabs only), remembered for that item.

## Tab groups

Named, color-coded groups on the tab bar: click to collapse or expand, hover to preview, right-click to rename, recolor, ungroup or close. Right-click a tab → *Group Tab* to start a group, or drag a tab onto another one, hold it there until that one is highlighted, and drop it: the two make a new group (the other tabs slide aside as you drag; stay on the one you want). Add other tabs by dragging them, or with the *Move Tab* submenu, which lists the groups of each window (in a reader window, *Add Tab to Group ▸* does it too); saved groups can be reopened from the "List all tabs" dropdown.

**Groups move between windows as a whole**: drag the group's chip onto any other main or reader window (released anywhere on it) and every member travels with it; drag it onto the desktop to pop the group into a new window of its own. One tab moved to another window alone leaves its group, which stays where it is.

## Split view

Two tabs side by side in one window, as in Firefox: right-click a tab → *Add Split View* and pick the other tab from the list, or select two tabs and choose *Open in Split View*.

- **Opening beside**: in the items list, *Open PDF in Split View* (EPUB, Snapshot, Note) opens it beside the library, as <kbd>Ctrl</kbd>+<kbd>Enter</kbd> (<kbd>⌘</kbd>+<kbd>Return</kbd>) does: the same file as Zotero's own *Open* entry, your default attachment first when the item has several; links in notes and annotation comments offer *Open Link in Split View*, as <kbd>Ctrl/Cmd</kbd>+click does. From a tab already in a split, the link goes to the other side (see [Where a link opens](links.md#where-a-link-opens)). The library can stay beside every tab as a side panel: see [Lock a tab on one side](#lock-a-tab-on-one-side).
- **In the tab bar**: the two tabs keep their order and sit together, joined as one pair, and drag as one block (a pinned tab leaves the pinned tabs while it is in a split and goes back afterwards).
- **Using it**: everything in both sides answers the first click; drag the bar between them to resize (double-click it for half and half).
- **Each side is complete in itself**: its own item pane, sidebars and pinned item-pane sections, opened, closed and sized per side and independently of your normal tabs, which get their panes back as they were when you separate the split. Each side's item pane keeps its own item when you go to the other side, and a field you were editing stays in its own pane, with what you had typed. *Reverse Tabs* takes each side's item pane, sidebar and widths along with its tab. Two PDFs side by side start with their panes closed.
- **Each side is laid out for its own width**, as a window of that width would be: narrower than the 930 px at which Zotero stacks a window, or with *View → Layout → Stacked*, it takes Zotero's stacked layout (a document's item pane under it, inside its side; a library's items list above its item pane), and back to the standard layout as you widen it, each side on its own and without changing Zotero's layout setting (on Zotero 10 a library side keeps Zotero's layout).
- **Its menus**: a side whose item pane is closed shows its tab's icon and title in its bottom corner, with a menu to *Separate Tabs*, *Reverse Tabs*, *Close Tab* (that side's tab only: the other one then shows alone; not on a tab that stays open, such as a pinned one) or *Close Both Tabs* (a setting turns these labels off); the tab menu has *Separate Split View* and *Reverse Tabs*.

Splits come back after a restart and with tab sessions. With *Split view* off in Settings, the two tabs of a pair are ordinary tabs; turn it on again and they are a pair again.

## Lock a tab on one side

Right-click any tab → *Lock Tab*: it moves to the left side of the window, and the right side shows whichever tab you select in the tab bar (lock the tab you are on, and the tab you viewed before it comes up on the right).

- **It stays in view**: switch tabs, close them, or open an item from a locked library (<kbd>Enter</kbd> or a double-click opens it on the other side): the locked tab stays, and with no other tab open it takes the whole window again. It is not a preview: selecting items in a locked library changes nothing on the other side.
- **The lock comes first**: a tab that is in a split view of its own shows alone beside the locked tab, and its split view is back when you unlock.
- **It is a split view like the others** (drag the bar between the two sides to resize them, each side keeps its own panes, *Reverse Tabs* moves the locked tab to the right), except that no tab moves in the tab bar and its menu has no *Close Both Tabs*.
- **How it shows**: the locked tab is framed in gold in the tab bar, with a gold padlock on the corner of its icon, pinned or not; its tooltip says it is locked. While the locked tab is the one you are on, the tab shown beside it is shaded in the tab bar.
- **Collapsing it**: click the locked tab to collapse its side: the tab you are on takes the whole window, as a tab alone, and the lock stays on (switching tabs still changes what you see). Click it again to bring the locked side back at its width; dragging the locked tab still moves it in the tab bar. *Collapse Locked Tab* / *Expand Locked Tab* in its right-click menu do the same, and a press inside the locked side selects it.
- **Unlocking**: *Unlock Tab* in its right-click menu, or *Separate Split View*; closing the locked tab unlocks it too.

One locked tab per window (locking another moves the lock); it comes back after a restart and with tab sessions.

## Tab sessions

The current workspace (every window and its tabs) is always kept in the current session, shown at the top of the "List all tabs" dropdown. *+ New session* opens a fresh, empty workspace while the one you were in stays in the list; clicking a saved session switches to it, and the one you leave keeps its tabs. Right-click a session to rename or delete it.

While windows or tabs are still coming back, after Zotero starts or after a change of session, Weavero waits for them before it changes the session, for 20 seconds at most, and a message says so. If they are not all there by then, the session is not changed and nothing is closed: try again a little later.

- **Sorting**: the list shows the newest session first by default; the sort control on the *Sessions* header (the same dropdown-plus-arrow as the annotations pane) switches it to name or last-used order and flips the direction (remembered across restarts); sorting on a date shows it under each session, and a session's tooltip always carries when it was created and last used. Every list of sessions (*Move Window to*, *Move to Session* and *List all tabs*) follows that sort.
- **Moving tabs to a session**: *Move Tab → Move to Session* on a tab's menu (main or reader window, Zotero 10 reader windows included) moves the tab, or the selected tabs, into another saved session: they leave this window and wait as the last tabs of that session's first window until you switch to it. A document the session already holds is not added twice; pinned, Researchers and library tabs stay where they are.
- **Bookmarking a session**: *Bookmark Session* bookmarks a tab session. A click on such a bookmark, or *Switch to This Session* in its menu, asks first, then switches (*Settings → Weavero → Tabs and Windows → Split View and Sessions → Ask before a session bookmark switches sessions*). A bookmark whose session is gone stays, dimmed.

## The tabs menu

The "List all tabs" dropdown gets a structured layout, a wider search and a funnel. The search and the funnel change only what the list shows; the tabs stay in the tab bar (a box in the gear's menu lets the funnel hide them there too).

- **Grouped by library**, with *Sort Tabs by Library* ticked in the gear's menu (it is not at first): section headers (the library's icon, its name and its tab count); the Library tab stays above all sections.
- **A filter by library**: click a library's box to show only it, Alt+click to hide it. The tabs of no library (*Other*) have no box, and no choice of a library hides them.
- **The search field** finds a tab by its title and also by its item: the authors and other creators, the year and the tags of the item, and the title of the paper a file or a note belongs to. Type several words in any order, or put words between quotation marks to find them together; accents and capitals do not matter. When a row is there for something you cannot read on it, a small gray label says what it was (a tag, a creator, the year), and its tooltip has the full list. The search does not read the documents' text.
- **A file-type filter** (the funnel button): the same attachment icons as the items-list filter (PDF / EPUB / Snapshot / Image / Video / Web Link / Linked File / Other File), plus a yellow Note tile. The funnel has the libraries too.
- **A filter by tag** (in the same funnel): click a tag to show only its tabs. See [Finding your tabs by tag](#tabs-by-tag).
- **Clear** at the foot of the funnel takes everything off, **Clear and Close** closes the panel too. The tabs-menu button takes an accent tint while a filter is active, and the counts read *3 of 12*.
- **The other windows too**: the search and the funnel also reach the tabs of your other windows, your saved windows and tab groups, and the other sessions. The tab list of a separate reader window searches the same way.
- **Settings** (the gear button): *Sort Tabs by Library*, *Show Annotations Count*, *Search All Sessions*, *Search Saved Windows and Groups* and *Also Filter the Tab Bar*.
  - *Search All Sessions* (ticked at first) lets the search and the funnel reach the tabs of every stored session; unticked, they cover the current session only (its windows, the saved windows and tab groups).
  - *Search Saved Windows and Groups* (ticked at first) does the same for the saved windows and the saved tab groups: unticked, the search and the funnel leave them out; with nothing searched or chosen, the list shows them as before.
  - *Also Filter the Tab Bar* (not ticked at first) also hides from the tab bar the tabs the funnel leaves out. The Library tab always stays.

<div class="shots"><figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/03-tabs-menu-dark.png"><img src="../screenshots/03-tabs-menu.png" width="352" alt="The List all tabs menu with its tabs sorted by library: five in My Library and one in the group library Journal Club"></picture></figure><figure class="shot"><picture><source media="(prefers-color-scheme: dark)" srcset="../screenshots/04-filetype-filter-dark.png"><img src="../screenshots/04-filetype-filter.png" width="352" alt="The same menu with the funnel open: a tile for each file type and one for notes, the two libraries, and the tags of the open tabs with their counts"></picture></figure></div>

### Finding your tabs by tag {#tabs-by-tag}

The tags you give to your papers in Zotero can also sort out a long list of tabs.

1. Open "List all tabs" and click the funnel. Below the file types and the libraries are the tags of your open tabs, each with the number of tabs that have it. The tags with a color in Zotero come first.
2. With more than ten tags, type in **Filter Tags** to find one.
3. Click a tag: the list shows only the tabs that have it. Click a second tag, and a tab must have both. <kbd>Alt</kbd>+click a tag to hide its tabs instead.
4. Click a tag again to let it go, or **Clear** to take off every choice.

**To put these tabs in a [tab group](#tab-groups)**, tick *Also Filter the Tab Bar* in the gear's menu: the tab bar then shows only them, and the Library tab. Click the first one, <kbd>Shift</kbd>+click the last one (or <kbd>Ctrl/Cmd</kbd>+click the others one by one), then right-click one of them and choose *Group Tabs* (it is there when none of them is in a group yet). The hidden tabs that stand between two others are not taken.

Good to know:

- **Which tags count**: those of the open file or note, and those of the paper it belongs to. The tags of its annotations do not. Automatic tags count only while *Show Automatic* is ticked in the menu of Zotero's tag selector.
- **Where it applies**: a choice you make in one window applies in all of them. It also reaches the saved windows, the saved tab groups and the other sessions, as the gear's menu says. The funnel lists the tags of open tabs only: for a tag that only a saved tab has, type it in the search field.
- **Tabs without an item**, such as the Researchers tab, are hidden while you show only a tag. The Library tab always stays.
- **How long it lasts**: until you clear it or close Zotero. After a restart, the list shows every tab.
- No command moves, groups or closes all the tabs found at once.
- With *Tabs menu funnel filter* off in Settings, there is no funnel, so no filter by tag. The search field still finds tags.

## Moving tabs between windows

- **Several tabs at once**: <kbd>Ctrl/Cmd</kbd>+click to add or remove a tab, <kbd>Shift</kbd>+click for a range, then move or close them together. *Move Tabs → Move to New Window* puts them all in one new window, in their order. On Zotero 11, closing all the tabs of the only window leaves a library tab, so Zotero does not quit (Windows and Linux).
- **Moving and tearing off reader tabs**: drag a reader tab into another window, or use *Move to New Window*. For PDFs the move does not reload the document: it keeps the scroll position, the zoom and the text selection (other attachment types reload); the tab keeps its identity.
- **Drag and drop in the "List all tabs" popup**: reorder tabs, drag them between windows (main or reader) or into groups, with a preview of where they will land, and drag a group's header row to move the whole group. Moves from the popup happen **in the background**: the tab you are reading keeps the focus, and moved tabs arrive unloaded until you select them.
- **Reopen a closed window or group**: <kbd>Ctrl/Cmd</kbd>+<kbd>Shift</kbd>+<kbd>T</kbd>, the matching right-click entry, or the *Recently Closed* list.

### Recently closed windows and groups

The "List all tabs" dropdown has a **Recently Closed** section: the last 25 windows and tab groups you closed, newest first, each with its tabs and when you closed it. Click its ↗ button to reopen it; its right-click menu has *Remove from Recently Closed* too. Right-click the section's own header for *Clear Recently Closed* and, when you had closed several windows before you last quit Zotero, *Reopen 2 Windows Closed Before Quitting* (or however many there were). *View → Recently Closed Windows* has the windows without the groups.

The list is kept on this computer and is still there after a restart. A window you closed with *Save and Close Window*, or moved to a session, is not in it: it is with your saved windows or in that session.

## Reader windows

- **Several tabs in a reader window**: a separate reader window gets its own tab bar: hold several documents and notes in one window, with a Firefox-style **+** button (opens Zotero's item picker to add a tab, right after the last tab) and its own "List all tabs" button. Reader windows and their tabs, groups included, are restored on restart. On Zotero 10, a saved reader window reopens as a window of its own even when some of its documents are open elsewhere; when all of them already have a window, or when it cannot be opened, a message says so and it stays in the list of saved windows.
- **An item pane in reader windows**: a separate reader window can show the same item pane as the main window (Info, Attachments, Related, Notes, Tags, Libraries and Collections), resizable, its width remembered.
- **A reader toolbar that fits**: when a PDF's toolbar has no room (a narrow window, a side of a split view), the controls that do not fit move into a *More Tools* button at its end, in the order Zotero plans for its own reader ([zotero/zotero#4185](https://github.com/zotero/zotero/issues/4185)): plugin buttons and annotation tools first, then zoom, then navigation. The sidebar button, the page number and the item-pane button always stay.

## Main windows

- **Several main windows**: open a new main window with <kbd>Ctrl</kbd>+<kbd>N</kbd> (<kbd>⌘N</kbd> on macOS) or *File → New Main Window* (a reader window's File menu has it too; on Windows and Linux the hamburger menu carries the same three entries as the File menu: *New Tab…*, *New Reader Window…*, *New Main Window*; on Zotero 11 it starts with Zotero's own *New Tab* and *New Window*). With several items selected, their right-click menu gains *Open 3 PDFs in One New Window* (with the real number), to open them, together, in a new main window. Any collection, library or saved search opens in a new main window too: right-click → *Open in New Window*, or, on Zotero 10, middle-click it (<kbd>Shift</kbd>+click and <kbd>Ctrl</kbd>+click keep Zotero's meaning: selecting several collections).
- **The collection you were in stays put**: a right-click opens the menu for the row under the pointer (a thin dashed outline marks it) without moving the selection or your items list, through the menu's action too, so a cancelled dialog leaves nothing changed; a sub-collection you create or rename from that menu is outlined where it appears while you stay put (an empty collection is nothing to look at).
- On Zotero 10, one switch, *Settings → Weavero → Tabs and Windows → Multiple Main Windows → Open new main windows*, turns every route off, Ctrl+N included; *File → New Main Window* also needs the *Tabs Menu* switch. On Zotero 11 the windows are Zotero's own. On Windows, Weavero also works around Zotero's occasional ghost of a right-click menu left on screen while a dialog opened from it is up.

### Advanced Search in a new window

*Edit → Advanced Search in New Window*, <kbd>Shift</kbd>+click or middle-click the Advanced Search funnel (on Zotero 10, Shift+click works on *Edit → Advanced Search* too), or right-click the funnel → *Open in New Window*. A second main window opens with Advanced Search already open, so the first window keeps showing what you were looking at. In Zotero 10 it opens on My Library; in Zotero 11, on the collection you are in, or on the library or collection chosen in Zotero's setting *Open new library tabs to*. It opens at a modest size rather than the main window's (it remembers the size you give it), like the separate Advanced Search window of Zotero 9, and without the collections and item panes: the search and its results (a setting brings the panes back).

Zotero's own shortcut, <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd> (<kbd>⇧⌘F</kbd>), does it too: the old separate-window reflex, back (a switch under *Settings → Weavero → Tabs and Windows → Multiple Main Windows* gives the shortcut back to Zotero's search in the window).

### Maximize across monitors

Right-click a window's maximize button for the monitors that sit side by side: *Maximize to Left + Middle*, *Maximize to Middle + Right*, *Maximize to All Three* (with four or more, the monitors are numbered from left to right; stacked ones are *Top* and *Bottom*).

- The window fills those monitors' free area, taskbar uncovered; over monitors of different heights it keeps to the band all of them have free, and over monitors of different display scales it is drawn at one of them (the entries say so, and come after the others).
- While it spans, the maximize button shows the restore glyph: a click on it, or a double-click on the title bar, puts the window back where and as it was; choosing the checked entry again does the same.
- It is not the system's maximize (<kbd>Win</kbd>+<kbd>↑</kbd> and Snap still fill one monitor), and the span comes back after a restart.
- It is offered where Zotero draws the window buttons (the main window, the Plugins Manager, Weavero's reader windows on Zotero 10); a window with the system's own title bar has no button to right-click.
- **Windows; Linux (X11) untested; not on macOS, where a window cannot span displays, nor under Wayland.**

### Telling windows apart {#telling-windows-apart}

With several windows open, each one has a mark of its own, the same wherever the window is named: in its title bar, in *List all tabs*, in the menus that move a tab to another window and, on Windows, on its taskbar icon.

- **The shape says what it is**: a square is a main window, a circle a reader window. On Zotero 10, the ⚓ is the primary window.
- **The color says which one it is**, and nothing else. There are six colors: with more windows than that, they come again. Right-click the mark in a window's title bar for **Manage Window**, to give that window a name or another color.
- **Without colors**: the same shapes can stand before the title of each window (■ □ ▣ for main windows, ● ○ ◉ for reader windows), for the systems other than Windows; off until you turn it on in [Window Titles](#settings-wintitles).

## On a Zotero with its own windows

Zotero 11 brings several main windows and library tabs of its own ([zotero/zotero#6035](https://github.com/zotero/zotero/pull/6035)). On such a Zotero, Weavero leaves windows, tear-off and moves between windows to Zotero, and keeps its features in every window and library tab: on the first start, the windows Weavero saved open once as Zotero's own, with their tabs, collections, titles and hidden collections; saved windows, tab groups (moved with Zotero's own move), tab sessions, pinned tabs and the items-list filter work there. On Zotero 10, nothing changes.

<div align="center"><img src="../screenshots/09-tabs-and-windows.png" width="900" alt="Two Zotero windows: the main window's tab bar shows pinned tabs, color-coded tab groups, and window controls moved into the bar (compact title bar); a second reader window in front has its own tab group and an item pane on the right"></div>

## Smaller things

- The *Find Full Text* / *Retrieve Metadata* window gets minimize and maximize buttons, and its Minimize button minimizes it instead of closing it (*Minimize and maximize buttons on the Find Full Text window*, on by default).
- On Windows, Weavero runs no native code of its own: the taskbar icons, separate taskbar buttons and badge use Firefox's own Windows services, and the startup restore does not slide new windows behind yours.
- When another Zotero of the same installation runs, *Help → Check for Updates* says that the check waits for it.

## In Settings {#settings}

In Weavero's Settings each option has one line; this section holds the rest, band by band. The **Learn more** link beside a band opens it here.

### Tab Bar {#settings-tabbar}

- **Tab groups in the tab bar**: Group tabs Firefox-style: right-click a tab → “Group Tab” to start a named, colored group. Click the group’s chip to collapse or expand it; right-click the chip to rename, recolor, ungroup or close the group. Groups persist across restarts.
- **Show the library tab’s name when it is pinned**: A pinned My Library (or group library) tab shows its icon and its name, as wide as the name needs, rather than the icon alone. This option is the default for every library tab; “Show Tab Name” in a pinned tab’s right-click menu shows or hides that tab’s name alone, and the tab’s own choice wins over this option.
- **Group-library glyph + tooltip on tabs**: A cluster glyph on the file-type icon of tabs whose item is in a group library, plus a richer tooltip.
- **Firefox-style tabs: rounded, with an outline on the selected tab**: Pill-shaped tabs, and a thin violet-to-orange outline around the selected tab, like Firefox’s new tab design. Uncheck for Zotero’s own tabs: square corners and a raised selected tab.
- **View → Layout follows the tab**: Zotero’s *View → Layout* items toggle the library’s panes whatever tab is in front. In a reader tab the submenu shows the reader’s own panes instead — *Sidebar*, *Context Pane* and the *Color and Tag Selector* at the foot of the annotations pane — with their real state as check marks; a note tab shows *Context Pane* (and *Outline Pane* when another plugin adds one); the library tab keeps Zotero’s items. A separate reader window gets a Layout submenu of its own. Off, the menu is Zotero’s as it is.

### Split View and Sessions {#settings-splitsessions}

- **Split view**: Show two tabs side by side, Firefox-style: right-click a tab → “Add Split View”, or select two tabs and choose “Open in Split View”. In the items list, “Open PDF in Split View” opens it beside the library; links in notes and comments offer “Open Link in Split View”. Drag the bar between the two to resize. Splits persist across restarts.
- **Lock Tab**: To keep a tab in view, right-click it → “Lock Tab”: it moves to the left side of the window, and the right side shows whichever tab you select (lock the library, and an item you open from it opens beside it). The locked tab is framed in gold, with a padlock on its icon; while you are on it, the tab shown beside it is shaded. Click the locked tab to collapse its side, leaving the window to the tab you are on; click it again to bring it back. To unlock it, right-click it → “Unlock Tab”.
- **Show a label on each side whose item pane is closed**: In a split view, a side with its item pane closed shows its tab’s icon and title in its bottom corner, with a menu for the split (separate the tabs, reverse them, close both). Opening that side’s item pane hides the label: the pane’s header names the item.
- **Tab sessions**: Save and switch between named sets of tabs from the “List all tabs” popup. Your current tabs are always the current session; “+ New session” opens a fresh workspace, and switching is one click. Turn this off to hide the Sessions UI and freeze your saved sessions — they stay dormant (never overwritten) and reappear when you re-enable it.
- **Ask before a session bookmark switches sessions**: A bookmark of a tab session closes the open tabs and windows and opens that session; they stay saved in the current session. Turn this off to switch without the question.

### Taskbar {#settings-taskbar}

- **Per-window taskbar icons (Windows)**: Give each extra window its own icon — Zotero’s icon with a colored square badge for main windows and a colored round badge for reader windows (on Zotero 10 the primary window has a ⚓ as soon as a second window is open; on Zotero 11 it has a color like the others) — so taskbar previews, Task View and Alt+Tab tell the windows apart at a glance, the same way Chrome badges its profile windows. Windows only.
- **Separate taskbar button per window (Windows)**: Give every extra window (main and reader) its own taskbar button with its badge icon, shown on the monitor where the window is — instead of grouping all windows behind one Zotero button. Note: split windows leave the shared preview flyout. Off by default.
- **Minimize and maximize buttons on the Find Full Text window**: The progress window of Find Full Text and Retrieve Metadata gets minimize and maximize buttons on its title bar, and its Minimize button minimizes it instead of closing it. The work goes on either way. On by default.

### Window Titles {#settings-wintitles}

- **Window-type glyph in window titles**: Alternative for non-Windows platforms (off by default): prefix each window’s title with a small type mark — ⚓ for the primary window (Zotero 10 only, with two windows or more), squares (■ □ ▣) for other main windows, circles (● ○ ◉) for reader windows. Takes effect as titles refresh, e.g. on the next tab switch.
- **Window Name in the Window Title**: Show a renamed window’s name in its OS title — taskbar previews, Alt+Tab and Task View — like Chrome’s “Name window”. **Before the title** keeps the page context (“Main — Azam et al.”); **Replace the title** shows the name alone. Windows without a custom name always keep the normal title.
- **Hide Title Bar**: Replace the title bar with a browser-style bar — menus move out of the way (press Alt) and the window buttons move into the tab strip. Windows / Linux only.
- **Open notes in a tab-hosting window**: Opening a note in a new window uses a reader-style window that can accept dragged-in PDF / note tabs. Needs the reader window’s title bar replaced above. A standalone note (no parent) briefly shows a placeholder document as the window opens.

### Multiple Main Windows {#settings-mainwin}

- **Multiple Main Windows**: This version of Zotero has its own windows and library tabs, so it opens, moves and restores them itself, and the options that belong to Weavero’s own extra windows are off here. Saved windows, tab sessions and the Advanced Search window work as ever.
- **Open new main windows**: An independent second main window with its own tabs, columns, filters and pane widths: Ctrl+N / ⌘N, *File → New Main Window*, the *New Window* entry of the tab menu, *Open … in One New Window* in the items' menu, and Advanced Search in a new window. Off, none of these opens one.
- **Ctrl+Shift+F / ⇧⌘F opens Advanced Search in a new window**: Zotero’s Advanced Search shortcut opens the search in this window. With this on it opens a new window instead, the same as Shift+click on the funnel or *Edit → Advanced Search in New Window* (see [what it opens on](#advanced-search-in-a-new-window)). Zotero 10 and 11.
- **Hide the side panes in the Advanced Search window**: The window opens with the search and its results only — no collections pane, no item pane — like the separate Advanced Search window of Zotero 9. *View → Layout* brings a pane back in that window.
- **Show an item pane beside the reader in separate windows**: Adds the item info / context pane (sections, sidenav) to standalone reader windows, like the main window’s right pane.
