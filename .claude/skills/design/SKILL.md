---
name: design
description: Weavero's user-interface design rules -- one unified Weavero design, Zotero's own design first. INVOKE it for ANY change a user can see (a new or changed button, menu, menu entry, panel, popup, column, icon, tooltip, colour, string or setting): before designing or writing code, and again before handing over, to tick its checklist in the report.
---

# Design rules for any user-interface change

Two principles; every rule after them applies one of them. Section 5's checklist goes, ticked, into
the plan's report and the hand-over.

## 0. Principles

1. **Unified.** Weavero's design is one design: the same kind of control looks and behaves the
   same everywhere in Weavero -- every funnel, every menu button, every active marker, every panel,
   every tooltip pattern. Before adding or changing a control, find Weavero's existing controls of
   the same kind and match them exactly (artwork, size, marker positions, states, popup frame,
   gestures, words); a control's kind is its role (§1.7). A new variant needs a reason stated in
   the plan. When two existing controls of the same kind differ, report it as a defect to unify;
   never copy one of them silently.
   *Why: a user learns a control once and expects it everywhere.*
2. **Zotero first.** Respect Zotero's own design as far as possible: its artwork, sizes, spacing,
   toolbar and menu patterns, wording style, light and dark theming. Weavero adds only the minimum
   identity markers needed to tell its controls from Zotero's (§2.6); everything else follows
   Zotero. A departure is listed with its reason (a measured width limit, no Zotero equivalent);
   an existing departure without a reason is flagged.
   *Why: Weavero's controls sit inside Zotero's windows, next to Zotero's own.*

## 1. Before designing

1. Find the precedents, in this order, and show them next to your candidate: Weavero's controls of
   the same kind (grep `src/` for the class, the icon constant, the CSS), Zotero's (the
   [zotero/zotero](https://github.com/zotero/zotero) source: `chrome/skin/`, `scss/`, the `.ftl`
   files, or the running UI), then other Zotero plugins' choices for the same function.
   *Why: the project's own decision outranks a neat comparison of others'.*
2. "The way Zotero does it" is a claim: name the Zotero file (scss, ftl, xhtml) that shows it. An
   open upstream pull request counts through its diff, never its title (12 Dec, zotero#5188).
   *Why: an option described from memory gets approved for something Zotero does not do.*
3. Put the control on, or right beside, what it acts on. A show/hide control costs no row of its
   own (a handle in existing padding, an edge control); a toolbar button or a distant menu entry is
   at most a second path. *Why: the user looks at the thing they want to change.*
4. One concept, one control family, one word: extend the existing feature's control before adding
   a parallel one, and give a gesture the meaning it has elsewhere (a chip click shows only,
   Alt+click hides). *Why: two controls for one concept read as two features.*
5. Nothing that works only with Weavero: a link or data a control writes still works without
   Weavero installed; any exception is put to the maintainer in the plan, before building.
   *Why: users share links and libraries with people who do not have Weavero.*
6. One design on every platform: when it breaks on one OS, make the same design work there
   rather than switching it off. *Why: consistency across windows and platforms is the intent.*
7. Same kind = same role, not the same look: a pane's view switch, a pane control (show / hide the
   pane, Home), a tool of the current view, a window tab. A pane's view switch matches Zotero's pane
   switches -- the reader sidebar's (`reader/src/common/components/sidebar/sidebar.js`,
   `role="tablist"`) and the item pane's side navigation (`elements/itemPaneSidenav.js`) -- never
   the window's text tabs (`scss/components/_tabBar.scss`). When Weavero's control and Zotero's
   control of the same role differ, Zotero's wins and the difference is listed. A request that
   puts a control of another role into a switch (a button that opens a main tab, as a tab of a
   pane) is pushed back before building, with the maintainer's earlier word on it quoted.
   *Why: a pane switch drawn with the main tabs' ring was rejected (tablock.1, 2026-12-06).*
8. A look asked from another surface: build it AND show the Zotero-first version beside it, in the
   same shot. Say what the source was drawn for (a 200-px text tab is not a 28-px icon) and any mark
   or state it adds outside §2.6 and §2.9: a departure put to the maintainer before building.
   *Why: the main tabs' ring (`tab-groups.ts`) became on 28-px icons a circle nobody else draws.*
9. Ownership map first: before changing a surface, table its controls -- control, role (§1.7),
   owner (Zotero: element id and file; Weavero: module and `wv-` id; another plugin), what it acts
   on -- from the live DOM ids, for a control seen in a screenshot too. It goes into the brief, the plan
   and the hand-over.
   *Why: the left pane's sidebar toggle was taken for Zotero's; it is Weavero's
   `wv-tb-toggle-collections-pane` (Zotero's collections toolbar: `elements/libraryView.js`).*
10. A choice among several layouts or states is drawn before it is asked: one HTML page, light and
    dark, each state numbered with a caption and what is still open (the maintainer's private
    `design-mockup` skill, where present), with two wildcard options beside the main ones.
    A rule decided on one control reaches the rest of its family only once asked, with the
    model control's picture beside each member's place (a side pane is not a toolbar).
    *Why: the left-pane layouts A-E of 2026-12-07 were decided on such a page; a popup place
    decided on one funnel and applied to every funnel was reversed 50 minutes later (16 Dec).*
11. A control that brings a network address, a setting write, an install or code it runs: `npm run
    check:atlas` must stay at grade A with no finding above low; one that cannot goes to the
    maintainer in the plan, before building. *Why: zoteroplugins.org grades every release (AGENTS.md).*
12. A new setting says in the plan who needs the other choice and why the default cannot serve them;
    a new button or column, who uses it and which existing control cannot do it. One answer serves a
    family; the maintainer's own request is an answer. Nobody named: left out, and the plan says so.
    Exempt: a whole feature's on / off switch; a trial, if the plan says what ends it. *Why: each one
    makes the others harder to find; the Extras part of Settings had reached 43 boxes (27 Nov).*

## 2. Visual identity

1. Use Zotero's artwork verbatim: `chrome://zotero/skin/{8,16,20}/universal/*.svg`, themed through
   `-moz-context-properties: fill, fill-opacity, stroke, stroke-opacity` and `fill: currentColor`,
   as Zotero's `toolbarbutton` rule does. Draw a glyph of Weavero's own only where Zotero has none,
   and never take another plugin's artwork without checking its licence.
   *Why: Zotero's icons already match the theme, the density and each other.*
2. A `chrome://` path is a claim: check the file loads in the running Zotero (`fetch`, or
   `naturalWidth > 0`); some icons sit at the skin root, not in `16/universal/`.
   *Why: a wrong path draws a broken-image square while a name check passes.*
3. Pixel-sharp: show each icon at the size it was drawn for (Zotero's 12-px drawing at 12 px, never
   a 16-px one shrunk); an SVG of Weavero's own has its viewBox equal to its rendered size and its
   edges on whole pixels. A glyph drawn for another size is REDRAWN on the shown size's grid, never
   scaled into it (1-px lines on half-pixel centres), and nothing but an outline straddles the line
   where a two-colour icon changes colour (the amber lower half). *Why: a scaled icon blurs and
   reads darker or thicker than its siblings; the 24-unit glyphs shown at 20 px in the side
   navigation put every line at 1.67 px (MJT 2026-12-20, "They look ugly").*
4. In Zotero's chrome windows build inline SVG with `wvSvgEl` (createElementNS), never innerHTML;
   inside a container that sets `stroke`, give the SVG root `stroke: none`.
   *Why: the sanitizer flattens innerHTML SVG, and an inherited stroke thickens every shape.*
5. To show a Zotero icon elsewhere, copy the icon element's classes and attributes and let Zotero's
   rules draw it; never set one `background-size` on a `.icon-css` element.
   *Why: those icons are several background layers; one value paints the hidden variants.*
6. Weavero's identity markers, the only ones it adds:
   - A Weavero funnel is Zotero's `filter.svg` with its stem amber: `WV_FUNNEL_DATA_URI` /
     `WV_FUNNEL_STEM_COLOR` in `src/modules/constants.ts` (the items-toolbar funnel overlays a
     second copy clipped to the stem). *Why: it tells Weavero's filter from Zotero's Advanced
     Search funnel.*
   - Every Bookmarks icon -- the left pane's Bookmarks tab and its locked head, the toolbar's
     Bookmarks button, its menu entry, the reader's Bookmarks tab, the bookmarks tree's heading,
     the filter's Has Bookmarks tile -- is Weavero's ribbon with its bottom half amber, the same
     amber as the funnel's stem on that surface: `wvRibbonSvg` / `wvRibbonEl` in
     `src/modules/constants.ts` (per-theme `WV_AMBER_THEMED` where the element can pass it,
     through `context-stroke` or a path style; the baked `WV_FUNNEL_STEM_COLOR` in a menu and
     in the reader page). A bookmark ENTRY's icon (a page, a position, a text) stays one
     colour. *Why: MJT 2026-12-06, "a Weavero style icon ... the bottom half in the same color
     as the bottom half of the funnel", on every Bookmarks icon.*
   - Every item-pane section Weavero adds -- References, Cited by, Item Links, Backlinks, Why
     relevant, Graphical Abstract -- has a side-navigation icon with its lower half amber: the
     section's own glyph drawn twice by `wvAmberHalfIconUri` (`src/modules/constants.ts`), cut at
     the middle of its 24-unit grid (y 12: a whole pixel at 20 px), the upper half in the
     sidenav's ink (#5a5a5a light, #c8c8c8 dark), the lower in `WV_AMBER_LIGHT` on the light icon
     and `WV_AMBER_DARK` on the dark one -- the two halves of `WV_AMBER_THEMED`, the funnel stem's
     per-theme amber (ItemPaneManager takes an `icon` and a `darkIcon`, so each data: URI bakes
     its theme's). Its tooltip names Weavero at the end, in every locale: "References (Weavero)"
     (zh-CN with full-width parentheses). The section's HEADER has the same two colours, on its
     16-px grid (cut at y 8; MJT 2026-12-24 10:03: "Why the icons in the item pane do not have the
     orange botom?" -- Zotero's own heads carry their side-navigation icon's colour too), and its
     plain name, the feature's name everywhere else (§4.5). More generally: a new icon Weavero
     puts beside Zotero's own icons of the same kind takes the amber lower half. *Why: MJT
     2026-12-10, after forum thread https://forums.zotero.org/discussion/135141 (users cannot
     tell which plugin added an icon): "I have adopted the orange bottom identity".*
   - A button that opens a menu shows ▾ after its icon, vertically centred: Zotero's
     `toolbarbutton-menu-dropmarker` in a `type="menu"` toolbarbutton; in an HTML funnel built with
     `src/lib/funnel.ts`, the dropmarker's own drawing, `8/universal/chevron-6.svg`
     (`WV_FUNNEL_ARROW_URL`). The reader's funnels (its Bookmarks tab's included) still draw the 8-px
     `.wv-rf-chev` triangle: a difference listed to unify, never copied into a new funnel.
     *Why: it says "opens a menu", as Zotero's own menu buttons do.*
   - The accent dot (6 px, `var(--color-accent)`, at the icon's top-right) means "this control's
     filter or mode is on", and nothing else. Accent is never identity: identity is amber.
     *Why: one mark, one meaning, everywhere.*
   - The green underline under a funnel means "follows the default", as on the chips.
     *Why: the same mark as the chips, so it needs no second explanation.*
   - Every lock (a locked tab, a locked section, a locked left-pane tab, their menu entries and
     badges) shows the ONE padlock: an outline -- steel-grey shackle, gold body outline and keyhole,
     no fill -- its gold per theme (dark gold in light, bright gold in dark), from one shared
     constant. Closed only: no open padlock anywhere. Zotero has no lock icon of its own.
     *Why: one mark for "locked" everywhere; bright gold vanishes on a light background at 16 px.*
   - A badge sits inside the button's box, in a corner, never over the icon's centre nor past the
     box or the toolbar's content edge, as the side navigation's pin
     (`scss/elements/_itemPaneSidenav.scss` `.pin-wrapper`). No count on a button: Zotero shows
     unread feeds as bold rows (`scss/components/_virtualized-table.scss` `.unread`), so a count
     goes into the tooltip. An error takes Zotero's own error mark (a feed's `-error` icon,
     `collectionTree.jsx`), never a new dot.
     *Why: a "999+" pill covered half an icon and ran past the toolbar's edge (tablock.1).*
7. Colours: Zotero's variables first (`--fill-secondary`, `--fill-quinary`, `--accent-*`,
   `--color-accent`, `--material-*`); Weavero's own colours from the named constants in
   `constants.ts`; a new Weavero colour becomes a named constant there, never a new literal.
   *Why: one place to change a colour, and Zotero's variables follow its theme.*
8. Light AND dark: every colour has its dark value, written the way its neighbours write it.
   *Why: users run both themes, and a check in one never shows a miss in the other.*
9. States are Zotero's, selected included: a toolbar button's hover, pressed, open and selected
   backgrounds come from Zotero's `toolbarbutton` rules; no state rule of your own on a native
   button. The current view of a switch takes the toggled fill
   (`scss/components/_toolbarbutton.scss` `&:active, &[selected]`; the reader's
   `.toolbar-button.active`, `reader/src/common/stylesheets/components/_toolbar.scss`) with
   `role="tab"` and `aria-selected` (`sidebar.js`): no ring, outline or colour of Weavero's own,
   Zotero's focus ring never removed.
   *Why: a control that lights up differently reads as foreign; tablock.1's ring was a state of
   Weavero's own.*

## 3. Layout and behaviour

1. Size like the siblings: Zotero's toolbars make a button 28 x 28 with a 20-px icon and a menu
   button 40 px wide (`scss/components/_toolbar.scss`). A narrower Weavero button is a departure
   (Principle 2) whose reason is a measured width; the items funnel's 28 px = 2 + 16 + 8 + 2.
   The funnel is Zotero's `16/universal/filter.svg` at its native 16 px in every Weavero funnel
   (§2.3; Zotero's search-box funnel shrinks it to 14 px: a stated departure); what is unified is
   the box and the centring of the icon, the stem, the ▾ and the dot.
   A funnel that goes with a search field sits at the END of that field's line and keeps the
   28-px box (`src/lib/funnel.ts` for an HTML button); the list shows ONE magnifier, which opens
   the field, ends its row and never moves. A lit funnel is never hidden: field closed and the
   filter on (or its popup open), the funnel sits right before the magnifier with its dot; field
   closed and the filter off, the magnifier alone (the collections toolbar and the bookmarks
   tools, MJT 2026-12-01).
2. The narrowest width: at the pane's minimum width (a fresh profile's) and with the longest real
   label or title, nothing Weavero adds pushes a Zotero control off its toolbar or onto a second
   line; Weavero's control yields first (shrinks, then hides its least useful part: a menu
   button's ▾ is clipped before its icon, so the funnel keeps its stem and its ▾ at every width
   where they fit).
   *Why: a toolbar that loses Zotero's own button is a broken Zotero.*
3. A line Weavero adds to an item-pane section carries `contain: inline-size`; its rows take
   Zotero's row geometry, and an item in them is drawn as the Related section draws one
   (`src-ts-ui.md`). *Why: one long line otherwise sets the pane's minimum width.*
4. State and actions per window: a control acts on its own window, never on
   `Zotero.getMainWindow()` or the focused one. *Why: each main window is its own view.*
5. Menus: Weavero's entries come after Zotero's own, each with a `wv-` id; Zotero's menubar items
   are never hidden; a menu icon sets `--menuitem-icon` and `list-style-image`; a menupopup that
   holds more than plain entries carries `nonnative="true"` (`src-ts-dom.md`, `src-ts-ui.md`).
   The plan names an entry's exact place: MenuManager appends at the END of a menubar popup
   (`menuManager.js`), so in File below Exit; `place()` (`pane.ts`) moves it elsewhere. A menu with
   several owners is tidied by `wvMenuSepTidyArm` (`src/lib/menu.ts`, guard `test/menu-separators.spec.js`).
   A spec checks an entry's place against MenuManager's `.zotero-custom-menu-group-separator`,
   never Zotero's first child (Zotero 10's collection menu starts with Sync, 11's with Open in
   New Tab; 16 Dec).
   *Why: Zotero addresses its menus by position, macOS draws menus natively, and no single owner
   sees the doubled separators (13 Dec).*
6. Popups keep their contracts (`test/popups.spec.js`, run it after touching popup code): host window
   from the anchor, a second click on the opener closes, a click outside in any window closes
   (`wvWithin`), and `-moz-window-dragging: no-drag` on what sits in a window drag area.
   A side pane's funnel popup (collections, the left pane's Bookmarks, the reader's sidebar)
   opens beside the pane, outside it, level with its button; the items funnel's opens below it;
   below only without room (16 Dec). *Why: each of these broke once; the spec is the guard; the
   list being filtered stays in sight.*
7. Settings: one `wv-block` per setting with its `data-gated-by` / `data-wv-in` (`prefs-html.md`); a
   window Weavero opens has the same window buttons as Zotero's Settings (`dialog=no`).
   *Why: Zotero's Settings search hides whole blocks; a window without them reads as broken.*
8. A pane header: one row per role.
   - Row 1, the pane's own controls (toggle, Home) and its view switch: what changes WHICH view.
     It never changes with the view: nothing there moves, resizes, appears or disappears; only the
     selected fill moves.
   - Row 2, the current view's tools: what acts IN it, the creating tools at its start, search and
     funnel at its end (Zotero's order, `elements/libraryView.js`); nothing that acts on the pane
     or on every view, and no tool placed where it reads as belonging to the button above it.
   - The two roles share one row only when all of it fits at the narrowest width, as the reader
     sidebar (the switch in `.start`, the view's search in `.end`: `sidebar.js`); otherwise two
     rows, a departure from Zotero's one-row toolbar stated with the measured widths. Weavero's
     row is its own element; Zotero's toolbar is never wrapped or reordered.
   - Groups by space; Zotero's divider between the pane controls and the switch
     (`itemPaneSidenav.js` `.divider`). Each row's first control on the content start, its last on
     the content end (`scss/components/_toolbar.scss`), measured.
   - The plan holds a table per view: row 2's tools, their owner, where the search goes.
   *Why: the left pane's header was corrected five times (5 Dec), then found "not clear" (6 Dec).*
9. Stacked parts (locked tabs, several views at once): row 1 stays one, at the top; each part has
   its head right above its list -- icon, name, that part's tools, the padlock (§2.6), the twisty,
   in the look and order of Zotero's section heads (`scss/elements/_collapsibleSection.scss`;
   Weavero's `pane-lock.ts`) -- and its tools act on that part only, never on one guessed from
   focus. *Why: with two locked parts the same search and funnel show twice; without a head per
   part nobody can tell which list a tool acts on.*
10. A customizable bar: its items are shown and hidden from the bar's own right-click menu, as
    Zotero's column picker (`itemTree.jsx` `_buildColumnPickerMenu`: checkbox entries, the item that
    must stay not listed), its groups in the side navigation's order and words (lock, then move,
    then show / hide; `itemPaneSidenav.js`, `zotero.ftl`). A setting moved there is first found
    where it lives today (its pref, its Settings block), then keeps or migrates its pref; per
    window where Zotero's equivalent is (`Zotero.Prefs.getForWindow` / `setForWindow`). Other
    plugins' items come through a registration API modelled on
    `xpcom/pluginAPI/itemPaneManager.js` `registerSection`, removed at their shutdown; never a DOM
    hook. *Why: MJT 2026-12-06: tabs added or removed "from the context menu ... including possibly
    other Zotero plugins".*
11. Centring is measured: on the rendered nodes, the centres of the box and of its icon differ by at
    most 0.5 px each way (|dx|, |dy|), numbers quoted; the same for a mark on its icon. An icon-only
    XUL `toolbarbutton` keeps Zotero's padding and hides its empty `.toolbarbutton-text`, as
    `scss/components/_clicky.scss` does; never assume that label box is 0 px. A control re-centred
    in a new box is measured in every state it lives in; a move is listed, with the spec asserts it
    breaks, before handing over (15 Dec: a 37-px cell moved it from its 8-px toolbar padding).
    *Why: tablock.1's icons sat 3-5 px off centre (`padding-inline: 0`, the empty label box).*

## 4. Words

1. Every word the user sees is a Fluent message in `src/locale/en-US/weavero.ftl`, read with
   `wvStr` (menus: `wvL10n` / MenuManager l10nID), and a new or changed message goes into every other
   folder of `src/locale/` in the same commit, with the terms Zotero's own locale files use.
   *Why: `test/l10n-locales.spec.js` and `test/l10n-code.spec.js` fail otherwise.*
2. US English, as Zotero's en-US: color, behavior, center, check / uncheck; curly apostrophes and
   quotes. *Why: Weavero's labels sit next to Zotero's.*
3. Casing as Zotero's for the same kind of control: menu entries, buttons and field labels in Title
   Case ("Use as Default"), checkbox labels, tooltips, hints and descriptions in sentence case
   ("Filter items"). Check a Zotero string of the same kind in its `.ftl` files.
   *Why: a menu mixing two casings shows which entries are the plugin's.*
4. One message per sentence, numbers and names as variables; an en-US plural selects on `[1]`,
   with an exact `[0]` where zero must read plural (`src-ts-windows.md`, Fluent).
   *Why: translators reorder sentences, and other languages' plural rules differ.*
5. One name per concept across every surface, and the name Zotero uses when it has one.
   *Why: two names for one thing read as two things.*
6. Tooltips: through Gecko's engine (`tooltiptext`, `title`) unless the surface already uses
   Weavero's dwell tip; never open or cancel the engine's tooltips by hand; a dropdown Weavero
   draws sets its anchor's `title` aside while open. A hand-drawn tip follows the house convention:
   500 ms dwell, 21 px below the pointer, back on every new dwell, and persistent while hovered
   only under `extensions.zotero.weavero.tooltipPersist`. A tooltip names the action, and when the
   control is on, what is on. *Why: one tooltip behaviour, Zotero's.*

## 5. Before handing over

1. Screenshot the new control next to its siblings and next to Weavero's existing control of the
   same kind: light and dark, normal width and the pane's narrowest, closed and open. With the
   bridge on a dev profile: `zotero_screenshot`. Without it: the verify skill's §4 probe
   (`drawSnapshot`, `ui.systemUsesDarkTheme` 0 / 1, an open menu grabbed off the screen). No shot
   possible: the spec writes its measured widths into its passed test's title (`refs-cites.spec.js`)
   and the shots line stays open. A shot script scrolls to the section's own head, never to an
   offset from a neighbour the change moves (15 Dec).
   For a surface (§3.8): one shot of it in every view, each control labelled (name, role, owner);
   someone who did not build it (another agent, given only the shot) says what each row does, and
   a row that needs explaining is restructured; each finding is first checked against the BEFORE
   shot (what was already there is listed apart). *Why: the builder cannot see an unclear structure.*
2. Check in situ, on the rendered node: `getComputedStyle` of the icon and its markers, the icon
   loaded, the centring (§3.11) and row edges (§3.8) with numbers, the widths at the narrowest
   pane. *Why: a copy or a serialisation hides what renders.*
3. Compare the shots at real size and zoomed; state every difference you kept and why.
4. Tick this checklist in the report (each line: done, or why not):
   - [ ] Matches Weavero's existing controls of the same kind (named); differences found between
         existing ones listed as defects to unify.
   - [ ] Follows Zotero's design; departures listed with their reason.
   - [ ] Precedents shown: Weavero's, Zotero's, other plugins'.
   - [ ] Sits on or beside its target; anything it writes works without Weavero.
   - [ ] Zotero's artwork, loaded, pixel-sharp at its shown size; an own SVG's viewBox = its shown
         px, every sibling icon of the family checked too (§2.3).
   - [ ] Markers by §2.6: amber stem, ▾, accent dot only for "on", the one padlock, badges in the
         box with no count, the amber lower half beside Zotero's own icons and, for a section,
         "(Weavero)" at the end of its tooltip.
   - [ ] Ownership map; kind by role; a requested look beside the Zotero-first one (§1.7-1.9).
   - [ ] Each new setting, button or column: who it is for (§1.12).
   - [ ] Structure (§3.8): one row per role, row 1 the same in every view (shots side by side),
         edges measured; stacked parts each with their head (§3.9); a customizable bar's menu,
         storage and plugin API (§3.10).
   - [ ] States from Zotero, selected and focus included (§2.9).
   - [ ] Centring measured: |dx|, |dy| <= 0.5 px for every icon and mark (§3.11).
   - [ ] Labelled shot of every view; what the stranger said (§5.1).
   - [ ] Colours from Zotero's variables or `constants.ts`; light and dark shots.
   - [ ] Narrowest-width shot: no Zotero control pushed off or wrapped.
   - [ ] Per-window; `test/popups.spec.js` run if a popup changed; a menu entry's place named (§3.5).
   - [ ] Strings in `weavero.ftl` and every `src/locale/` folder; US English; Zotero's casing.
   - [ ] Tooltip by §4.6.
   - [ ] `npm run check:atlas` on the build: grade A, no finding above low (§1.11).

## Revisit when

- Zotero changes its toolbar styling or icon set (`scss/components/_toolbar.scss` widths, the
  `chrome/skin/` layout, the dropmarker artwork): §2 and §3's sizes and paths follow.
- Zotero publishes a design system or a UI API for plugins (buttons, menus, panes; the sandboxed
  plugin work, zotero/zotero#6080): "Zotero first" then means that API.
- Zotero ships a filter of its own on a surface where Weavero has a funnel: the amber stem may no
  longer be enough to tell them apart.
- Zotero's casing or theming convention changes (a new `.ftl` style, a new dark-mode mechanism):
  §2.8 and §4.3 follow.
- Zotero gives the collections pane a view switch or a customizable toolbar, or plugins a toolbar
  API (zotero/zotero#6080): §3.8 and §3.10 follow it.
- Agents can screenshot open menus and drive trusted input themselves: §5 drops its workarounds.

Eval: [../../skill-evals/design/](../../skill-evals/design/) -- run it after editing this file.
