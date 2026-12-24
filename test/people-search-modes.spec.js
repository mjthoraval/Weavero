/* global Services, describe, it, before, after, assert, Zotero, wvT, PathUtils, IOUtils */

// The Researchers search finds the notes, and is built as the library tab's quick search (rnotes140).
// MJT 2026-12-22 08:12: "Having notes is nice. But the most important is that I can retrieve them easily." -- he
// typed "TestTest" in a researcher's Notes; the same text in the Researchers search found nobody; the side pane did
// not show the notes. 08:14: "The search bar above researchers needs improvements. Please learn from the library
// tab": the library's field has the mode ▾ and the clear x, Weavero's funnel beside it. Contracts:
//  - two modes in a ▾ menu over the magnifier, Zotero's words where they fit: Names, All Fields & Notes (the
//    default, so a note is found with no mode picked); the mode's name the placeholder; kept in a pref;
//  - a row found by its note: one muted line under the name, the note around the words, the words marked;
//  - cut 4 (2026-12-22 09:32): that line keeps its spaces; in a narrow column it starts at the words found, the field's
//    name and the text before them left out whole, and ends with one "…";
//  - cut 3 (09:14): All Fields & Notes also searches the events, the contact details and the custom fields, and the line
//    says which of them matched; the search's time on a large made list is written in its test's title;
//  - srchwhy140 (12:32, "lostrel" listing somebody whose PhD advisor is Dorvin Lostrel: "It should show why the other
//    researcher matches the search"): that line for whatever matches and the row does not show -- a link, another
//    name, an identifier, a tag, a fact whose column is off; none for a word in the name or in a column that is on;
//  - the clear x shows with text in the field, and clears it, as Escape does;
//  - Weavero's funnel beside the field, 4 px after it, as the library's (the funnel INSIDE the library's field is
//    Zotero's Advanced Search; rnotes140.1 had Weavero's there); the field's size and magnifier as the library's;
//  - nobody found: "Nobody matches “…” in <mode>.", and in Names a one-click switch to All Fields & Notes;
//  - "With notes N" in Fix and manage lists everyone with a note;
//  - the side pane's Notes section, edited in place, saved to people.json; empty, the quiet "Add a note…".
// Written before the code: the first tests fail on devline e32522afa (1.4.0-dev.81), whose search has no modes.

describe("Weavero — Researchers: the search finds the notes, as the library's quick search", function () {
    this.timeout(60000);
    let wv, win, doc;
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = root(); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const rowIndex = (el) => Number(String(el.id).replace(/^.*-row-/, ""));
    const rowEls = () => qa(".wv-pp-table .virtualized-table-body .row[data-wv-pp-person]").sort((a, b) => rowIndex(a) - rowIndex(b));
    const rowIds = () => rowEls().map((r) => r.getAttribute("data-wv-pp-person"));
    // The field by its own class, which the search had before rnotes140 too: a red-before fails on behaviour.
    const field = () => q(".wv-pp-main .wv-pp-tb .wv-pp-search");
    const type = (text) => { const s = field(); s.value = text; s.dispatchEvent(new win.Event("input", { bubbles: true })); };
    const R = {};
    const PREFS = ["people.searchMode", "people.show", "people.filters", "people.sort"];
    const view = () => wv._wvPeopleViewOf(win);
    const redraw = () => wv._wvPeopleTabRender(win);
    const reset = async () => {
        const v = view();
        v.q = ""; v.fix = null; v.view = "table"; v.filter = "all"; v.sel = null; v.paneSel = null;
        redraw();
        await wvT.waitFor(() => (rowEls().length === 3 ? true : null), 4000, 30);
    };

    before(async function () {
        wv = wvT.plugin();
        for (const m of ["_wvPeopleRenderTable", "_wvPeopleSearchField", "_wvPeopleNoneLine", "_wvPeoplePaneNotes", "_wvPeopleSearchModeSet"]) wvT.method(m);
        win = Zotero.getMainWindow();
        doc = win.document;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wv._wvPeopleLoad();
        const add = async (last, first, inst, notes) => {
            const r = await wv._wvPeopleCreate(last, first);
            if (inst) r.lines.push({ fact: "institution", value: inst, source: "me", status: "chosen" });
            r.notes = notes || "";
            R[last] = r;
        };
        await add("Lostrel", "Dorvin", "University of Twente", "Met him in Twente. TestTest: ask about the jet paper before the APS meeting.");
        await add("Birrel", "Jamis", "Brown University", "");
        await add("Thoranel", "Mette-Jane", "MarFlo", "");
        await wv._wvPeopleSave(Object.values(R));
        wv._wvPeopleTabOpen(win, {});
        await reset();
        assert.strictEqual(rowEls().length, 3, "fixture: three rows");
    });

    after(async function () {
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        for (const k of PREFS) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
    });

    it("the mode ▾ over the magnifier: Names, All Fields & Notes (checked, the default); the mode's name the placeholder", function () {
        const box = q(".wv-pp-main .wv-pp-tb .wv-pp-qs");
        assert.isOk(box, "the search, as the library's: one box");
        const host = box.querySelector(":scope > .wv-pp-qsdrop");
        assert.isOk(host && host.shadowRoot, "the mode button's own shadow root, as Zotero's (quickSearchTextbox.js)");
        const btn = host.shadowRoot.querySelector("button[type='menu']");
        assert.isOk(btn, "a menu button");
        assert.strictEqual(btn.getAttribute("aria-label"), "Search mode");
        const items = Array.from(btn.querySelectorAll("menupopup > menuitem[type='radio']"));
        assert.deepEqual(items.map((i) => i.getAttribute("label")), ["Names", "All Fields & Notes"]);
        assert.deepEqual(items.map((i) => i.getAttribute("checked") === "true"), [false, true], "All Fields & Notes checked");
        assert.strictEqual(field().getAttribute("placeholder"), "All Fields & Notes");
        // Its children in Zotero's order: the ▾ host, the field; no button inside it.
        assert.deepEqual(Array.from(box.children).map((c) => c.localName), ["hbox", "search-textbox"]);
    });

    it("a note's words find its researcher, the note's line under the name with the words marked; Names finds only names", async function () {
        try {
            type("testtest");
            assert.isOk(await wvT.waitFor(() => (rowIds().join() === R.Lostrel.id ? true : null), 4000, 30), "Lostrel alone: " + rowIds());
            const line = rowEls()[0].querySelector(".wv-pp-tnote");
            assert.isOk(line, "the note's line under the name");
            assert.isOk(line.closest(".wv-pp-tnamecol") && line.previousElementSibling.classList.contains("wv-pp-tnametext"), "under the name");
            assert.include(line.textContent, "TestTest", "the words in context");
            const marks = Array.from(line.querySelectorAll("mark.wv-lf-hl")).map((m) => m.textContent);
            assert.deepEqual(marks, ["TestTest"], "the match marked, as the lists' marks");
            assert.notStrictEqual(win.getComputedStyle(line).color, win.getComputedStyle(rowEls()[0].querySelector(".wv-pp-tnametext")).color, "muted against the name");
            // The other facts too: an institution's word.
            type("brown");
            assert.isOk(await wvT.waitFor(() => (rowIds().join() === R.Birrel.id ? true : null), 4000, 30), "Birrel by his institution: " + rowIds());
            assert.isNull(rowEls()[0].querySelector(".wv-pp-tnote"), "no note line without a note match");
            // Names: the note's words find nobody; the mode kept in the pref.
            const items = () => Array.from(q(".wv-pp-qs > .wv-pp-qsdrop").shadowRoot.querySelectorAll("menuitem"));
            items()[0].doCommand();
            assert.strictEqual(Zotero.Prefs.get("weavero.people.searchMode"), "name", "the mode kept");
            type("testtest");
            assert.isOk(await wvT.waitFor(() => (q(".wv-pp-none") ? true : null), 4000, 30), "nobody in Names");
            assert.strictEqual(field().getAttribute("placeholder"), "Names");
            assert.deepEqual(items().map((i) => i.getAttribute("checked") === "true"), [true, false]);
            type("lostrel");
            assert.isOk(await wvT.waitFor(() => (rowIds().join() === R.Lostrel.id ? true : null), 4000, 30), "a name in Names");
        }
        finally {
            Zotero.Prefs.clear("weavero.people.searchMode");
            await reset();
        }
    });

    // The line as read: `seen`, its letters in view and each "…" drawn; the marks; where the first letter is.
    const look = (line) => {
        const em = parseFloat(win.getComputedStyle(line).fontSize), box = line.getBoundingClientRect();
        const over = (e) => win.getComputedStyle(e).textOverflow === "ellipsis" && e.scrollWidth > e.clientWidth + 1;
        const x = (n) => +(n - box.left).toFixed(1);
        // A box cut with "…", the line or one in it: at its end, or at its start when it goes the other way.
        const boxes = [line, ...line.querySelectorAll("span")].filter(over).map((e) => ({ e, r: e.getBoundingClientRect(), atStart: win.getComputedStyle(e).direction === "rtl" }));
        const inView = (n, r) => r.width > 0.3 && r.left >= box.left - 0.6 && r.right <= box.right + 0.6
            && boxes.every((b) => !b.e.contains(n) || (b.atStart ? r.left >= b.r.left + 0.6 * em : r.right <= b.r.right - 0.6 * em));
        let seen = "", start = null, last = false, right = 0;
        const add = (t, r) => { if (start === null) start = x(r.left); right = Math.max(right, x(r.right)); seen += t; };
        const w = doc.createTreeWalker(line, 5 /* SHOW_ELEMENT | SHOW_TEXT */), rg = doc.createRange();
        for (let n = w.nextNode(); n; n = w.nextNode()) {
            if (n.nodeType === 1) {
                const r = n.getBoundingClientRect(), b = boxes.find((y) => y.e === n && y.atStart);
                if (b ? r.width > 0.5 : n.classList.contains("wv-pp-tndots") && r.width > 0.5) add("…", r);
                continue;
            }
            for (let i = 0; i < n.data.length; i++) {
                rg.setStart(n, i); rg.setEnd(n, i + 1);
                const r = rg.getBoundingClientRect();
                last = r.width < 0.3 ? last : inView(n, r);
                if (r.width >= 0.3 && last) add(n.data[i], r);
            }
        }
        if (!last || boxes.some((b) => !b.atStart)) seen += "…";
        const marks = Array.from(line.querySelectorAll("mark.wv-lf-hl")).map((m) => { const r = m.getBoundingClientRect(); return { text: m.textContent, l: x(r.left), r: x(r.right) }; });
        return { em, w: +box.width.toFixed(1), start, right, seen: seen.replace(/[\u2068\u2069]/g, "").replace(/\u00a0/g, " "), marks };
    };
    const LONG = "a long talk about bubbles, films and the drops of the last campaign";
    // The line in each width of the column: `check(what, look, width)`. The avatar and the gaps take 42 px of it.
    async function atWidths(cases, widths, check) {
        const rec = wv._wvPeopleGetRec(R.Lostrel.id), was = rec.notes;
        try {
            for (const c of cases) {
                rec.notes = c.note || ""; rec.events = c.events || []; rec.contact = c.contact || []; rec.custom = c.custom || [];
                await wv._wvPeopleSave([rec]);
                type("");
                type(c.words);
                assert.isOk(await wvT.waitFor(() => (view().q === c.words && rowIds().join() === R.Lostrel.id && rowEls()[0].querySelector(".wv-pp-tnote") ? true : null), 4000, 30), "found: " + c.words);
                const line = rowEls()[0].querySelector(".wv-pp-tnote"), cell = line.closest(".cell");
                for (const w of widths) {
                    cell.style.flex = "0 0 " + w + "px"; cell.style.width = cell.style.minWidth = cell.style.maxWidth = w + "px";
                    assert.closeTo(cell.getBoundingClientRect().width, w, 1, "fixture: the column's width");
                    assert.isAtMost(line.getBoundingClientRect().right, cell.getBoundingClientRect().right + 0.5, "the line ends with the column");
                    const l = look(line);
                    check(c.words + " at " + w + " px: " + JSON.stringify(l), l, w, c);
                }
            }
        }
        finally {
            rec.notes = was; delete rec.events; delete rec.contact; delete rec.custom;
            await wv._wvPeopleSave([rec]);
            await reset();
        }
    }
    const EVENT = { words: "kumquat", events: [{ id: "e", date: "2024-05-16", what: "Seminar", where: "MarFlo", note: "Kumquat films, " + LONG }], name: "Event 2024-05-16: " };
    const EMAIL = { words: "kumquat", contact: [{ id: "c", kind: "email", label: "work", value: "cristan@kumquat.example" }], name: "Email: " };
    const CUSTOM = { words: "kumquat", custom: [{ id: "f", label: "Favourite fruit", value: "kumquat, and " + LONG }], name: "Favourite fruit: " };
    const PHONE = { words: "kumquat", contact: [{ id: "c", kind: "phone", label: "Kumquat desk", value: "+33 1 69 33 00 00" }], name: "" };
    const NOTE = { words: "kumquat", note: "Met him in Twente: " + LONG + ". Kumquat: ask about the jet paper before the APS meeting.", name: "" };
    const ENDS = { words: "kumquat", note: LONG + " kumquat", name: "" };
    const PAREN = { words: "kumquat", note: "The talk (in Twente, on Kumquat films) was long; " + LONG, name: "" };
    const ALL = [NOTE, ENDS, EVENT, EMAIL, CUSTOM, PHONE, PAREN];
    const WIDTHS = [600, 400, 320, 260, 220, 180, 160, 140, 120, 104];

    it("the line under a name reads as its text, cut only between words or at an address's signs, one \"…\" for what is left out", async function () {
        let cut = 0;
        await atWidths(ALL, WIDTHS, (what, l, w, c) => {
            assert.closeTo(l.start, 0, 1, "from the line's edge, " + what);
            assert.isAtMost(l.right, l.w + 0.6, "within the line, " + what);
            assert.notMatch(l.seen, /^\s| {2}|……/, "one space, one \"…\", " + what);
            const full = c.note || (c.events ? "Event 2024-05-16: Seminar, MarFlo, " + c.events[0].note : c.custom ? c.name + c.custom[0].value : c.name ? c.name + c.contact[0].value : "Phone (Kumquat desk): " + c.contact[0].value);
            // The parts between two "…", each of the text's own words; a closing bracket left out has its opening one out too.
            const parts = l.seen.split("…"), n = parts.length;
            parts.forEach((p, i) => {
                const t = p.trimEnd();
                if (!t.trim()) return;
                const at = full.indexOf(t.trimStart());
                if (at < 0) { assert.isFalse(l.seen.includes("("), what); assert.include(full.replace(/[()]/g, ""), t.trimStart(), "the text's own words, " + what); }
                else if (i) { cut++; assert.isTrue(p.startsWith(" ") ? full[at - 1] === " " : /^[@/.:]/.test(p), "from a word's start, " + what); }
            });
            assert.isAtMost(n, 3, what);
            assert.isAtMost((l.seen.match(/\)/g) || []).length, (l.seen.match(/\(/g) || []).length, "no closing bracket alone, " + what);
            if (c.name) assert.isTrue(w >= 320 ? l.seen.startsWith(c.name) : !/^[A-Z]/.test(l.seen.replace(/^Kumquat/, "")) || l.seen.startsWith(c.name), "the field's name whole or not there, there at an ordinary width, " + what);
            if (c === EMAIL && w >= 140) assert.match(l.seen, /^(Email: )?(cristan|…)@kumquat/, "the address is not shown to begin with the word, " + what);
            // Before them a "…" at most, where the letters are narrow enough for it (Windows' are).
            if (w === 104) assert.match(l.seen, /^(… ?|…[@/.:])?kumquat/i, "narrow: the words first, whole, " + what);
        });
        assert.isAtLeast(cut, 8, "fixture: a text cut before the words");
    });

    it("the words found are whole and in view at any width that holds them, the \"…\" after them", async function () {
        const far = { words: "kyoto zurich", note: "Zürich first, " + LONG + ", then Kyoto; " + LONG, both: 160 };
        const side = { words: "jet paper", note: LONG + ", the jet paper, " + LONG, both: 120 };
        await atWidths([...ALL, far, side], WIDTHS, (what, l, w, c) => {
            assert.isNotEmpty(l.marks, "marked, " + what);
            l.marks.forEach((m, i) => {
                if (i && w < (c.both || 0)) return;
                assert.isTrue(m.r - m.l > 1 && m.l >= -0.5 && m.r <= l.w + 0.5, m.text + " in the line, " + what);
                assert.include(l.seen, m.text, m.text + " whole, " + what);
            });
        });
        // A word wider than the line is cut with its "…".
        const wide = "Rindfleischetikettierungsgesetz";
        await atWidths([{ words: wide.toLowerCase(), note: LONG + ": " + wide + ", " + LONG }], [120], (what, l) => {
            assert.match(l.seen, /^Rindfleisch[a-z]*…$/, "the word alone, from its start, cut, " + what);
        });
    });

    it("the words before those found: dropped one by one from the first, a bracket with its other one", function () {
        const lib = wvT.lib();
        for (const f of ["wvPpHitLineOf", "wvPpHitFit"]) if (!lib || typeof lib[f] !== "function") wvT.absent("Zotero.Weavero.lib." + f);
        const em = (t) => t.length * 0.5;
        // The text drawn in a line of `w` em.
        const at = (h, w) => {
            const f = lib.wvPpHitFit(h, em), on = (x) => w >= x;
            return (h.field && on(f.name) ? h.field + " " : "") + (on(f.dots[0]) && w < f.dots[1] ? "…" : "") + h.pre.filter((_, k) => on(f.pre[k])).join("") + h.rest.filter((p) => p.open === undefined || on(f.pre[p.open])).map((p) => p.text).join("");
        };
        const line = (text, words, label = "", field = "") => lib.wvPpHitLineOf({ kind: label || field ? "event" : "note", label, text }, field, words);
        const ev = line("Seminar, MarFlo, Kumquat films", ["kumquat"], "", "Event:");
        assert.deepEqual([99, 20, 13, 10, 5].map((w) => at(ev, w)), ["Event: Seminar, MarFlo, Kumquat films", "Event: Seminar, MarFlo, Kumquat films", "Event: … Kumquat films", "Event: … Kumquat films", "Kumquat films"]);
        const mail = line("john.doe@kumquat.org", ["kumquat"], "", "Email:");
        assert.deepEqual(mail.pre, ["john", ".doe", "@"]);
        assert.deepEqual([99, 11, 7, 5].map((w) => at(mail, w)), ["Email: john.doe@kumquat.org", "Email: …@kumquat.org", "…@kumquat.org", "kumquat.org"]);
        assert.deepEqual(line("关于气泡的 kumquat", ["kumquat"]).pre.length, 6, "a character at a time");
        const par = line("One (two three kumquat) four (five)", ["kumquat"]);
        assert.deepEqual([99, 5].map((w) => at(par, w)), ["One (two three kumquat) four (five)", "kumquat four (five)"]);
        // The opening bracket cut for good, before a long text or between two words far apart: its closing one is not there.
        const X = "word ".repeat(40);
        assert.notInclude(at(line("(" + X + "kumquat) end", ["kumquat"]), 999), ")");
        assert.strictEqual(at(line("alpha and then (some more words, beta) end", ["alpha", "beta"]), 999), "alpha … beta end");
        assert.strictEqual(at(line(X + "kumquat", ["kumquat"]), 999).slice(0, 6), "… word", "a space after the \"…\"");
        assert.strictEqual(line("smile :) kumquat :)", ["kumquat"]).rest.map((p) => p.text).join(""), "kumquat :)", "a bracket with no other one stays");
    });

    it("All Fields & Notes finds an event, a contact detail, a custom field, and the line says which; Names does not", async function () {
        const rec = wv._wvPeopleGetRec(R.Thoranel.id);
        const plain = (t) => String(t).replace(/[\u2068\u2069]/g, "");
        try {
            rec.events = [{ id: "e1", date: "2024-05-16", what: "Seminar", where: "Hydrohall", note: "splashing" }];
            rec.contact = [{ id: "c1", kind: "email", label: "work", value: "mj@quokka.example" }, { id: "c2", kind: "phone", label: "Assistante", value: "+33 1 69 33 00 00" },
                { id: "c3", kind: "address", label: "other", value: "12 rue du Wombat\nPalaiseau" }, { id: "c4", kind: "web", label: "home", value: "https://numbat.example/me" }];
            rec.custom = [{ id: "f1", label: "Coffee", value: "ristretto" }];
            await wv._wvPeopleSave([rec]);
            const cases = [
                ["hydrohall", "event", "Event 2024-05-16:", "Hydrohall"], ["splashing", "event", "Event 2024-05-16:", "splashing"], ["2024-05", "event", "Event 2024-05-16:", "2024"],
                ["quokka", "email", "Email:", "quokka"], ["assistante", "phone", "Phone (Assistante):", "Assistante"], ["wombat", "address", "Address:", "Wombat"],
                ["numbat", "web", "Website:", "numbat"], ["ristretto", "custom", "Coffee:", "ristretto"], ["coffee", "custom", "Coffee:", "Coffee"],
                // The middle of a word, as the search has always matched it.
                ["ombat", "address", "Address:", "ombat"],
            ];
            for (const [words, kind, field, mark] of cases) {
                type(words);
                assert.isOk(await wvT.waitFor(() => (rowIds().join() === R.Thoranel.id ? true : null), 4000, 30), "found by " + words + ": " + rowIds());
                const line = rowEls()[0].querySelector(".wv-pp-tnote");
                assert.isOk(line, "a line for " + words);
                assert.strictEqual(line.getAttribute("data-wv-pp-tnote"), kind, words);
                assert.isTrue(plain(line.textContent).replace(/\u00a0/g, " ").startsWith(field + " "), words + ": " + line.textContent);
                assert.include(Array.from(line.querySelectorAll("mark.wv-lf-hl")).map((m) => m.textContent), mark, words + " marked");
            }
            // "work", "home": the offered labels are not the user's words, they would list everybody.
            type("work");
            assert.isOk(await wvT.waitFor(() => (q(".wv-pp-none") ? true : null), 4000, 30), "an offered label is not searched");
            wv._wvPeopleSearchModeSet(win, "name");
            for (const words of ["quokka", "hydrohall", "ristretto"]) {
                type(words);
                assert.isOk(await wvT.waitFor(() => (q(".wv-pp-none") && view().q === words ? true : null), 4000, 30), "nobody in Names: " + words);
            }
        }
        finally {
            Zotero.Prefs.clear("weavero.people.searchMode");
            delete rec.events; delete rec.contact; delete rec.custom;
            await wv._wvPeopleSave([rec]);
            await reset();
        }
    });

    it("a row says why it is listed, for the words it does not show: a link, another name, an identifier, a tag, a column that is off", async function () {
        const plain = (t) => String(t).replace(/[\u2068\u2069]/g, "").replace(/\u00a0/g, " ");
        const made = [];
        const add = async (last, first, lines, over) => {
            const r = await wv._wvPeopleCreate(last, first);
            r.lines.push(...lines.map(([fact, value, source, status]) => ({ fact, value, source: source || "wikidata", status: status || "suggested" })));
            Object.assign(r, over || {});
            made.push(r);
            return r;
        };
        try {
            const M = await add("Marlow", "Bruno", []);
            const Q = await add("Quill", "Ada", [["link.advisor", "Bruno Marlow"], ["link.student", "Cleo Fenwick"], ["name.other", "Ada Thistlewood", "wikidata"], ["institution", "Kestrel University", "orcid", "confirmed"],
                ["phd.institution", "Osprey Institute"], ["orcid", "0000-0002-1825-0097", "orcid", "confirmed"], ["web", "https://numbat.example/ada", "orcid", "confirmed"]], { tags: ["soap films"], notes: "Asked about foam" });
            await wv._wvPeopleSave(made);
            // What the search says of Ada's row, once the list shows `ids`.
            const lineOf = async (words, ids) => {
                type(words);
                const want = ids.map((r) => r.id).sort().join();
                assert.isOk(await wvT.waitFor(() => (view().q === words && rowIds().sort().join() === want ? true : null), 4000, 30), "found by " + words + ": " + rowIds());
                const of = (r) => rowEls().find((e) => e.getAttribute("data-wv-pp-person") === r.id).querySelector(".wv-pp-tnote");
                for (const r of ids) if (r !== Q) assert.isNull(of(r), "a row that shows the word says nothing more: " + words);
                return ids.includes(Q) ? of(Q) : null;
            };
            const says = async (words, ids, kind, text, marks) => {
                const l = await lineOf(words, ids);
                assert.isOk(l, "a line for " + words);
                assert.strictEqual(l.getAttribute("data-wv-pp-tnote"), kind, words);
                assert.strictEqual(plain(l.textContent), text, words);
                assert.deepEqual(Array.from(l.querySelectorAll("mark.wv-lf-hl")).map((m) => m.textContent), marks, words + " marked");
                assert.strictEqual(plain(l.getAttribute("title")), text, "the tooltip: " + words);
            };
            await says("marlow", [M, Q], "fact", "PhD advisor: Bruno Marlow", ["Marlow"]);
            await says("quill marlow", [Q], "fact", "PhD advisor: Bruno Marlow", ["Marlow"]);
            await says("fenwick", [Q], "fact", "PhD student: Cleo Fenwick", ["Fenwick"]);
            await says("thistle", [Q], "name", "Other name: Ada Thistlewood", ["Thistle"]);
            await says("osprey", [Q], "fact", "PhD institution: Osprey Institute", ["Osprey"]);
            await says("1825", [Q], "fact", "ORCID: 0000-0002-1825-0097", ["1825"]);
            await says("numbat", [Q], "fact", "Web page: https://numbat.example/ada", ["numbat"]);
            await says("soap", [Q], "tag", "Tag: soap films", ["soap"]);
            // In view: the name, a column that is on; the same word with its column off.
            assert.isNull(await lineOf("quill", [Q]), "the name");
            assert.isNull(await lineOf("kestrel", [Q]), "the Institution column");
            wv._wvPeopleColToggle(win, "institution");
            await wvT.waitFor(() => (rowEls().length && !rowEls()[0].querySelector("[data-wv-pp-col='institution']") ? true : null), 4000, 30);
            await says("kestrel", [Q], "fact", "Institution: Kestrel University", ["Kestrel"]);
            wv._wvPeopleColReset(win);
            wv._wvPeopleColToggle(win, "tags");
            await wvT.waitFor(() => (rowEls().length && rowEls()[0].querySelector("[data-wv-pp-col='tags']") ? true : null), 4000, 30);
            assert.isNull(await lineOf("soap", [Q]), "the Tags column");
            wv._wvPeopleColReset(win);
            // Two words in two places the row does not show: both, the tooltip a line each.
            const two = await lineOf("marlow foam", [Q]);
            assert.strictEqual(plain(two.textContent), "Asked about foam · PhD advisor: Bruno Marlow");
            assert.strictEqual(plain(two.getAttribute("title")), "Asked about foam\nPhD advisor: Bruno Marlow");
            // Names: another form of the name has its line; an advisor does not list anybody.
            wv._wvPeopleSearchModeSet(win, "name");
            await says("thistle", [Q], "name", "Other name: Ada Thistlewood", ["Thistle"]);
            assert.isNull(await lineOf("marlow", [M]));
        }
        finally {
            Zotero.Prefs.clear("weavero.people.searchMode");
            try { wv._wvPeopleColReset(win); } catch (e) {}
            for (const r of made) await wv._wvPeopleRemove(r.id);
            await reset();
        }
    });

    it("the search on 5000 researchers with notes, events, contact details and custom fields", function () {
        const lib = wvT.lib();
        for (const f of ["wvPpListFilter", "wvPpInfos", "wvPpNewRecord"]) if (!lib || typeof lib[f] !== "function") wvT.absent("Zotero.Weavero.lib." + f);
        const WORDS = "drop jet film bubble impact surface vortex ring splash liquid pool wave crown sheet neck cavity ridge sound image speed".split(" ");
        const some = (n, i) => { let o = ""; for (let k = 0; k < n; k++) o += (k ? " " : "") + WORDS[(i * 7 + k * 13) % WORDS.length]; return o; };
        const made = () => {
            const out = [];
            for (let i = 0; i < 5000; i++) {
                const r = lib.wvPpNewRecord("p-big" + i, "Name" + i, "First" + (i % 97));
                r.lines.push({ fact: "institution", value: "Institute " + some(2, i), source: "me", status: "chosen" });
                if (i % 2) r.notes = some(50, i);
                if (i % 3 === 0) r.events = [0, 1, 2].map((k) => ({ id: "e" + k, date: "2024-0" + (k + 1), what: "Seminar " + some(3, i + k), where: some(2, i), note: some(8, i + k) }));
                r.contact = [{ id: "a", kind: "email", label: "work", value: "name" + i + "@example.org" }, { id: "b", kind: "address", label: "work", value: some(6, i) }];
                r.custom = [{ id: "f", label: "Topic", value: some(3, i) }];
                out.push(r);
            }
            return out;
        };
        // The first search folds every record's text; the next keystrokes read it back. The median of five each.
        const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
        const now = () => win.performance.now();
        const first = [], next = [];
        for (let n = 0; n < 5; n++) {
            const recs = made(), infos = lib.wvPpInfos(recs);
            const run = (text) => { const t0 = now(); const l = lib.wvPpListFilter(recs, infos, { show: "all", q: text, filters: {}, mode: "all" }, null); const t = now() - t0; assert.isAbove(l.length, 0, text); return t; };
            first.push(run("cavity"));
            for (const t of ["cavity r", "cavity ri", "cavity ridge"]) next.push(run(t));
        }
        const f = med(first), k = med(next);
        this.test.title += " -- first search " + f.toFixed(0) + " ms, next keystrokes " + k.toFixed(1) + " ms";
        // Far above both trees' figures: a search gone quadratic, not a slow machine.
        assert.isBelow(f, 4000);
        assert.isBelow(k, 1000);
    });

    it("nobody found: the words and the mode searched; in Names, one click searches All Fields & Notes", async function () {
        try {
            type("aze");
            assert.isOk(await wvT.waitFor(() => (q(".wv-pp-none") ? true : null), 4000, 30));
            let none = q(".wv-pp-none");
            assert.strictEqual(none.getAttribute("data-wv-pp-none"), "search");
            assert.strictEqual(none.textContent.replace(/[⁨⁩]/g, ""), "Nobody matches “aze” in All Fields & Notes.");
            assert.isNull(none.querySelector("button"), "already the broad mode: no switch");
            wv._wvPeopleSearchModeSet(win, "name");
            type("testtest");
            assert.isOk(await wvT.waitFor(() => { const n = q(".wv-pp-none"); return n && n.getAttribute("data-wv-pp-mode") === "name" ? true : null; }, 4000, 30));
            none = q(".wv-pp-none");
            assert.include(none.textContent.replace(/[⁨⁩]/g, ""), "Nobody matches “testtest” in Names.");
            const b = none.querySelector("button[data-wv-pp-act='search-broad']");
            assert.isOk(b, "the switch");
            assert.strictEqual(b.textContent, "Search All Fields & Notes");
            b.click();
            assert.isOk(await wvT.waitFor(() => (rowIds().join() === R.Lostrel.id ? true : null), 4000, 30), "one click: found by the note");
            assert.strictEqual(Zotero.Prefs.get("weavero.people.searchMode"), "all");
            assert.strictEqual(field().value, "testtest", "the words kept");
        }
        finally {
            Zotero.Prefs.clear("weavero.people.searchMode");
            await reset();
        }
    });

    it("the clear x shows with text and clears; Escape clears too", async function () {
        try {
            type("lostrel");
            assert.isOk(await wvT.waitFor(() => (rowEls().length === 1 ? true : null), 4000, 30));
            const icons = () => field().shadowRoot.querySelector(".textbox-search-icons");
            assert.strictEqual(icons().selectedIndex, 1, "the redrawn field shows its clear x");
            const clear = field().shadowRoot.querySelector(".textbox-search-clear");
            const cr = clear.getBoundingClientRect();
            assert.isAbove(cr.width, 0, "the x drawn");
            clear.click();
            assert.isOk(await wvT.waitFor(() => (rowEls().length === 3 && view().q === "" ? true : null), 4000, 30), "the x cleared the search");
            type("birrel");
            assert.isOk(await wvT.waitFor(() => (rowEls().length === 1 ? true : null), 4000, 30));
            const s = field();
            s.focus();
            s.inputField.dispatchEvent(new win.KeyboardEvent("keypress", { key: "Escape", keyCode: 27, bubbles: true, cancelable: true }));
            assert.isOk(await wvT.waitFor(() => (rowEls().length === 3 && view().q === "" ? true : null), 4000, 30), "Escape cleared it");
            assert.strictEqual(field().value, "");
        }
        finally { await reset(); }
    });

    it("the funnel beside the field, 4 px after it, as the library's; the field's size, mode button and magnifier as the library's quick search", async function () {
        const box = q(".wv-pp-qs"), s = field(), f = box.nextElementSibling;
        assert.isOk(f && f.classList.contains("wv-pp-rfunnel"), "the funnel right after the field's box");
        const sr = s.getBoundingClientRect(), fr = f.getBoundingClientRect(), br = box.getBoundingClientRect();
        assert.closeTo(fr.left - br.right, 4, 0.5, "the funnel 4 px after the field: " + JSON.stringify([br.right, fr.left]));
        assert.deepEqual([Math.round(fr.width), Math.round(fr.height)], [28, 28], "at its toolbar size");
        assert.closeTo((fr.top + fr.bottom) / 2, (sr.top + sr.bottom) / 2, 0.5, "centred in the field's height");
        assert.closeTo(br.width, sr.width, 0.5, "the field fills its box");
        // Zotero's field grows to 300 px while the toolbar has room (_quickSearchTextbox.scss: flex-grow, max-width).
        const gap = q(".wv-pp-main > .wv-pp-tb .wv-pp-tbspace").getBoundingClientRect().width;
        if (gap > 1) assert.isAbove(br.width, 146, "it grows with the toolbar: " + JSON.stringify([br.width, gap]));
        assert.isAtMost(br.width, 300.5, "to 300 px at most");
        const ours = (() => {
            const btn = q(".wv-pp-qs > .wv-pp-qsdrop").shadowRoot.querySelector("button");
            const sign = s.shadowRoot.querySelector(".textbox-search-sign");
            const b = btn.getBoundingClientRect(), g = sign.getBoundingClientRect();
            return { h: sr.height, btn: [b.left - sr.left, b.top - sr.top, b.width, b.height], sign: [g.left - sr.left, g.top - sr.top, g.width, g.height], pad: win.getComputedStyle(s).paddingInlineEnd };
        })();
        assert.strictEqual(Math.round(ours.h), 28, "28 px tall");
        // The library tab's own field, measured the same way.
        const Z = win.Zotero_Tabs;
        const peopleTab = Z.selectedID;
        let lib = null;
        try {
            Z.select("zotero-pane");
            lib = await wvT.waitFor(() => {
                const qs = doc.getElementById("zotero-tb-search-textbox");
                const host = doc.getElementById("zotero-tb-search-dropmarker");
                if (!qs || !host || !qs.getBoundingClientRect().width) return null;
                const r = qs.getBoundingClientRect();
                const b = host.shadowRoot.querySelector("button").getBoundingClientRect();
                const g = qs.shadowRoot.querySelector(".textbox-search-sign").getBoundingClientRect();
                const wf = doc.getElementById("wv-filter-tb-button"), box2 = doc.getElementById("zotero-tb-search");
                return { gap: wf && wf.getBoundingClientRect().width ? wf.getBoundingClientRect().left - box2.getBoundingClientRect().right : null, h: r.height, btn: [b.left - r.left, b.top - r.top, b.width, b.height], sign: [g.left - r.left, g.top - r.top, g.width, g.height] };
            }, 4000, 30);
        }
        finally { Z.select(peopleTab); }
        assert.isOk(lib, "the library's quick search measured");
        assert.closeTo(ours.h, lib.h, 0.5, "the same height: " + JSON.stringify([ours, lib]));
        assert.isNotNull(lib.gap, "fixture: Weavero's funnel in the library's toolbar");
        assert.closeTo(fr.left - br.right, lib.gap, 0.5, "the funnel as far from its field as the library's: " + lib.gap);
        for (let i = 0; i < 4; i++) assert.closeTo(ours.btn[i], lib.btn[i], 0.5, "the mode button as the library's (" + i + "): " + JSON.stringify([ours.btn, lib.btn]));
        for (let i = 0; i < 4; i++) assert.closeTo(ours.sign[i], lib.sign[i], 0.5, "the magnifier as the library's (" + i + "): " + JSON.stringify([ours.sign, lib.sign]));
    });

    it("\"With notes N\" in Fix and manage lists everyone with a note", async function () {
        try {
            const nav = () => q("[data-wv-pp-navgrp='manage'] [data-wv-pp-nav='notes']");
            assert.isOk(nav(), "under Fix and manage");
            assert.match(nav().textContent, /With notes\D*1/, "its count: " + nav().textContent);
            nav().click();
            assert.isOk(await wvT.waitFor(() => (rowIds().join() === R.Lostrel.id ? true : null), 4000, 30), "Lostrel alone: " + rowIds());
            assert.strictEqual(view().fix, "notes");
        }
        finally { await reset(); }
    });

    it("the side pane's Notes: the note shown, edited in place and saved; nothing written, a quiet \"Add a note…\"", async function () {
        const pane = () => q(".wv-pp-pane");
        const notes = () => pane() && pane().querySelector("[data-wv-pp-sec='pane-notes'] editable-text[data-wv-pp-panenotes]");
        const show = async (id) => { const v = view(); v.checked = new Set(); v.paneSel = id; redraw(); return wvT.waitFor(() => (notes() && pane().getAttribute("data-wv-pp-pane") !== "none" ? notes() : null), 4000, 30); };
        try {
            let ed = await show(R.Lostrel.id);
            assert.isOk(ed, "the Notes section in the pane");
            const sec = ed.closest("collapsible-section");
            assert.isOk(sec && sec.hasAttribute("open"), "Zotero's collapsible section, open");
            assert.strictEqual(sec.getAttribute("label"), "Notes");
            assert.include(ed.value, "TestTest", "the note shown");
            ed = await show(R.Birrel.id);
            assert.strictEqual(ed.value, "", "Birrel has none");
            assert.strictEqual(ed.getAttribute("placeholder"), "Add a note…", "the quiet line");
            assert.isBelow(ed.getBoundingClientRect().height, 40, "one line, no empty box: " + ed.getBoundingClientRect().height);
            ed.focus();
            ed.value = "Asked about the cavity data";
            ed.dispatchEvent(new win.Event("input", { bubbles: true }));
            ed.blur();
            // The file read again until it holds the note (waitFor takes no promise: the read's result kept aside).
            let txt = "", reading = false;
            assert.isOk(await wvT.waitFor(() => {
                if (!reading) { reading = true; IOUtils.readUTF8(storePath()).then((t) => { txt = t; reading = false; }, () => { reading = false; }); }
                return txt.includes("Asked about the cavity data") ? true : null;
            }, 6000, 60), "saved to people.json");
            assert.strictEqual(wv._wvPeopleGetRec(R.Birrel.id).notes, "Asked about the cavity data");
            // Now found by the search, and counted in With notes.
            const v = view();
            v.paneSel = null;
            redraw();
            type("cavity");
            assert.isOk(await wvT.waitFor(() => (rowIds().join() === R.Birrel.id ? true : null), 4000, 30), "found by the new note: " + rowIds());
            assert.match(q("[data-wv-pp-nav='notes']").textContent, /With notes\D*2/);
        }
        finally {
            const r = wv._wvPeopleGetRec(R.Birrel.id);
            if (r) { r.notes = ""; await wv._wvPeopleSave([r]); }
            await reset();
        }
    });

    /** With WV_TEST_OUT: the tab, light and dark, in <WV_TEST_OUT>/panenote/. */
    const shotRoot = async (state, el) => {
        const out = Services.env.get("WV_TEST_OUT"), DARK = "ui.systemUsesDarkTheme";
        if (!out) return;
        const dir = PathUtils.join(out, "panenote");
        await IOUtils.makeDirectory(dir, { createAncestors: true });
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref(DARK, dark);
                await wvT.sleep(350);   // fixed-wait: the theme settles before the picture.
                el().scrollIntoView({ block: "center" });
                await wvT.sleep(150);   // fixed-wait: the scroll painted.
                const r = root().getBoundingClientRect();
                const bmp = await win.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(r.left, r.top, r.width, Math.min(r.height, 900)), 1, "white");
                const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                c.width = bmp.width; c.height = bmp.height;
                c.getContext("2d").drawImage(bmp, 0, 0);
                const blob = await new Promise((res) => c.toBlob(res, "image/png"));
                await IOUtils.write(PathUtils.join(dir, state + "-" + (dark ? "dark" : "light") + "-z" + String(Services.appinfo.version).split(".")[0] + ".png"), new Uint8Array(await blob.arrayBuffer()));
            }
        }
        finally { Services.prefs.clearUserPref(DARK); }
    };

    // rev-people-pane, findings 1 and 6 (pplrev141, 2026-12-23).
    it("the side pane's Notes: a click in and out leaves a newer note as it is; a note that cannot be written is said there", async function () {
        const pane = () => q(".wv-pp-pane"), box = () => pane() && pane().querySelector("[data-wv-pp-sec='pane-notes']");
        const field = () => box() && box().querySelector("[data-wv-pp-panenotes]"), said = () => box() && box().querySelector(".wv-pp-noteerr");
        const r = wv._wvPeopleGetRec(R.Birrel.id), quiet = Object.getOwnPropertyDescriptor(wv, "_wvPeopleSaveQuiet");
        const back = () => { if (quiet) Object.defineProperty(wv, "_wvPeopleSaveQuiet", quiet); else delete wv._wvPeopleSaveQuiet; };
        try {
            r.notes = "First words";
            const v = view(); v.checked = new Set(); v.paneSel = r.id; redraw();
            assert.isOk(await wvT.waitFor(() => (field() && field().value === "First words" ? true : null), 4000, 30), "the note in the pane");
            // Written in another place, with nothing drawn again here.
            r.notes = "First words, and more";
            field().focus();
            field().blur();
            assert.strictEqual(r.notes, "First words, and more");
            assert.isNull(said(), "nothing to say");
            wv._wvPeopleSaveQuiet = async () => false;
            const ed = field();
            ed.focus();
            ed.value = "Typed while the disk is full";
            ed.dispatchEvent(new win.Event("input", { bubbles: true }));
            ed.blur();
            assert.isOk(await wvT.waitFor(() => said(), 4000, 30), "the pane says it is not saved");
            assert.isAbove(said().getBoundingClientRect().height, 0, "in sight");
            const under = () => { const f = field().getBoundingClientRect(), l = said().getBoundingClientRect(); return f.top >= l.bottom - 0.5 && f.width > 0.9 * l.width; };
            assert.isTrue(under(), "over the note, which keeps its width");
            assert.strictEqual(field().value, "Typed while the disk is full", "the text stays");
            redraw();
            assert.isOk(await wvT.waitFor(() => said(), 4000, 30), "and after a redraw");
            await shotRoot("unsaved", said);
            back();
            await wv._wvPpNoteFlush();
            assert.isOk(await wvT.waitFor(() => (said() ? null : true), 4000, 30), "written: the line goes");
        }
        finally { back(); r.notes = ""; await wv._wvPpNoteFlush(); await wv._wvPeopleSave([r]); await reset(); }
    });
});
