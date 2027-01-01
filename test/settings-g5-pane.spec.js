/* global describe, it, before, after, assert, Zotero, Services, wvT, IOUtils, PathUtils, Cc, Ci */

// The G5 Settings pane (MJT 2026-12-09 17:52, "Ok for G5"), as it is drawn and reached:
// - the sidebar selects Weavero when Settings is opened or navigated to its pane
//   (the master saw "General" still selected after a navigateToPane, 18:33);
// - two tints (Q9, MJT 18:45-18:46): green group heads, neutral sub-heading bands;
// - a group box is the aggregate of its switches: mixed when some are off;
// - the sub-groups fold (Q10, MJT 18:46, "Make those sub-level also collapsible, so that we
//   can quickly get an overview"): folded when a group opens, the band toggles, the open
//   ones remembered, a search and a deep link reach an option inside a folded one.

describe("Weavero — the G5 Settings pane", function () {
    this.timeout(90000);
    // wvT.waitFor: the budget stretches with the runner's lag (tests.md, "a loaded machine").
    const until = async (fn, ms) => !!(await wvT.waitFor(() => { try { return !!fn(); } catch (e) { return false; } }, ms));
    const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
    const BR = "extensions.zotero.weavero.";
    let pw = null;
    const restore = [];
    // The folds' remembered state: cleared for the run (folded at the first open), put back after.
    // setg5.9: and the boxes' memory (guard C), cleared for the run and put back after.
    const OPEN_PREFS = [BR + "_prefsOpenG5", BR + "_prefsOpenG11", BR + "_g5AggOn"];
    const openSaved = [];

    before(function () {
        for (const p of OPEN_PREFS) {
            openSaved.push([p, Services.prefs.prefHasUserValue(p) ? Services.prefs.getStringPref(p) : null]);
            try { Services.prefs.clearUserPref(p); } catch (e) {}
        }
    });

    after(async function () {
        for (const [k, had, v] of restore) {
            try {
                if (had) Services.prefs.setBoolPref(k, v);
                else Services.prefs.clearUserPref(k);
            } catch (e) {}
        }
        try { if (pw && !pw.closed) pw.close(); } catch (e) {}
        await until(() => !prefsOpen(), 8000);
        for (const [p, v] of openSaved) {
            try { if (v === null) Services.prefs.clearUserPref(p); else Services.prefs.setStringPref(p, v); } catch (e) {}
        }
    });

    const weaveroPaneID = (w) => [...w.Zotero_Preferences.panes.keys()].find(k => /weavero@mjthoraval/.test(k));

    it("the sidebar selects Weavero after navigateToPane and after openPreferences on an open window", async function () {
        assert.isTrue(await until(() => !prefsOpen(), 8000), "no Settings window left from an earlier spec");
        pw = Zotero.Utilities.Internal.openPreferences("zotero-prefpane-general");
        assert.isTrue(await until(() => !!(pw.Zotero_Preferences && pw.Zotero_Preferences.navigation && weaveroPaneID(pw)), 15000),
            "Weavero's pane registered in the window");
        const id = weaveroPaneID(pw);
        await pw.Zotero_Preferences.navigateToPane(id);
        assert.isTrue(await until(() => !!pw.document.querySelector(".wv-pane .wv-tophead"), 15000), "Weavero's pane rendered");
        const nav = pw.Zotero_Preferences.navigation;
        assert.equal(nav.value, id, "navigation value");
        assert.equal(nav.selectedItem && nav.selectedItem.value, id, "the selected sidebar row is Weavero's");
        // Back to General, then the path a deep link takes (Weavero's openPreferences wrap
        // reuses the open window).
        await pw.Zotero_Preferences.navigateToPane("zotero-prefpane-general");
        assert.equal(nav.selectedItem && nav.selectedItem.value, "zotero-prefpane-general");
        Zotero.Utilities.Internal.openPreferences(id);
        assert.isTrue(await until(() => nav.selectedItem && nav.selectedItem.value === id, 10000),
            "openPreferences(<Weavero's pane id>) selects Weavero in the sidebar");
    });

    // Q9, MJT 2026-12-09 18:45-18:46, "Two tints (Recommended)": a group head keeps a green
    // bar, a sub-heading a lighter neutral band; the description line stays plain.
    it("two tints: green group heads, neutral sub-heading bands, plain description lines", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        const doc = pw.document;
        // The folds bind after the pane renders: arrows clicked before then are not yet
        // theirs, and the binding folds every group again (setg5k, Zotero 10 under load:
        // no sub-group arrow yet, then every group folded for the tests after).
        assert.isTrue(await until(() => !!doc.querySelector(".wv-pane[data-wv-fold-ready]"), 15000), "the folds bound");
        const transparent = (el) => {
            const cs = pw.getComputedStyle(el);
            return cs.backgroundImage === "none" && /^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor);
        };
        // Open every group: a folded group's sub-headings have no layout.
        for (const g of doc.querySelectorAll(".wv-pane .wv-g5.wv-collapsed .wv-collapse-arrow")) { try { g.click(); } catch (e) {} }
        const groupsState = () => [...doc.querySelectorAll(".wv-pane .wv-g5")].map(g => g.id + (g.classList.contains("wv-collapsed") ? " folded" : " open")).join(", ");
        assert.notInclude(groupsState(), "folded", "every group opened by its arrow: " + groupsState() + "; open pref " + Services.prefs.getStringPref(BR + "_prefsOpenG5", ""));
        const heads = [...doc.querySelectorAll(".wv-pane .wv-g5 > .wv-tophead")];
        assert.equal(heads.length, 5, "five G5 heads");
        const green = pw.getComputedStyle(heads[0]).backgroundColor;
        assert.match(green, /^rgba\(56, 161, 96, 0\.2\d*\)$/, "a group head's green bar: " + green);
        for (const h of heads) {
            assert.equal(pw.getComputedStyle(h).backgroundColor, green, "every group head green: " + h.parentElement.id);
            const lab = h.querySelector(".wv-g5-agg .checkbox-label") || h.querySelector(".wv-g5-agg");
            assert.equal(pw.getComputedStyle(lab).fontWeight, "600", "the group name is bold");
        }
        // The pane's text size: 13 px on Windows, 14 px on Linux (sdt-build-stats: every sub-heading one style).
        const paneSize = pw.getComputedStyle(doc.querySelector(".wv-pane")).fontSize;
        // Level 2: the G5 sub-groups' bands, one neutral fill (master 19:01: the band for these only).
        const subs = [...doc.querySelectorAll(".wv-pane .wv-g11 > label")];
        assert.equal(subs.length, 32, "the G5 sub-headings, Connections and Suggested the last one added (betaon357)");
        const band = pw.getComputedStyle(subs[0]).backgroundColor;
        assert.isFalse(transparent(subs[0]), "a sub-group has a band: " + band);
        assert.notEqual(band, green, "the band is not the group's green");
        for (const s of subs) {
            const name = (s.textContent || "").trim().slice(0, 40);
            assert.equal(pw.getComputedStyle(s).backgroundColor, band, "every sub-group the same band: " + name);
            const h2 = s.querySelector("h2");
            assert.deepEqual([pw.getComputedStyle(h2).fontSize, pw.getComputedStyle(h2).fontWeight], [paneSize, "600"], "the sub-heading at the pane's size: " + name);
        }
        // One line, the arrow beside the title: Zotero's own `margin-top: 2em !important` on
        // pane headings stood the setg5.3 bands 51 px tall, the title under the arrow.
        const g11 = doc.querySelector('.wv-pane .wv-g11[data-wv-head="g11-annreader"] > label');
        const r = g11.getBoundingClientRect(), pr = g11.parentElement.getBoundingClientRect();
        assert.isAbove(r.height, 0, "the Reading group is open: its first band has a box");
        assert.isAtLeast(r.width, pr.width - 2, "the band spans the width: " + r.width + " of " + pr.width);
        // g5cf.3 (MJT 2026-12-10 09:16, "A: box on every switch"): every band holds a box or its
        // empty slot, so one height for all (36 px measured on Windows, Z10 and Z11).
        assert.isTrue(r.height >= 26 && r.height <= 38, "the band is one line: " + r.height + " px");
        const hs = subs.map(s => s.getBoundingClientRect().height).filter(h => h > 0);
        assert.isBelow(Math.max(...hs) - Math.min(...hs), 0.5, "every open band one height: " + Math.min(...hs) + " to " + Math.max(...hs) + " px");
        const ar = g11.querySelector(".wv-collapse-arrow").getBoundingClientRect(), hr = g11.querySelector("h2").getBoundingClientRect();
        assert.isBelow(Math.abs((ar.top + ar.bottom) / 2 - (hr.top + hr.bottom) / 2), 4, "the arrow beside the title, not above it");
        assert.isBelow(ar.right, hr.left + 1, "the arrow before the title");
        // Level 3: the heads inside a sub-group (Undo, Reader Outline, the Feeds and People
        // heads) are plain bold text at the feature rows' left edge, no band, no fold.
        const third = [...doc.querySelectorAll(".wv-pane .wv-subsec:not(.wv-g11) > label, .wv-pane .wv-subhead")];
        assert.isAbove(third.length, 2, "the third-level heads");
        for (const t of third) {
            const name = (t.textContent || "").trim().slice(0, 40);
            assert.isTrue(transparent(t), "no band on a third-level head: " + name + " " + pw.getComputedStyle(t).backgroundColor);
            assert.isNull(t.querySelector(".wv-collapse-arrow"), "no fold on it: " + name);
            const h2 = t.querySelector("h2");
            if (h2) assert.deepEqual([pw.getComputedStyle(h2).fontSize, pw.getComputedStyle(h2).fontWeight], [paneSize, "600"], "plain bold at the pane's size: " + name);
        }
        const undo = third.find(t => /undo/i.test(t.textContent || ""));
        const undoRow = undo && undo.parentElement.querySelector("checkbox");
        if (undo && undoRow && undo.getBoundingClientRect().width > 0) {
            assert.isBelow(Math.abs(undo.querySelector("h2").getBoundingClientRect().left - undoRow.getBoundingClientRect().left), 2, "Undo's head at its row's left edge");
        }
        for (const c of doc.querySelectorAll(".wv-pane .wv-g5 > .wv-master-card")) {
            const cs = pw.getComputedStyle(c);
            assert.isTrue(transparent(c), "the description line stays plain: " + cs.backgroundColor);
            assert.equal(cs.borderInlineStartWidth, "0px", "no coloured bar on it");
        }
    });

    it("a group box is mixed when one of its switches is off, whole again when it is back", async function () {
        assert.ok(pw && !pw.closed, "Settings open (first test)");
        const box = pw.document.querySelector("#wv-g5-reading .wv-g5-agg");
        assert.ok(box, "the Reading box");
        const keys = (box.getAttribute("data-wv-switches") || "").split(/\s+/).filter(Boolean);
        assert.isAbove(keys.length, 1, "Reading has several switches");
        for (const k of keys) {
            const p = BR + k;
            const had = Services.prefs.prefHasUserValue(p);
            restore.push([p, had, had ? Services.prefs.getBoolPref(p) : true]);
            Services.prefs.setBoolPref(p, true);
        }
        assert.isTrue(await until(() => box.checked && !box.classList.contains("wv-g5-mixed"), 5000), "all on: ticked, not mixed");
        Services.prefs.setBoolPref(BR + keys[0], false);
        assert.isTrue(await until(() => box.checked && box.classList.contains("wv-g5-mixed"), 5000), "one off: mixed");
        Services.prefs.setBoolPref(BR + keys[0], true);
        assert.isTrue(await until(() => box.checked && !box.classList.contains("wv-g5-mixed"), 5000), "back on: whole");
    });

    // ---- Q10: the sub-groups fold --------------------------------------------------
    // Shown = neither it nor any ancestor up to the pane's section is display: none (a fold
    // hides a block, not the checkbox inside it).
    const shown = (el) => {
        if (!el) return false;
        for (let n = el; n && !(n.classList && n.classList.contains("main-section")); n = n.parentElement) {
            if (pw.getComputedStyle(n).display === "none") return false;
        }
        return true;
    };
    const why = (el) => el ? el.localName + "." + el.className + " display " + pw.getComputedStyle(el).display : "none";
    const sub = (key) => pw.document.querySelector('.wv-pane .wv-g11[data-wv-head="' + key + '"]');
    const blocks = (key) => [...pw.document.querySelectorAll('.wv-pane .wv-block[data-wv-in~="' + key + '"]')];
    const openSet = () => { try { return Services.prefs.getStringPref(BR + "_prefsOpenG11").split(",").filter(Boolean); } catch (e) { return []; } };
    const group = (id) => pw.document.getElementById(id);
    const openGroup = (id) => { const g = group(id); if (g.classList.contains("wv-collapsed")) g.querySelector(".wv-tophead .wv-collapse-arrow").click(); };
    const foldGroup = (id) => { const g = group(id); if (!g.classList.contains("wv-collapsed")) g.querySelector(".wv-tophead .wv-collapse-arrow").click(); };
    const foldSub = (key) => { const s = sub(key); if (!s.classList.contains("wv-sub-collapsed")) s.querySelector(":scope > label").click(); };

    it("sub-groups: folded when their group opens, the band toggles them, the open ones remembered", async function () {
        assert.ok(pw && !pw.closed, "Settings open (first test)");
        const heads = [...pw.document.querySelectorAll(".wv-pane .wv-g11[data-wv-head]")];
        assert.equal(heads.length, 32, "the sub-groups");
        // The previous tests opened every group: each sub-heading shows, folded, with its arrow.
        const open = heads.filter(h => !h.classList.contains("wv-sub-collapsed")).map(h => h.getAttribute("data-wv-head"));
        assert.deepEqual(open, [], "every sub-group folded at the first open");
        for (const h of heads) {
            assert.isTrue(shown(h), "the sub-heading shows in its open group: " + h.getAttribute("data-wv-head") + " -- " + why(h)
                + "; groups: " + [...pw.document.querySelectorAll(".wv-pane .wv-g5")].map(g => g.id + (g.classList.contains("wv-collapsed") ? " folded" : " open")).join(", "));
            assert.ok(h.querySelector(":scope > label > .wv-collapse-arrow"), "its arrow in the band");
            const hidden = blocks(h.getAttribute("data-wv-head")).filter(b => shown(b)).length;
            assert.equal(hidden, 0, "none of its blocks shows: " + h.getAttribute("data-wv-head"));
        }
        // The band is the click target.
        const key = "g11-annreader";
        const s = sub(key);
        assert.isAbove(blocks(key).length, 1, "Annotations in the Reader has blocks");
        s.querySelector(":scope > label").click();
        assert.isFalse(s.classList.contains("wv-sub-collapsed"), "opened by a click on its band");
        assert.equal(s.querySelector(".wv-collapse-arrow").getAttribute("aria-expanded"), "true");
        assert.deepEqual(blocks(key).filter(b => !shown(b)).map(b => b.className), [], "its blocks show");
        assert.include(openSet(), key, "remembered open");
        assert.isFalse(blocks("g11-annpane").some(b => shown(b)), "the next sub-group stays folded");
        // The group's fold and the sub-group's are independent.
        foldGroup("wv-g5-reading");
        assert.isFalse(shown(s), "the group folded hides the sub-heading");
        assert.isFalse(blocks(key).some(b => shown(b)), "and its blocks");
        openGroup("wv-g5-reading");
        assert.isTrue(blocks(key).every(b => shown(b)), "the group opened again: the sub-group still open");
        // Keyboard on the arrow.
        const arrow = s.querySelector(".wv-collapse-arrow");
        arrow.dispatchEvent(new pw.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
        assert.isTrue(s.classList.contains("wv-sub-collapsed"), "Enter on the arrow folds it");
        assert.notInclude(openSet(), key, "remembered folded");
        // Remembered across a reopen: g11-links open, the rest folded.
        sub("g11-links").querySelector(":scope > label").click();
        assert.include(openSet(), "g11-links");
        pw.close();
        assert.isTrue(await until(() => !prefsOpen(), 8000), "Settings closed");
        pw = Zotero.Utilities.Internal.openPreferences("zotero-prefpane-general");
        assert.isTrue(await until(() => !!(pw.Zotero_Preferences && pw.Zotero_Preferences.navigation && weaveroPaneID(pw)), 15000), "reopened");
        await pw.Zotero_Preferences.navigateToPane(weaveroPaneID(pw));
        assert.isTrue(await until(() => !!pw.document.querySelector(".wv-pane[data-wv-fold-ready]"), 15000), "the folds bound");
        assert.isFalse(sub("g11-links").classList.contains("wv-sub-collapsed"), "g11-links open again");
        assert.isTrue(sub("g11-annreader").classList.contains("wv-sub-collapsed"), "g11-annreader folded again");
    });

    it("a search reaches an option inside a folded sub-group of a folded group, with its heads", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        const key = "g11-annreader";
        foldSub(key);
        foldGroup("wv-g5-reading");
        const b = blocks(key).find(x => x.querySelector("checkbox[label]"));
        assert.ok(b, "a block with a labelled checkbox under " + key);
        assert.isFalse(shown(b), "fixture: the option is folded away");
        const term = b.querySelector("checkbox[label]").getAttribute("label");
        const sf = pw.document.getElementById("prefs-search");
        try {
            sf.value = term;
            sf.dispatchEvent(new pw.Event("input", { bubbles: true }));
            await pw.Zotero_Preferences._search(term);
            assert.isTrue(await until(() => shown(b), 10000), "the option shows: " + term);
            assert.isTrue(shown(sub(key)), "its sub-heading shows");
            assert.isTrue(shown(group("wv-g5-reading")), "its group head shows");
        }
        finally {
            sf.value = "";
            sf.dispatchEvent(new pw.Event("input", { bubbles: true }));
            await pw.Zotero_Preferences._search("");
        }
        assert.isTrue(await until(() => !shown(b), 5000), "the search cleared: folded again");
    });

    it("the old name of Citing Papers, \"Cited by\", still finds its switch, which no longer shows it", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        const cb = pw.document.querySelector('checkbox[preference="extensions.zotero.weavero.referencesCitedBy"]');
        assert.notMatch(cb.getAttribute("label"), /cited by/i, "its label");
        const b = cb.closest(".wv-block"), other = blocks("g11-annreader").find(x => x.querySelector("checkbox[label]"));
        const sf = pw.document.getElementById("prefs-search");
        // The box's own input event too: Weavero unfolds its groups on it (bindSearchExpand).
        const search = async (term) => {
            sf.value = term;
            sf.dispatchEvent(new pw.Event("input", { bubbles: true }));
            await pw.Zotero_Preferences._search(term);
        };
        try {
            for (const term of ["cited by", "Cited By"]) {
                await search(term);
                assert.isTrue(await until(() => shown(b), 10000), "the switch shows: " + term);
                assert.isTrue(shown(sub("g11-citedby")), "its heading too");
                assert.isFalse(shown(other), "an option without these words does not");
                assert.ok(cb.closest(".search-tooltip-parent"), "Zotero's search bubble points at it");
            }
        }
        finally { await search(""); }
        assert.isNull(cb.closest(".search-tooltip-parent"), "the search cleared: the bubble gone");
    });

    it("a deep link (openPreferences with scrollTo) opens the group AND the sub-group around its target", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        const key = "g11-annreader";
        foldSub(key);
        foldGroup("wv-g5-reading");
        const cb = blocks(key).map(x => x.querySelector("checkbox[preference]")).find(Boolean);
        assert.ok(cb, "a setting under " + key);
        const sel = 'checkbox[preference="' + cb.getAttribute("preference") + '"]';
        assert.equal(pw.document.querySelector(sel), cb, "the selector names that setting");
        assert.isFalse(shown(cb), "fixture: folded away");
        await pw.Zotero_Preferences.navigateToPane("zotero-prefpane-general");
        Zotero.Utilities.Internal.openPreferences(weaveroPaneID(pw), { scrollTo: sel });
        assert.isTrue(await until(() => shown(cb), 10000), "the setting shows");
        assert.isFalse(group("wv-g5-reading").classList.contains("wv-collapsed"), "its group opened");
        assert.isFalse(sub(key).classList.contains("wv-sub-collapsed"), "its sub-group opened");
        assert.include(openSet(), key, "the sub-group remembered open");
        const r = cb.getBoundingClientRect(), view = pw.document.getElementById("prefs-content") || pw.document.documentElement;
        const vr = view.getBoundingClientRect();
        assert.isTrue(r.bottom > vr.top && r.top < vr.bottom, "scrolled into view: " + Math.round(r.top) + " in " + Math.round(vr.top) + ".." + Math.round(vr.bottom));
    });

    // ---- setg5.7: the whole bar folds; only the box switches; the levels' indent --------
    // MJT 2026-12-09 21:02 (his screenshot pointed at the empty right part of a group bar and
    // of a sub-group band): "A click anywhere on the line should toggle that section". The
    // presses go through the window's hit test (windowUtils.sendMouseEvent), as a real click
    // does: an element's own click() would reach it whatever lies on top.
    const press = (x, y) => {
        // A trusted press where windowUtils still has sendMouseEvent; one Zotero leg has only the native
        // one (setg57a / setg57b, 9 Dec; dev-window-user-select.spec.js). There the press goes to the
        // element the window's hit test finds at the point -- the target a real press gets.
        const u = pw.windowUtils;
        if (u && typeof u.sendMouseEvent === "function") {
            u.sendMouseEvent("mousedown", x, y, 0, 1, 0);
            u.sendMouseEvent("mouseup", x, y, 0, 1, 0);
            return;
        }
        const t = pw.document.elementFromPoint(x, y);
        if (!t) throw new Error("nothing at " + x + "," + y);
        const o = { bubbles: true, cancelable: true, composed: true, button: 0, detail: 1, clientX: x, clientY: y, view: pw };
        for (const type of ["mousedown", "mouseup", "click"]) t.dispatchEvent(new pw.MouseEvent(type, o));
    };
    const mid = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; };
    const hit = (x, y) => { const e = pw.document.elementFromPoint(x, y); return e ? e.localName + "." + (e.className || "") : "nothing"; };

    it("a click anywhere on a group bar or a sub-group band folds it; the box switches, the name folds", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        const doc = pw.document;
        const g = doc.getElementById("wv-g5-reading");
        const head = g.querySelector(".wv-tophead");
        const box = head.querySelector(".wv-g5-agg");
        if (g.classList.contains("wv-collapsed")) head.querySelector(".wv-collapse-arrow").click();
        head.scrollIntoView({ block: "center" });
        await wvT.sleep(50);
        const folded = () => g.classList.contains("wv-collapsed");
        // The bar's right end, where nothing is drawn (the group's checkbox element stretches
        // there: before setg5.7 a press there reached it).
        let r = head.getBoundingClientRect();
        let [x, y] = [Math.round(r.right - 20), Math.round(r.top + r.height / 2)];
        assert.isTrue(head.contains(doc.elementFromPoint(x, y)), "the bar's right part is the bar: " + hit(x, y));
        press(x, y);
        assert.isTrue(folded(), "a click on the bar's empty right part folds the group");
        assert.equal(head.getAttribute("aria-expanded"), "false", "the bar says folded");
        press(x, y);
        assert.isFalse(folded(), "a second click opens it");
        assert.equal(head.getAttribute("aria-expanded"), "true");
        // The name (the checkbox's label) folds and leaves the switch alone.
        const was = box.checked;
        [x, y] = mid(box.querySelector(".checkbox-label") || box);
        press(x, y);
        assert.isTrue(folded(), "a click on the group's name folds it (" + hit(x, y) + ")");
        assert.equal(box.checked, was, "and leaves the group's switch as it was");
        press(x, y);
        assert.isFalse(folded(), "the name again: open");
        // The box switches and never folds (the previous test left every switch on).
        const keys = (box.getAttribute("data-wv-switches") || "").split(/\s+/).filter(Boolean);
        assert.isTrue(box.checked, "fixture: the Reading switches on");
        [x, y] = mid(box.querySelector(".checkbox-check"));
        assert.isTrue(!!doc.elementFromPoint(x, y) && !!doc.elementFromPoint(x, y).closest(".checkbox-check"), "the box is under the point: " + hit(x, y));
        press(x, y);
        assert.isTrue(await until(() => !box.checked, 5000), "a click on the box turns the group off");
        assert.isFalse(folded(), "and does not fold it");
        assert.isFalse(keys.some(k => Services.prefs.getBoolPref(BR + k, true)), "every Reading switch off");
        press(x, y);
        assert.isTrue(await until(() => box.checked && keys.every(k => Services.prefs.getBoolPref(BR + k, false)), 5000), "the box again: every switch back on");
        assert.isFalse(folded(), "still open");
        // A sub-group band: its empty right part.
        const s = sub("g11-annreader");
        const band = s.querySelector(":scope > label");
        const subFolded = () => s.classList.contains("wv-sub-collapsed");
        const before = subFolded();
        band.scrollIntoView({ block: "center" });
        await wvT.sleep(50);
        r = band.getBoundingClientRect();
        [x, y] = [Math.round(r.right - 20), Math.round(r.top + r.height / 2)];
        assert.isTrue(band.contains(doc.elementFromPoint(x, y)), "the band's right part is the band: " + hit(x, y));
        press(x, y);
        assert.notEqual(subFolded(), before, "a click on the band's empty right part toggles the sub-group");
        assert.equal(band.getAttribute("aria-expanded"), String(!subFolded()), "the band says so");
        press(x, y);
        assert.equal(subFolded(), before, "a second click puts it back");
        const tick = band.querySelector(":scope > checkbox.wv-g11-agg");
        assert.ok(tick, "this band has its tick (setg5.9)");
        assert.isTrue(tick.checked, "the presses on the band left its tick as it was (every Reading switch on)");
    });

    it("Enter and Space on a focused bar or band toggle it; Space on the box stays the box's", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        const doc = pw.document;
        const g = doc.getElementById("wv-g5-reading");
        const head = g.querySelector(".wv-tophead");
        assert.equal(head.getAttribute("role"), "button");
        assert.equal(head.getAttribute("tabindex"), "0", "the bar takes the focus, as Zotero's section head");
        const key = (el, k) => el.dispatchEvent(new pw.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
        const folded = () => g.classList.contains("wv-collapsed");
        const start = folded();
        head.focus();
        key(head, "Enter");
        assert.notEqual(folded(), start, "Enter on the bar toggles");
        key(head, " ");
        assert.equal(folded(), start, "Space on the bar toggles back");
        key(head.querySelector(".wv-g5-agg"), " ");
        assert.equal(folded(), start, "a key on the box inside the bar never folds");
        if (folded()) head.querySelector(".wv-collapse-arrow").click();
        const s = sub("g11-notes");
        const band = s.querySelector(":scope > label");
        assert.equal(band.getAttribute("tabindex"), "0", "the band takes the focus");
        const b0 = s.classList.contains("wv-sub-collapsed");
        band.focus();
        key(band, "Enter");
        assert.notEqual(s.classList.contains("wv-sub-collapsed"), b0, "Enter on the band toggles");
        key(band, " ");
        assert.equal(s.classList.contains("wv-sub-collapsed"), b0, "Space on the band toggles back");
    });

    // ---- setg5.9: the sub-group ticks (MJT 2026-12-10 03:46, "Also add ticks to activate or
    // disable the sub-sections at once") and the guard on them and the group boxes (MJT 03:53,
    // "C alone", DEC-30): an untick remembers what was on, a re-tick brings exactly that back.
    const MEM = BR + "_g5AggOn";
    const mem = () => { try { return JSON.parse(Services.prefs.getStringPref(MEM, "") || "{}"); } catch (e) { return {}; } };
    const RD = ["enableOutlineTextHighlight", "outlineOptions", "enableAnnSort", "enableReaderAnnFilter", "enableAnnPaneFilter",
        "annSelectorHandle", "readerCtrlF", "enableAnnotationAddedBy", "enableAddedByColors", "noteOutline", "noteFolding", "noteLinkCitations"];
    const AR = ["enableAnnSort", "enableReaderAnnFilter", "enableAnnotationAddedBy", "enableAddedByColors"];   // Annotations in the Reader
    const on = (k) => Services.prefs.getBoolPref(BR + k, true);
    const setAll = (keys, v) => {
        for (const k of keys) {
            if (!restore.some(r => r[0] === BR + k)) {
                const had = Services.prefs.prefHasUserValue(BR + k);
                restore.push([BR + k, had, had ? Services.prefs.getBoolPref(BR + k) : true]);
            }
            Services.prefs.setBoolPref(BR + k, typeof v === "function" ? v(k) : v);
        }
    };
    const tickOf = (key) => { const s = sub(key); return s && s.querySelector(":scope > label > checkbox.wv-g11-agg"); };
    const groupBox = () => pw.document.querySelector("#wv-g5-reading .wv-g5-agg");
    const state = (cb) => !cb.checked ? "off" : cb.classList.contains("wv-g5-mixed") ? "mixed" : "on";
    const openAll = () => {
        openGroup("wv-g5-reading");
        for (const k of ["g11-annreader", "g11-annpane", "g11-outline", "g11-notes"]) { const s = sub(k); if (s.classList.contains("wv-sub-collapsed")) s.querySelector(":scope > label").click(); }
    };
    const clickBox = async (cb) => {
        cb.scrollIntoView({ block: "center" });
        await wvT.sleep(50);
        const [x, y] = mid(cb.querySelector(".checkbox-check"));
        const at = pw.document.elementFromPoint(x, y);
        assert.isTrue(!!at && !!at.closest(".checkbox-check"), "the box is under the point: " + hit(x, y));
        press(x, y);
    };
    const mix = (keys) => keys.filter(on).join(" ");

    it("sub-group ticks: on the band's line where two or more switches, ticked / mixed / empty, the group agreeing", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        const doc = pw.document;
        const withTick = [...doc.querySelectorAll(".wv-pane .wv-g11")].filter(s => s.querySelector(":scope > label > checkbox.wv-g11-agg")).map(s => s.getAttribute("data-wv-head"));
        // g5cf.3 (MJT 2026-12-10 09:16, "A: box on every switch"): a tick wherever the band holds
        // one of its group's switches or more; with one, the tick is that switch.
        assert.deepEqual(withTick, ["g11-annreader", "g11-annpane", "g11-outline", "g11-readerkeys", "g11-notes", "g11-links", "g11-linknav", "g11-related",
            "g11-files", "g11-references", "g11-citedby", "g11-connections", "g11-itemslist", "g11-filters", "g11-columns", "g11-merge", "g11-panelayout", "g11-colltree",
            "g11-bookmarks", "g11-bmlayouts", "g11-tabsmenu", "g11-tabbar", "g11-splitsessions", "g11-taskbar", "g11-wintitles", "g11-mainwin"],
            "a tick where one switch or more");
        // The feature bands keep their own switch; the bands with no switch an empty slot.
        const own = [...doc.querySelectorAll(".wv-pane .wv-g11")].filter(s => s.querySelector(":scope > label > checkbox[preference]")).map(s => s.getAttribute("data-wv-head"));
        assert.deepEqual(own, ["g11-copylinks", "g11-feeds", "g11-researchers"], "the feature's own switch");
        const slots = [...doc.querySelectorAll(".wv-pane .wv-g11")].filter(s => s.querySelector(":scope > label > checkbox.wv-g11-slot")).map(s => s.getAttribute("data-wv-head"));
        // g5cf.4: Structure Data's slot is its build option's box where Zotero has the API
        // (sdt-build.spec.js checks that box).
        const wv = Zotero.Weavero && Zotero.Weavero.plugin;
        const sdtApi = !!(wv && typeof wv._wvSbApi === "function" && wv._wvSbApi());
        const sdtBox = [...doc.querySelectorAll('.wv-pane .wv-g11[data-wv-head="g11-sdtdata"] > label > checkbox.wv-g11-sdt')];
        assert.equal(sdtBox.length, sdtApi ? 1 : 0, "Structure Data's build box where the API is (" + sdtApi + ")");
        assert.deepEqual(slots, (sdtApi ? [] : ["g11-sdtdata"]).concat(["g11-peoplenames", "g11-sources"]), "an empty slot where no switch");
        assert.equal(withTick.length + own.length + slots.length + sdtBox.length, 32);   // Connections and Suggested (betaon357)
        for (const s of doc.querySelectorAll(".wv-pane .wv-g11 > label")) {
            assert.equal(s.querySelectorAll(":scope > checkbox").length, 1, "one box or slot per band: " + s.parentElement.getAttribute("data-wv-head"));
        }
        for (const k of slots) {
            const sl = sub(k).querySelector(":scope > label > checkbox.wv-g11-slot");
            assert.equal(pw.getComputedStyle(sl).visibility, "hidden", "the slot is empty: " + k);
            assert.equal(sl.getAttribute("aria-hidden"), "true", "and out of the accessibility tree: " + k);
        }
        // g5cf.5 (MJT 2026-12-10 09:38, "Move to Library -> Filters"): Collapse Advanced Search sits
        // in Library -> Filters, ungated, and that band's box counts it (it was shown in Tabs Menu,
        // another group's band, and counted by no band box).
        const CAQ = "collapseAdvancedToQuickSearch";
        const caqCb = doc.querySelector('checkbox[preference="extensions.zotero.weavero.' + CAQ + '"]');
        const caqBlock = caqCb && caqCb.closest(".wv-block");
        assert.deepEqual(caqBlock && caqBlock.getAttribute("data-wv-in").split(/\s+/), ["g5-library", "g11-filters"], "in Library -> Filters");
        assert.isFalse(!!(caqBlock && caqBlock.closest("[data-gated-by]")), "no master greys it");
        const libKeys = String(doc.querySelector("#wv-g5-library .wv-g5-agg").getAttribute("data-wv-switches")).split(/\s+/);
        assert.include(libKeys, CAQ, "still one of Library's switches");
        const filtKeys = [...doc.querySelectorAll('.wv-pane .wv-block[data-wv-in~="g11-filters"] checkbox[preference]')]
            .map(c => c.getAttribute("preference").replace("extensions.zotero.weavero.", "")).filter(k => libKeys.includes(k));
        assert.include(filtKeys, CAQ, "a Filters switch");
        const ft = tickOf("g11-filters");
        openGroup("wv-g5-library");
        setAll(filtKeys, true);
        assert.isTrue(await until(() => state(ft) === "on", 5000), "every Filters switch on: its box ticked, " + state(ft));
        setAll([CAQ], false);
        assert.isTrue(await until(() => state(ft) === "mixed", 5000), "Collapse Advanced Search off: the Filters box mixed, " + state(ft));
        setAll([CAQ], true);
        assert.isTrue(await until(() => state(ft) === "on", 5000), "and on again, " + state(ft));
        // A one-switch tick is that switch: Tabs Menu's box and tabsMenu go together.
        const tm = tickOf("g11-tabsmenu");
        const tmPref = BR + "tabsMenu";
        const tmHad = Services.prefs.prefHasUserValue(tmPref);
        restore.push([tmPref, tmHad, tmHad ? Services.prefs.getBoolPref(tmPref) : true]);
        openGroup("wv-g5-tabswin");
        Services.prefs.setBoolPref(tmPref, true);
        assert.isTrue(await until(() => state(tm) === "on", 5000), "tabsMenu on: its band's box ticked, " + state(tm));
        Services.prefs.setBoolPref(tmPref, false);
        assert.isTrue(await until(() => state(tm) === "off", 5000), "tabsMenu off: the box empty, never mixed, " + state(tm));
        await clickBox(tm);
        assert.isTrue(await until(() => Services.prefs.getBoolPref(tmPref, false), 5000), "the box turns tabsMenu on");
        await clickBox(tm);
        assert.isTrue(await until(() => !Services.prefs.getBoolPref(tmPref, true), 5000), "and off");
        Services.prefs.setBoolPref(tmPref, true);
        for (const k of withTick) {
            const t = tickOf(k);
            assert.equal(t.getAttribute("native"), "true", "Zotero's checkbox: " + k);
            assert.ok(t.getAttribute("aria-labelledby") && doc.getElementById(t.getAttribute("aria-labelledby")), "named by its band's title: " + k);
        }
        openAll();
        setAll(RD, true);
        const t = tickOf("g11-annreader"), g = groupBox();
        assert.isTrue(await until(() => state(t) === "on" && state(g) === "on", 5000), "all on: the tick and the group ticked");
        setAll([AR[0]], false);
        assert.isTrue(await until(() => state(t) === "mixed" && state(g) === "mixed", 5000), "one off: the tick mixed, the group mixed");
        setAll(AR, false);
        assert.isTrue(await until(() => state(t) === "off" && state(g) === "mixed", 5000), "the sub-group off: its tick empty, the group mixed (its sub-groups differ)");
        assert.equal(state(tickOf("g11-notes")), "on", "the other sub-groups as they are");
        setAll(RD, false);
        assert.isTrue(await until(() => state(t) === "off" && state(g) === "off", 5000), "all off: empty everywhere");
        setAll(RD, true);
        assert.isTrue(await until(() => state(t) === "on" && state(g) === "on", 5000), "back on");
        // The tick adds no line: its band as tall as a band without one, one line.
        const bt = sub("g11-annreader").querySelector(":scope > label").getBoundingClientRect().height;
        const bn = sub("g11-readerkeys").querySelector(":scope > label").getBoundingClientRect().height;
        assert.isBelow(Math.abs(bt - bn), 1, "a band with a tick " + bt + " px, without " + bn + " px");
        const tr = t.getBoundingClientRect(), hr = sub("g11-annreader").querySelector("h2").getBoundingClientRect();
        assert.isBelow(Math.abs((tr.top + tr.bottom) / 2 - (hr.top + hr.bottom) / 2), 4, "the tick on the name's line");
        assert.isBelow(tr.right, hr.left + 1, "before the name, as the group's box");
    });

    it("C: unticking remembers the mix and re-ticking brings it back, for a sub-group and for a group", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        openAll();
        Services.prefs.clearUserPref(MEM);
        // A sub-group: all on but one.
        setAll(RD, true);
        setAll([AR[1]], false);
        const t = tickOf("g11-annreader");
        assert.isTrue(await until(() => state(t) === "mixed", 5000), "fixture: mixed");
        await clickBox(t);
        assert.isTrue(await until(() => AR.every(k => !on(k)), 5000), "untick: all off");
        assert.deepEqual(mem()["g11-annreader"], AR.filter(k => k !== AR[1]), "remembered: those that were on");
        assert.isTrue(RD.filter(k => !AR.includes(k)).every(on), "the rest of the group untouched");
        await clickBox(t);
        assert.isTrue(await until(() => mix(AR) === AR.filter(k => k !== AR[1]).join(" "), 5000), "re-tick: exactly those back, " + mix(AR));
        assert.notProperty(mem(), "g11-annreader", "the memory used");
        // The group: 6 of 12 on.
        const six = RD.filter((_k, i) => i % 2 === 0);
        setAll(RD, (k) => six.includes(k));
        const g = groupBox();
        assert.isTrue(await until(() => state(g) === "mixed", 5000), "fixture: the group mixed");
        await clickBox(g);
        assert.isTrue(await until(() => RD.every(k => !on(k)), 5000), "group untick: all off");
        assert.deepEqual([...mem()["g5-reading"]].sort(), [...six].sort(), "remembered the group's 6");
        await clickBox(g);
        assert.isTrue(await until(() => mix(RD) === six.join(" "), 5000), "group re-tick: exactly the 6 back, " + mix(RD));
        assert.deepEqual(mem(), {}, "nothing left remembered");
    });

    it("C: a group unticked, then one of its sub-groups ticked again: that sub-group's mix comes back", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        openAll();
        Services.prefs.clearUserPref(MEM);
        setAll(RD, true);
        setAll([AR[1]], false);
        const g = groupBox(), t = tickOf("g11-annreader");
        assert.isTrue(await until(() => state(g) === "mixed", 5000), "fixture");
        await clickBox(g);
        assert.isTrue(await until(() => RD.every(k => !on(k)), 5000), "group untick: all off");
        await clickBox(t);
        assert.isTrue(await until(() => mix(AR) === AR.filter(k => k !== AR[1]).join(" "), 5000), "the sub-group's mix back: " + mix(AR));
        assert.isTrue(RD.filter(k => !AR.includes(k)).every(k => !on(k)), "the rest of the group still off");
        assert.equal(state(g), "mixed", "the group mixed");
        await clickBox(g);   // untick again (mixed = ticked): a new memory
        await clickBox(g);
        assert.isTrue(await until(() => mix(RD) === AR.filter(k => k !== AR[1]).join(" "), 5000), "the group's newest memory: " + mix(RD));
        setAll(RD, true);
    });

    it("C: a switch changed by hand forgets the memory; a box with none ticks every switch on", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        openAll();
        Services.prefs.clearUserPref(MEM);
        setAll(RD, true);
        setAll([AR[1]], false);
        const t = tickOf("g11-annreader");
        await clickBox(t);
        assert.isTrue(await until(() => !!mem()["g11-annreader"], 5000), "remembered");
        setAll([AR[2]], true);     // by hand
        assert.isTrue(await until(() => !mem()["g11-annreader"], 5000), "a change by hand: forgotten");
        setAll([AR[2]], false);    // by hand, back to all off
        assert.isTrue(await until(() => state(t) === "off", 5000), "fixture: all off");
        await clickBox(t);
        assert.isTrue(await until(() => AR.every(on), 5000), "no memory: every switch on, " + mix(AR));
    });

    // Review of 1.4.0, 2026-12-18: app links and file links are off by default; a group the G5 migration
    // switched off has no memory, and its tick turned them on.
    it("a box with no memory leaves off what is off by default (app links, file links)", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        const cb = [...pw.document.querySelectorAll(".wv-pane .wv-g5-agg:not(.wv-g11-agg)")].find(c => (c.getAttribute("data-wv-switches") || "").includes("enableAppLinks"));
        assert.ok(cb, "the Links group's box");
        const keys = cb.getAttribute("data-wv-switches").split(/\s+/).filter(Boolean);
        const offByDefault = ["enableAppLinks", "enableFileScheme"];
        for (const k of offByDefault) assert.isFalse(Services.prefs.getDefaultBranch(BR).getBoolPref(k), "fixture: off by default, " + k);
        setAll(keys, false);
        Services.prefs.clearUserPref(MEM);
        assert.equal(state(cb), "off", "fixture: all off, no memory");
        cb.checked = true;
        cb.dispatchEvent(new pw.Event("command", { bubbles: true }));
        assert.sameMembers(keys.filter(k => !on(k)), offByDefault, "every other switch on");
        assert.equal(state(cb), "mixed");
    });

    it("C: the memory is kept across closing and reopening Settings (a pref of the profile)", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        openAll();
        Services.prefs.clearUserPref(MEM);
        setAll(RD, true);
        setAll([AR[0]], false);
        await clickBox(tickOf("g11-annreader"));
        assert.isTrue(await until(() => AR.every(k => !on(k)), 5000), "untick");
        assert.isTrue(Services.prefs.prefHasUserValue(MEM), "stored as a user pref (prefs.js: it stays across a restart)");
        pw.close();
        assert.isTrue(await until(() => !prefsOpen(), 8000), "Settings closed");
        pw = Zotero.Utilities.Internal.openPreferences("zotero-prefpane-general");
        assert.isTrue(await until(() => !!(pw.Zotero_Preferences && pw.Zotero_Preferences.navigation && weaveroPaneID(pw)), 15000), "reopened");
        await pw.Zotero_Preferences.navigateToPane(weaveroPaneID(pw));
        assert.isTrue(await until(() => !!pw.document.querySelector(".wv-pane[data-wv-fold-ready]") && !!tickOf("g11-annreader"), 15000), "bound");
        openAll();
        await clickBox(tickOf("g11-annreader"));
        assert.isTrue(await until(() => mix(AR) === AR.filter(k => k !== AR[0]).join(" "), 5000), "after the reopen, the mix back: " + mix(AR));
        setAll(RD, true);
    });

    it("Space on a sub-group's tick switches it; the band's own keys stay the band's", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        openAll();
        Services.prefs.clearUserPref(MEM);
        setAll(RD, true);
        const s = sub("g11-annreader"), t = tickOf("g11-annreader");
        assert.isTrue(await until(() => state(t) === "on", 5000), "fixture");
        const folded = s.classList.contains("wv-sub-collapsed");
        t.focus();
        assert.equal(pw.document.activeElement, t, "the tick takes the focus");
        // A trusted key, as a real one (TextInputProcessor, the way EventUtils types).
        const tip = Cc["@mozilla.org/text-input-processor;1"].createInstance(Ci.nsITextInputProcessor);
        assert.isTrue(tip.beginInputTransactionForTests(pw), "a key transaction");
        const sp = new pw.KeyboardEvent("", { key: " ", code: "Space", keyCode: 32 });
        tip.keydown(sp); tip.keyup(sp);
        assert.isTrue(await until(() => AR.every(k => !on(k)), 5000), "Space on the tick: the sub-group off");
        assert.equal(s.classList.contains("wv-sub-collapsed"), folded, "and the band neither folded nor opened");
        tip.keydown(sp); tip.keyup(sp);
        assert.isTrue(await until(() => AR.every(on), 5000), "Space again: back on (from its memory)");
    });

    // setg5.9 (option A, MJT 2026-12-10 03:44 "Do A first"): a band that took a feature's head
    // (Copy Links, Feeds, Researchers) carries that feature's switch: the box switches the
    // feature and never folds, the rest of the band folds. g5cf.2 (MJT 09:04): the switch
    // sits before the name, where every other band has its tick.
    it("a band that took a feature's head: its box switches the feature, the band folds", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        const doc = pw.document;
        const lit = doc.getElementById("wv-g5-literature");
        if (lit.classList.contains("wv-collapsed")) lit.querySelector(".wv-collapse-arrow").click();
        const s = sub("g11-feeds");
        assert.equal(s.id, "wv-sec-feeds", "the Feeds band keeps the Feeds head's id (deep links)");
        const band = s.querySelector(":scope > label");
        const box = band.querySelector(':scope > checkbox[preference="' + BR + 'enableFeeds"]');
        assert.ok(box, "the Feeds switch is in the band");
        const p = BR + "enableFeeds";
        const had = Services.prefs.prefHasUserValue(p);
        restore.push([p, had, had ? Services.prefs.getBoolPref(p) : true]);
        Services.prefs.setBoolPref(p, true);
        assert.isTrue(await until(() => box.checked, 5000), "fixture: Feeds on");
        band.scrollIntoView({ block: "center" });
        await wvT.sleep(50);
        const folded = () => s.classList.contains("wv-sub-collapsed");
        const start = folded();
        const r = band.getBoundingClientRect(), hr = band.querySelector("h2").getBoundingClientRect();
        let [x, y] = [Math.round((hr.right + r.right) / 2), Math.round(r.top + r.height / 2)];
        assert.isTrue(band.contains(doc.elementFromPoint(x, y)), "the band's middle is the band: " + hit(x, y));
        press(x, y);
        assert.notEqual(folded(), start, "a click on the band folds or opens it");
        assert.isTrue(box.checked, "and leaves the switch on");
        press(x, y);
        assert.equal(folded(), start, "back");
        [x, y] = mid(box.querySelector(".checkbox-check"));
        assert.isTrue(!!doc.elementFromPoint(x, y) && !!doc.elementFromPoint(x, y).closest(".checkbox-check"), "the box is under the point: " + hit(x, y));
        press(x, y);
        assert.isTrue(await until(() => !Services.prefs.getBoolPref(p, true), 5000), "a click on the box turns Feeds off");
        assert.equal(folded(), start, "and does not fold the band");
        press(x, y);
        assert.isTrue(await until(() => Services.prefs.getBoolPref(p, false), 5000), "again: on");
        const hr2 = band.querySelector("h2").getBoundingClientRect(), br = box.getBoundingClientRect();
        assert.isBelow(Math.abs((br.top + br.bottom) / 2 - (hr2.top + hr2.bottom) / 2), 4, "the switch on the band's line");
        assert.isBelow(br.right, hr2.left + 1, "before the name");
    });

    // g5cf.2 (MJT 2026-12-10 09:04, "Move the Copy Links, Feeds and Researchers switches before
    // their names"; design Principle 1): one box per band, before the name, at the very place of
    // the sub-group ticks -- same x, same size, on the name's line.
    it("the three feature switches sit before their names, where the sub-group ticks are", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        for (const id of ["wv-g5-linksfiles", "wv-g5-literature", "wv-g5-reading"]) openGroup(id);
        const tick = tickOf("g11-annreader");
        assert.ok(tick, "a sub-group tick to compare with");
        tick.scrollIntoView({ block: "center" });
        await wvT.sleep(50);
        const tr = tick.querySelector(".checkbox-check").getBoundingClientRect();
        for (const [key, pref] of [["g11-copylinks", "enableUriUtilities"], ["g11-feeds", "enableFeeds"], ["g11-researchers", "enablePeople"]]) {
            const band = sub(key).querySelector(":scope > label");
            const boxes = band.querySelectorAll(":scope > checkbox");
            assert.equal(boxes.length, 1, "one box on the band: " + key);
            const box = boxes[0];
            assert.equal(box.getAttribute("preference"), BR + pref, "the feature's own switch: " + key);
            const h2 = band.querySelector(":scope > h2");
            assert.isTrue(!!(box.compareDocumentPosition(h2) & pw.Node.DOCUMENT_POSITION_FOLLOWING), "the box before the name in the band: " + key);
            assert.ok(box.getAttribute("aria-label"), "named for assistive tools: " + key);
            band.scrollIntoView({ block: "center" });
            await wvT.sleep(50);
            const c = box.querySelector(".checkbox-check").getBoundingClientRect(), hr = h2.getBoundingClientRect();
            assert.isBelow(Math.abs(c.left - tr.left), 0.5, key + ": the box's x " + c.left + " = the tick's " + tr.left);
            assert.isBelow(Math.abs(c.width - tr.width), 0.5, key + ": the same size " + c.width + " / " + tr.width);
            assert.isBelow(Math.abs((hr.left - c.right) - (tickOf("g11-annreader").parentElement.querySelector(":scope > h2").getBoundingClientRect().left - tr.right)), 0.5,
                key + ": the same gap to the name");
            assert.isBelow(Math.abs((c.top + c.bottom) / 2 - (hr.top + hr.bottom) / 2), 2, key + ": on the name's line");
            const lb = box.querySelector(".checkbox-label-box");
            assert.isTrue(!lb || pw.getComputedStyle(lb).display === "none", key + ": no label box of its own, as the ticks");
        }
    });

    // setg5.9: the 10 sub-groups became 31; one that was open opens the parts made from it, once.
    it("a sub-group open before setg5.9 opens every part made from it, once", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        const reopen = async () => {
            pw.close();
            assert.isTrue(await until(() => !prefsOpen(), 8000), "Settings closed");
            pw = Zotero.Utilities.Internal.openPreferences("zotero-prefpane-general");
            assert.isTrue(await until(() => !!(pw.Zotero_Preferences && pw.Zotero_Preferences.navigation && weaveroPaneID(pw)), 15000), "reopened");
            await pw.Zotero_Preferences.navigateToPane(weaveroPaneID(pw));
            assert.isTrue(await until(() => !!pw.document.querySelector(".wv-pane[data-wv-fold-ready]"), 15000), "the folds bound");
        };
        Services.prefs.setStringPref(BR + "_prefsOpenG11", "g11-reader,g11-links,g11-related,g11-refs");
        await reopen();
        const isOpen = (k) => !sub(k).classList.contains("wv-sub-collapsed");
        for (const k of ["g11-annreader", "g11-annpane", "g11-outline", "g11-readerkeys", "g11-links", "g11-linknav", "g11-copylinks", "g11-related",
            "g11-references", "g11-citedby", "g11-sdtdata"]) {
            assert.isTrue(isOpen(k), "open, from the sub-group it came from: " + k);
        }
        for (const k of ["g11-notes", "g11-feeds", "g11-itemslist", "g11-tabsmenu"]) assert.isFalse(isOpen(k), "still folded: " + k);
        assert.include(openSet(), "@A", "carried over: marked");
        sub("g11-annpane").querySelector(":scope > label").click();
        assert.isFalse(isOpen("g11-annpane"), "folded by hand");
        await reopen();
        assert.isFalse(isOpen("g11-annpane"), "stays folded: the carry-over ran once");
        assert.isTrue(isOpen("g11-annreader"), "the others as they were");
        assert.include(openSet(), "@B", "the setg5.11 split carried over too");
        // setg5.11 (MJT 2026-12-10 04:20, DEC-32): a list already carried over to option A,
        // Cited By and Structure Data open: Cited By and Structure Data both open, once.
        Services.prefs.setStringPref(BR + "_prefsOpenG11", "@A,g11-citedby");
        await reopen();
        assert.isTrue(isOpen("g11-citedby") && isOpen("g11-sdtdata"), "both parts open");
        assert.isFalse(isOpen("g11-references"), "References as it was");
        sub("g11-sdtdata").querySelector(":scope > label").click();
        await reopen();
        assert.isFalse(isOpen("g11-sdtdata"), "folded by hand stays folded");
        assert.isTrue(isOpen("g11-citedby"), "Cited By as it was");
    });

    // MJT 2026-12-09 21:04, "Add some indent for the sub-categories": a sub-group's band and
    // its content one step in (its arrow under its group's switch box), a third-level head
    // and its blocks one more step. Zotero's step for a sub-option is 2em
    // (scss/preferences/_general.scss `.indented-pref`), 26 px at its 13-px pane.
    it("the levels' indent: band and content one step in, a third-level head one more", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        const doc = pw.document;
        // setg5.9 (option A): every group has sub-groups; a third-level head with blocks of its
        // own is left in Window Titles (Hide Title Bar) and Files and Attachments (Default
        // Attachment); Undo, a headed single setting, is in Reader Keys and Undo.
        const g = doc.getElementById("wv-g5-tabswin");
        if (g.classList.contains("wv-collapsed")) g.querySelector(".wv-collapse-arrow").click();
        const s = sub("g11-wintitles");
        if (s.classList.contains("wv-sub-collapsed")) s.querySelector(":scope > label").click();
        const rd = doc.getElementById("wv-g5-reading");
        if (rd.classList.contains("wv-collapsed")) rd.querySelector(".wv-collapse-arrow").click();
        const sk = sub("g11-readerkeys");
        if (sk.classList.contains("wv-sub-collapsed")) sk.querySelector(":scope > label").click();
        const L = (el) => el.getBoundingClientRect().left;
        const C = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
        const bar = g.querySelector(".wv-tophead"), gBox = bar.querySelector(".checkbox-check");
        const band = s.querySelector(":scope > label"), bArrow = band.querySelector(".wv-collapse-arrow");
        const block = blocks("g11-wintitles").find(b => !b.classList.contains("wv-subsec") && shown(b));
        const third = pw.document.querySelector('.wv-pane .wv-subsec.wv-head[data-wv-head="titlebar"]');
        const thirdBlock = blocks("titlebar").find(b => shown(b));
        const undoSub = L(sk);
        const undo = [...doc.querySelectorAll('.wv-pane .wv-subsec[data-wv-in~="g11-readerkeys"]:not(.wv-head)')].find(b => shown(b));
        // Boxes against boxes (a groupbox's own padding is in both), drawn edges against drawn edges.
        const m = {
            group: L(g), bar: L(bar), groupBox: L(gBox), sub: L(s), band: L(band), bandArrow: L(bArrow),
            groupBoxMid: C(gBox), bandArrowMid: C(bArrow),
            block: L(block), third: L(third), thirdHead: L(third.querySelector("h2")), thirdBlock: L(thirdBlock),
            undo: undo ? L(undo) : null, desc: L(g.querySelector(".wv-master-desc")), groupName: L(bar.querySelector(".checkbox-label") || bar),
            step: pw.getComputedStyle(doc.querySelector(".wv-pane")).getPropertyValue("--wv-level-step").trim(),
            dark: Services.prefs.getIntPref("ui.systemUsesDarkTheme", -1), paneFont: pw.getComputedStyle(doc.querySelector(".wv-pane")).fontSize,
        };
        const msg = JSON.stringify(m);
        try { await IOUtils.writeJSON(PathUtils.join(PathUtils.tempDir, "wv-setg5-indent.json"), m); } catch (e) {}
        assert.equal(m.step, "26px", "one step: " + msg);
        assert.isBelow(Math.abs(m.sub - m.group - 26), 1, "the sub-group one step in: " + msg);
        assert.isBelow(Math.abs(m.band - m.bar - 26), 1, "its band one step in from the group's bar: " + msg);
        // The arrow's centre within the box, 4 px in from each side: the box's size and margin are the
        // platform's (18.2 px + 2 px on Linux, 9 Dec: centres 254 vs 256.1), the glyph is centred in
        // its 18-px box.
        const gb = gBox.getBoundingClientRect();
        assert.isTrue(m.bandArrowMid >= gb.left + 4 && m.bandArrowMid <= gb.right - 4,
            "the band's arrow under the group's switch box: " + Math.round(gb.left) + ".." + Math.round(gb.right) + " " + msg);
        assert.isBelow(Math.abs(m.block - m.sub), 1, "the sub-group's content one step in, with its band: " + msg);
        assert.isBelow(Math.abs(m.third - m.sub - 26), 1, "a third-level head one more step: " + msg);
        assert.isBelow(Math.abs(m.thirdHead - m.band - 26), 1, "its title one step right of the band's edge: " + msg);
        // Hide Title Bar's blocks are its switch's dependants (wv-subblock): 22 px more, as every
        // switch's dependants in the pane (prefs.html .wv-subblock).
        const dep = thirdBlock.classList.contains("wv-subblock") ? 22 : 0;
        assert.isBelow(Math.abs(m.thirdBlock - m.third - dep), 1, "its blocks with it (dependants " + dep + " px more): " + msg);
        assert.ok(undo, "Undo shows in Reader Keys and Undo: " + msg);
        assert.isBelow(Math.abs(m.undo - undoSub - 26), 1, "a headed single setting (Undo) at the third level too: " + msg);
        // Every block now sits in a sub-group: none is a group's own (Tabs and Windows had some).
        const loose = [...doc.querySelectorAll(".wv-pane [data-wv-in]")]
            .filter(e => /\bg5-/.test(e.getAttribute("data-wv-in") || "") && !e.classList.contains("wv-g11") && !/\bg11-/.test(e.getAttribute("data-wv-in") || ""));
        assert.deepEqual(loose.map(e => e.getAttribute("data-wv-in")), [], "no block outside a sub-group");
        // Nothing past the pane's right edge, at the window's narrowest.
        const [w0, h0] = [pw.outerWidth, pw.outerHeight];
        try {
            pw.resizeTo(300, h0);
            await wvT.sleep(300); // fixed-wait: the window's resize lands a frame later
            const pane = doc.querySelector(".wv-pane").getBoundingClientRect();
            const over = [...doc.querySelectorAll(".wv-pane [data-wv-level]")].filter(e => shown(e) && e.getBoundingClientRect().right > pane.right + 1)
                .map(e => (e.getAttribute("data-wv-head") || e.getAttribute("data-wv-in")) + " " + Math.round(e.getBoundingClientRect().right) + ">" + Math.round(pane.right));
            assert.deepEqual(over, [], "nothing indented runs past the pane at the window's narrowest (" + pw.outerWidth + " px)");
        }
        finally {
            pw.resizeTo(w0, h0);
        }
    });

    // Review of 1.4.0, 2026-12-18: an old profile may hold the text "false" for this switch. Gecko stores no text
    // over a yes / no default, so the stored value is played by Zotero.Prefs.get.
    it("a switch stored as the text \"false\" greys its options, as its group box shows it off", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        const el = pw.document.querySelector('.wv-pane [data-gated-by="compactTitleBar"]');
        assert.ok(el, "a block under the compact title bar's switch");
        setAll(["compactTitleBar"], true);
        const own = Object.prototype.hasOwnProperty.call(Zotero.Prefs, "get"), orig = Zotero.Prefs.get;
        const flip = () => { for (const v of [false, true]) Services.prefs.setBoolPref(BR + "compactTitleBar", v); };
        assert.isFalse(el.classList.contains("wv-disabled"), "fixture: on");
        Zotero.Prefs.get = function (k, ...a) { return k === "weavero.compactTitleBar" ? "false" : orig.call(this, k, ...a); };
        try {
            flip();
            assert.isTrue(el.classList.contains("wv-disabled"), "the text \"false\" is off");
        }
        finally { if (own) Zotero.Prefs.get = orig; else delete Zotero.Prefs.get; }
        flip();
        assert.isFalse(el.classList.contains("wv-disabled"), "on again");
    });

    // e87f4db30: Gecko refuses that text on a pref whose default is a bool, so only an older profile holds it; read as
    // `!!v`, the box showed the switch on, and its untick remembered it as one to turn back on.
    it("a switch stored as the text \"false\" is off in its group's box: mixed, and an untick does not remember it", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        const box = pw.document.querySelector('.wv-g5-agg[data-wv-switches~="compactTitleBar"]');
        assert.ok(box, "the group box over the compact title bar's switch");
        const keys = (box.getAttribute("data-wv-switches") || "").split(/\s+/).filter(Boolean);
        setAll(keys, true);
        const other = keys.find((k) => k !== "compactTitleBar");
        // Another of its switches written: the box reads them all again.
        const again = () => { for (const v of [false, true]) Services.prefs.setBoolPref(BR + other, v); };
        assert.isTrue(await until(() => box.checked && !box.classList.contains("wv-g5-mixed"), 5000), "fixture: all on");
        const own = Object.prototype.hasOwnProperty.call(Zotero.Prefs, "get"), orig = Zotero.Prefs.get;
        Zotero.Prefs.get = function (k, ...a) { return k === "weavero.compactTitleBar" ? "false" : orig.call(this, k, ...a); };
        try {
            again();
            assert.isTrue(await until(() => box.classList.contains("wv-g5-mixed"), 3000), "one of them off: mixed");
        }
        finally { if (own) Zotero.Prefs.get = orig; else delete Zotero.Prefs.get; }
        again();
        assert.isTrue(await until(() => box.checked && !box.classList.contains("wv-g5-mixed"), 5000), "all on again");
    });

    // The release notes of 1.4.0, 2026-12-31: a switch on trial is on in a development build and off in a release. Counted
    // in Library's box, it half ticked that box, and its sub-groups' ticks, for everybody who installs the release.
    it("every box reads the same in a release as in a development build; a switch on trial moves none, and none moves it", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        const wv = wvT.plugin();
        const table = wv._wvPrefsTable();
        const trials = Object.keys(table).filter((k) => table[k].devOnly);
        assert.includeMembers(trials, ["collectionsSearchFolders", "abstractFourLines"], "fixture: two trials shown in Library");
        const boxes = [...pw.document.querySelectorAll(".wv-pane .wv-g5-agg")];
        const heads = boxes.filter((b) => !b.classList.contains("wv-g11-agg"));
        assert.equal(heads.length, 5, "the five groups");
        const keys = [...new Set(heads.flatMap((b) => b.getAttribute("data-wv-switches").split(/\s+/).filter(Boolean)).concat(trials))];
        setAll(keys, on);     // noted, to be put back after the run
        for (const k of keys) Services.prefs.clearUserPref(BR + k);
        Services.prefs.clearUserPref(MEM);
        const states = () => Object.fromEntries(boxes.map((b) => [b.closest("[data-wv-head]").getAttribute("data-wv-head"), state(b)]));
        const lib = heads.find((b) => b.closest("#wv-g5-library"));
        try {
            wv._wvRegisterTableDefaults("1.4.0-dev.1");
            assert.isTrue(trials.every(on), "fixture: a development build, the trials on");
            const dev = states();
            assert.equal(dev["g5-library"], "on", "Library in a development build");
            wv._wvRegisterTableDefaults("1.4.0");
            assert.isFalse(trials.some(on), "fixture: a release, the trials off");
            assert.deepEqual(states(), dev, "every box, a release against a development build");
            setAll(trials, true);
            assert.deepEqual(states(), dev, "the trials turned on by hand in a release");
            lib.checked = false;
            lib.dispatchEvent(new pw.Event("command", { bubbles: true }));
            assert.equal(state(lib), "off", "Library unticked");
            assert.isTrue(trials.every(on), "the trials stay as the user set them");
        }
        finally {
            for (const k of keys) Services.prefs.clearUserPref(BR + k);
            Services.prefs.clearUserPref(MEM);
            wv._wvRegisterTableDefaults();
        }
    });

    // setg5.8, MJT 2026-12-10 03:30, "Text is not readable in dark mode": the disabled "Get beta
    // versions" box (a test build) read gray at 40 % alpha on the dark pane. Firefox's checkbox.css
    // gives a disabled checkbox WITHOUT `native` a label in var(--text-color-disabled), a 40 % mix
    // of the colour; Zotero's own Settings checkboxes carry native="true" (preferences_general.xhtml)
    // and read in Zotero's `checkbox[disabled] { color: gray !important }` (preferences.scss) at full
    // alpha. Every Weavero checkbox is native, and a disabled one reads as a disabled Zotero one.
    it("a disabled checkbox reads like Zotero's own, at full alpha, light and dark", async function () {
        assert.ok(pw && !pw.closed, "Settings open (previous test)");
        const doc = pw.document;
        const boxes = [...doc.querySelectorAll(".wv-pane checkbox")];
        assert.isAbove(boxes.length, 100, "the pane's checkboxes");
        const name = (cb) => cb.id || cb.getAttribute("data-l10n-id") || cb.getAttribute("preference") || cb.className;
        assert.deepEqual(boxes.filter(cb => !cb.hasAttribute("native")).map(name), [], "every checkbox native, as Zotero's own");
        // Zotero's own disabled checkbox, as its Settings markup writes one.
        const twin = doc.createXULElement("checkbox");
        twin.setAttribute("native", "true");
        twin.setAttribute("disabled", "true");
        twin.setAttribute("label", "twin");
        boxes[0].parentNode.insertBefore(twin, boxes[0]);
        const was = boxes.filter(cb => !cb.hasAttribute("disabled"));
        for (const cb of was) cb.setAttribute("disabled", "true");
        const darkPref = "ui.systemUsesDarkTheme";
        const dark0 = Services.prefs.prefHasUserValue(darkPref) ? Services.prefs.getIntPref(darkPref) : null;
        const labelOf = (cb) => cb.querySelector(".checkbox-label") || cb;
        const partial = (c) => /^rgba\(|\/\s*(0?\.\d+|0)\s*\)$/.test(c);
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(darkPref, dark);
                const want = () => pw.getComputedStyle(labelOf(twin)).color;
                // The theme's sheets settle a frame or two after the pref.
                await until(() => pw.matchMedia("(prefers-color-scheme: dark)").matches === !!dark, 5000);
                const theme = dark ? "dark" : "light";
                assert.isFalse(partial(want()), theme + ": Zotero's own disabled checkbox at full alpha: " + want());
                // Again, in the same task as the reads: the pane's 1-s Structure Data sync
                // (bindSdtBuild) clears `disabled` on its two boxes when not busy, and under load it
                // landed between the setting above and these reads (g5cf5-set, Z11 + Z10).
                for (const cb of was) cb.setAttribute("disabled", "true");
                const off = boxes.filter(cb => pw.getComputedStyle(labelOf(cb)).color !== want())
                    .map(cb => name(cb) + " " + pw.getComputedStyle(labelOf(cb)).color);
                assert.deepEqual(off, [], theme + ": every disabled Weavero checkbox in Zotero's disabled colour (" + want() + ")");
                // A greyed (gated) block reads the same: its text in that gray, no opacity
                // over it (0.4 per block compounded to 0.16 in nested blocks).
                const pane = doc.querySelector(".wv-pane");
                const opacityOver = (el) => { let o = 1; for (let e = el; e && e !== pane; e = e.parentElement) o *= parseFloat(pw.getComputedStyle(e).opacity); return o; };
                const greyed = [...doc.querySelectorAll(".wv-pane .wv-disabled .wv-desc, .wv-pane .wv-disabled h2, .wv-pane .wv-disabled .checkbox-label")];
                assert.isAbove(greyed.length, 3, theme + ": greyed blocks in the pane (gated by a switch that is off by default)");
                const bad = greyed.filter(e => pw.getComputedStyle(e).color !== want() || opacityOver(e) !== 1)
                    .map(e => (e.textContent || "").trim().slice(0, 30) + " " + pw.getComputedStyle(e).color + " x" + opacityOver(e));
                assert.deepEqual(bad, [], theme + ": greyed text in Zotero's disabled colour at full alpha");
            }
        }
        finally {
            for (const cb of was) cb.removeAttribute("disabled");
            twin.remove();
            if (dark0 === null) Services.prefs.clearUserPref(darkPref);
            else Services.prefs.setIntPref(darkPref, dark0);
        }
    });
});
