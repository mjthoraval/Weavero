/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, wvT, PathUtils, IOUtils, Services */

// The user's OpenAlex and Semantic Scholar keys, encrypted with the system's key store as Zotero's own sync key
// (keystore141, MJT 2026-12-24). Guards:
//  - a key kept as text is moved once, by itself; the text is emptied only after the encrypted one opened to the same key;
//    a store that refuses, or gives something else back, leaves it as it was and in use, without a question;
//  - at a start on Linux the store is not asked anything (a locked keyring would ask for its password); a request, or the
//    field in Settings, asks it;
//  - a request made before the key is open waits for it; an encrypted text is never sent;
//  - a key this computer cannot open: requests go without it, Settings says so once under its field, the text stays until
//    another key is typed; a store that does not answer: said, and Check asks again; Remove, after that line, takes such a
//    key away, an empty field never does;
//  - a key typed and refused by the store: Zotero's own question; No: used until Zotero closes, and said;
//  - a key typed is kept when Settings closes with the field not left; Zotero closing waits for a key being stored;
//  - neither the key nor its encrypted text is in a debug line or an error.
// The store here is the suite's (000-helpers.spec.js wvT.keyStore), never the computer's. The keys are made-up strings and
// Zotero.HTTP.request is stubbed for both services. The rules one by one: test/unit/key-vault.unit.ts. Backups, exports and
// Reset Settings copies: backups.spec.js, prefs-reset.spec.js.

describe("Weavero — the user's keys in the system's key store", function () {
    this.timeout(90000);
    const ks = wvT.keyStore;
    const HOST = { openalex: "https://api.openalex.org/", s2: "https://api.semanticscholar.org/" };
    const FIELD = { openalex: "wv-oa-key", s2: "wv-s2-key" };
    const BOTH = ["openalex", "s2"];
    const ONE = "wvFAKEkey1234", TWO = "wvFAKEkey5678";
    const LOST = "The saved key cannot be opened on this computer: type it again.";
    const SESSION = "Not saved: this key is used until you close Zotero.";
    let wv, names, pw = null, asked, logged, origRequest, origDebug;
    /** The services answer once it is done. @type {Promise<void>|null} */
    let gate = null;
    const txt = (e) => String((e && e.textContent) || "").replace(/[⁨⁩]/g, "");
    const $ = (id) => /** @type {any} */ (pw.document.getElementById(id));
    const clear = (s) => Zotero.Prefs.get(names[s].clear), sealed = (s) => Zotero.Prefs.get(names[s].sealed);
    /** An encrypted key as a start of Zotero finds it: not opened yet. */
    const found = (s, text) => { Zotero.Prefs.set(names[s].sealed, text); assert.strictEqual(wv._wvKeyState(s), "closed", "fixture"); };
    const inHeader = (a) => (a.headers.Authorization || "").replace(/^Bearer /, "") || a.headers["x-api-key"] || "";
    /** The key a request to `s` leaves with, "" for none. */
    const sent = async (s) => {
        const url = HOST[s] + (s === "s2" ? "graph/v1/author/1" : "authors/A1"), n = asked.length;
        await wv._wvPeopleGet(url);
        // Settings' own check of the key may leave meanwhile.
        const mine = asked.slice(n).filter((a) => a.url === url);
        assert.lengthOf(mine, 1, "one request");
        return inHeader(mine[0]);
    };
    const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
    const open = async () => {
        assert.ok(await wvT.waitFor(() => (prefsOpen() ? null : true), 8000, 50), "no Settings window left");
        pw = Zotero.Utilities.Internal.openPreferences("general");
        const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
        assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50), "Weavero's pane registered");
        await pw.Zotero_Preferences.navigateToPane(paneID());
        assert.ok(await wvT.waitFor(() => { const i = $("wv-s2-key"); return i && i._wvBound && txt($("wv-s2-key-desc")) ? true : null; }, 15000, 50), "the fields bound");
        // Every group unfolded, as a Settings search shows them.
        pw.document.querySelector(".wv-pane").classList.add("wv-searching");
        // Bound is not shown: Zotero may still be loading the pane, and a field in a hidden one takes no focus.
        const hidden = () => BOTH.filter((s) => !$(FIELD[s]).getClientRects().length);
        assert.ok(await wvT.waitFor(() => (hidden().length ? null : true), 15000, 20), "the fields shown, not: " + hidden());
    };
    const close = async () => {
        try { if (pw) pw.close(); } catch (e) {}
        pw = null;
        await wvT.waitFor(() => (prefsOpen() ? null : true), 8000, 50);
    };
    const field = (s) => $(FIELD[s]), kept = (s) => txt($(FIELD[s] + "-kept")), button = (s) => $(FIELD[s] + "-check");
    const says = (s, want) => wvT.waitFor(() => (kept(s) === want ? true : null), 6000, 20);
    const type = (s, v) => { field(s).value = v; field(s).dispatchEvent(new pw.Event("change", { bubbles: true })); };

    before(function () {
        wv = wvT.plugin();
        names = wvT.lib().WV_KEY_SERVICES || wvT.absent("WV_KEY_SERVICES");
        for (const m of ["_wvKeysStart", "_wvKeyText", "_wvKeyState", "_wvKeyUnlock", "_wvKeyPut", "_wvPeopleGet"]) wvT.method(m);
        assert.notStrictEqual(/** @type {any} */ (Zotero).OSKeyStore, ks.real, "the suite's store, never this computer's");
    });
    beforeEach(function () {
        asked = []; logged = []; gate = null;
        origRequest = Zotero.HTTP.request; origDebug = Zotero.debug;
        Zotero.HTTP.request = /** @type {any} */ (async (method, url, opts, ...rest) => {
            if (!Object.values(HOST).some((h) => String(url).startsWith(h))) return origRequest.call(Zotero.HTTP, method, url, opts, ...rest);
            asked.push({ url: String(url), headers: Object.assign({}, opts && opts.headers) });
            if (gate) await gate;
            return { status: 200, response: {}, getResponseHeader: () => null };
        });
        Zotero.debug = function (m, ...rest) { logged.push(typeof m === "string" ? m : String((m && m.message) || m) + JSON.stringify(m)); return origDebug.call(this, m, ...rest); };
        ks.reset();
        for (const s of BOTH) wvT.key(s, "");
    });
    afterEach(async function () {
        await close();
        ks.reset();
        for (const s of BOTH) wvT.key(s, "");
        Zotero.Prefs.set("weavero.keyChecks", "{}");
        Zotero.HTTP.request = origRequest; Zotero.debug = origDebug;
        for (const l of logged) {
            // The runner's report of a case, which quotes what a red one compared: not a line of Weavero's or Zotero's.
            if (/^HTTP POST "\{"type":"/.test(l)) continue;
            for (const t of [ONE, TWO, "oskv1:"]) assert.notInclude(l, t, "nothing of a key in a debug line");
        }
        for (const a of asked) {
            assert.notInclude(a.url, "wvFAKE");
            assert.notInclude(JSON.stringify(a.headers), "oskv1:", "an encrypted text is never sent");
        }
    });
    after(function () { try { Services.prefs.clearUserPref("ui.systemUsesDarkTheme"); } catch (e) {} });

    it("Zotero's own store has what Weavero uses of it, and its words", function () {
        for (const m of ["encrypt", "decrypt", "confirmUnencryptedFallback"]) assert.isFunction(ks.real && ks.real[m], m);
        const said = ["os-keystore-read-unrecoverable", "os-keystore-read-failed", "os-keystore-migrate-failed"].map((id) => Zotero.getString(id));
        for (const s of said) { assert.match(s, / /, "a sentence"); assert.notMatch(s, /os-keystore/); }
        assert.lengthOf([...new Set(said)], 3, "each its own");
    });

    it("kept as text by an earlier build: moved at a start, by itself, and sent the whole time; a second start does nothing", async function () {
        ks.mode = "slow";
        for (const s of BOTH) Zotero.Prefs.set(names[s].clear, ONE + s);
        wv._wvKeysStart(false);
        for (const s of BOTH) assert.strictEqual(await sent(s), ONE + s, s + ", while it is being moved");
        for (const s of BOTH) assert.deepEqual([clear(s), sealed(s)], [ONE + s, ""], s + ": nothing changed yet");
        ks.mode = "ok"; ks.free();
        for (const s of BOTH) {
            assert.ok(await wvT.waitFor(() => (wv._wvKeyState(s) === "open" ? true : null), 5000, 10), s);
            assert.deepEqual([clear(s), sealed(s)], ["", ks.seal(ONE + s)], s + ": moved");
            assert.strictEqual(await sent(s), ONE + s, s + ", moved");
        }
        assert.strictEqual(ks.asked, 0, "no question");
        const n = ks.calls.length;
        wv._wvKeysStart(false);
        assert.lengthOf(ks.calls, n);
    });

    for (const [how, mode] of [["refuses", "refuses"], ["gives another text back", "other"]]) {
        it("kept as text, and the store " + how + ": it stays, it is sent, no question; said in Settings; asked again, it is moved", async function () {
            ks.mode = mode;
            Zotero.Prefs.set(names.openalex.clear, ONE);
            await wv._wvKeyUnlock("openalex");
            assert.deepEqual([clear("openalex"), sealed("openalex")], [ONE, ""]);
            const n = ks.calls.length;
            for (let i = 0; i < 2; i++) assert.strictEqual(await sent("openalex"), ONE);
            assert.lengthOf(ks.calls, n, "one try a session");
            await open();
            assert.strictEqual(field("openalex").value, ONE);
            assert.ok(await says("openalex", Zotero.getString("os-keystore-migrate-failed")), kept("openalex"));
            assert.strictEqual(ks.asked, 0, "no question");
            ks.mode = "ok";
            await wv._wvKeyUnlock("openalex", true);
            assert.deepEqual([clear("openalex"), sealed("openalex")], ["", ks.seal(ONE)]);
            assert.ok(await says("openalex", ""), kept("openalex"));
        });
    }

    it("a start on Linux asks the store nothing; the first request does, once", async function () {
        for (const s of BOTH) found(s, ks.seal(ONE + s));
        wv._wvKeysStart(true);
        await wvT.sleep(150); // fixed-wait: nothing is expected to happen.
        assert.deepEqual(ks.calls, []);
        for (const s of BOTH) assert.strictEqual(await sent(s), ONE + s);
        for (const s of BOTH) assert.strictEqual(await sent(s), ONE + s);
        assert.deepEqual(ks.calls, ["decrypt", "decrypt"], "once each");
        // Elsewhere the start opens them.
        found("openalex", ks.seal(TWO));
        wv._wvKeysStart(false);
        assert.ok(await wvT.waitFor(() => (wv._wvKeyText("openalex") === TWO ? true : null), 5000, 10));
    });

    it("a request made before the key is open waits for it, then leaves with it", async function () {
        ks.mode = "slow";
        for (const s of BOTH) {
            found(s, ks.seal(ONE + s));
            const n = asked.length, p = sent(s);
            await wvT.sleep(300); // fixed-wait: nothing is expected to happen.
            assert.lengthOf(asked, n, s + ": not sent yet");
            assert.isTrue(wv._wvKeyHas(s), "a key not open yet is a key");
            ks.free();
            assert.strictEqual(await p, ONE + s);
        }
    });

    it("encrypted on another computer: requests go without it, one line in Settings, the text stays until another key is typed", async function () {
        for (const s of BOTH) {
            const other = ks.seal(ONE, "pc2");
            found(s, other);
            assert.strictEqual(await sent(s), "", s);
            assert.strictEqual(await sent(s), "", s);
            assert.strictEqual(sealed(s), other, "not destroyed");
            assert.isFalse(wv._wvKeyHas(s), "counts as no key");
        }
        assert.deepEqual(ks.calls, ["decrypt", "decrypt"], "tried once each");
        await open();
        for (const s of BOTH) {
            assert.strictEqual(field(s).value, "");
            assert.ok(await says(s, LOST), kept(s));
        }
        assert.strictEqual(ks.asked, 0, "no question");
        // Left without a word typed: nothing changes.
        type("s2", "");
        assert.strictEqual(sealed("s2"), ks.seal(ONE, "pc2"));
        type("s2", TWO);
        assert.ok(await wvT.waitFor(() => (sealed("s2") === ks.seal(TWO) ? true : null), 5000, 20), "the typed one takes its place");
        assert.ok(await says("s2", ""), kept("s2"));
        assert.strictEqual(await sent("s2"), TWO);
        assert.strictEqual(kept("openalex"), LOST, "the other one as it was");
    });

    it("the store does not answer: requests go without the key, Settings says so; Check asks again and the key is back", async function () {
        ks.mode = "refuses";
        found("openalex", ks.seal(ONE));
        assert.strictEqual(await sent("openalex"), "");
        await open();
        assert.ok(await says("openalex", Zotero.getString("os-keystore-read-failed")), kept("openalex"));
        assert.strictEqual(field("openalex").value, "");
        assert.isFalse(button("openalex").hidden, "Check is there");
        assert.strictEqual(ks.calls.length, 1, "Settings opened: not asked a second time");
        ks.mode = "ok";
        const n = asked.length;
        button("openalex").click();
        assert.ok(await wvT.waitFor(() => (field("openalex").value === ONE ? true : null), 5000, 20), "the key is back in its field");
        assert.ok(await wvT.waitFor(() => (asked.length > n ? true : null), 5000, 20), "and checked");
        assert.strictEqual(inHeader(asked[n]), ONE);
        assert.strictEqual(kept("openalex"), "");
        assert.strictEqual(sealed("openalex"), ks.seal(ONE), "as it was");
    });

    /** One key of another computer, and one the store does not answer for. */
    const unopened = async () => {
        found("openalex", ks.seal(ONE, "pc2"));
        await wv._wvKeyUnlock("openalex");
        ks.mode = "refuses";
        found("s2", ks.seal(ONE));
        await wv._wvKeyUnlock("s2");
        assert.deepEqual(BOTH.map((s) => wv._wvKeyState(s)), ["lost", "shut"], "fixture");
    };
    const remove = (s) => $(FIELD[s] + "-remove") || wvT.absent(FIELD[s] + "-remove");

    it("Remove, after the line: there while a key cannot be opened and none is being typed, only then", async function () {
        await open();
        for (const s of BOTH) assert.isTrue(remove(s).hidden, s + ": no key");
        for (const s of BOTH) type(s, ONE);
        assert.ok(await wvT.waitFor(() => (BOTH.every((s) => wv._wvKeyState(s) === "open") ? true : null), 5000, 20));
        for (const s of BOTH) assert.isTrue(remove(s).hidden, s + ": a key in the field is emptied there");
        await close();
        for (const s of BOTH) wvT.key(s, "");
        await unopened();
        await open();
        for (const s of BOTH) {
            assert.isFalse(remove(s).hidden, s + ": not opened");
            assert.strictEqual(txt(remove(s)), "Remove");
            assert.isAtLeast(remove(s).getBoundingClientRect().top, field(s).getBoundingClientRect().bottom - 1, s + ": under the row of Check, never where Check was");
            field(s).value = "x"; field(s).dispatchEvent(new pw.Event("input", { bubbles: true }));
            assert.isTrue(remove(s).hidden, s + ": another one being typed");
            field(s).value = ""; field(s).dispatchEvent(new pw.Event("input", { bubbles: true }));
            assert.isFalse(remove(s).hidden, s);
        }
    });

    it("a key that cannot be opened is never removed by an empty field: left, Enter, a key begun and wiped, Settings closed", async function () {
        await unopened();
        const was = BOTH.map(sealed);
        await open();
        for (const s of BOTH) {
            const f = field(s);
            f.focus();
            f.dispatchEvent(new pw.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
            type(s, "");
            f.value = "x"; f.dispatchEvent(new pw.Event("input", { bubbles: true }));
            type(s, "");
            f.blur();
        }
        assert.deepEqual(BOTH.map(sealed), was);
        await close();
        assert.deepEqual(BOTH.map(sealed), was, "Settings closed");
        assert.deepEqual(BOTH.map((s) => wv._wvKeyState(s)), ["lost", "shut"]);
    });

    it("Remove takes that key away, and only that one: nothing left, no line, the store not asked", async function () {
        await unopened();
        await open();
        const n = ks.calls.length, other = sealed("s2");
        remove("openalex").click();
        assert.strictEqual(sealed("openalex"), "");
        assert.strictEqual(sealed("s2"), other, "the other service's stays");
        assert.strictEqual(pw.document.activeElement, field("openalex"), "the keyboard is in the field");
        remove("s2").click();
        for (const s of BOTH) {
            assert.deepEqual([clear(s), sealed(s), wv._wvKeyState(s), field(s).value], ["", "", "none", ""], s);
            assert.ok(await says(s, ""), kept(s));
            assert.deepEqual([remove(s).hidden, button(s).hidden], [true, true], s + ": no button left");
            assert.strictEqual(await sent(s), "", s);
        }
        assert.lengthOf(ks.calls, n, "the store is not asked");
        assert.strictEqual(ks.asked, 0, "no question");
    });

    it("typed: encrypted, never kept as text; emptied: nothing left", async function () {
        await open();
        for (const s of BOTH) {
            type(s, "  " + ONE + s + " ");
            assert.strictEqual(clear(s), "", "not as text, not even for a moment");
            assert.ok(await wvT.waitFor(() => (sealed(s) === ks.seal(ONE + s) ? true : null), 5000, 20), s);
            assert.deepEqual([clear(s), kept(s), field(s).value], ["", "", ONE + s]);
            type(s, "");
            assert.deepEqual([clear(s), sealed(s), wv._wvKeyState(s)], ["", "", "none"]);
        }
        assert.strictEqual(ks.asked, 0);
    });

    it("typed, and the store refuses: Zotero's question; No: used until Zotero closes, and said; Yes: kept as text", async function () {
        ks.mode = "refuses";
        await open();
        type("openalex", ONE);
        assert.ok(await says("openalex", SESSION), kept("openalex"));
        assert.strictEqual(ks.asked, 1);
        assert.deepEqual([clear("openalex"), sealed("openalex")], ["", ""], "not kept");
        assert.strictEqual(await sent("openalex"), ONE, "used");
        assert.strictEqual(field("openalex").value, ONE);
        ks.yes = true;
        type("openalex", TWO);
        assert.ok(await wvT.waitFor(() => (clear("openalex") === TWO ? true : null), 5000, 20), "kept as text");
        assert.strictEqual(ks.asked, 2);
        assert.strictEqual(sealed("openalex"), "");
        assert.strictEqual(await sent("openalex"), TWO);
        assert.strictEqual(ks.asked, 2, "asked for a key typed only");
    });

    it("the store done after the service answered: the answer stays as it was said; the store refusing before the answer: said at once", async function () {
        await open();
        const state = (s) => txt($(FIELD[s] + "-state"));
        ks.mode = "slow";
        type("openalex", ONE);
        assert.ok(await wvT.waitFor(() => (state("openalex") === "Key accepted." ? true : null), 5000, 20), state("openalex"));
        assert.strictEqual(wv._wvKeyState("openalex"), "storing", "fixture: the answer came first");
        ks.mode = "ok"; ks.free();
        assert.ok(await wvT.waitFor(() => (wv._wvKeyState("openalex") === "open" ? true : null), 5000, 20));
        assert.strictEqual(state("openalex"), "Key accepted.", "not the dated line of an earlier check");
        let free = () => {};
        gate = new Promise((r) => { free = () => r(undefined); });
        ks.mode = "refuses";
        type("openalex", TWO);
        assert.ok(await says("openalex", SESSION), kept("openalex"));
        assert.strictEqual(state("openalex"), "Checking…", "fixture: still being asked");
        free();
        assert.ok(await wvT.waitFor(() => (state("openalex") === "Key accepted." ? true : null), 5000, 20), state("openalex"));
        assert.strictEqual(kept("openalex"), SESSION);
    });

    it("typed, refused and not kept: a key stored before is not touched", async function () {
        found("s2", ks.seal(ONE));
        ks.mode = "refuses";
        await wv._wvKeyPut("s2", TWO);
        assert.strictEqual(wv._wvKeyText("s2"), TWO);
        assert.strictEqual(sealed("s2"), ks.seal(ONE));
    });

    it("Settings closed with a key typed and the field not left: kept", async function () {
        await open();
        field("s2").value = ONE;
        field("s2").dispatchEvent(new pw.Event("input", { bubbles: true }));
        assert.strictEqual(sealed("s2"), "", "fixture: not stored yet");
        await close();
        assert.ok(await wvT.waitFor(() => (sealed("s2") === ks.seal(ONE) ? true : null), 5000, 20));
    });

    it("Zotero closing waits for a key being stored", async function () {
        const settled = /** @type {any} */ (Zotero)._wvKeysSettled;
        assert.isFunction(settled, "given to Zotero's shutdown");
        ks.mode = "slow";
        const put = wv._wvKeyPut("s2", ONE);
        let over = false;
        const p = settled().then(() => { over = true; });
        assert.ok(await wvT.waitFor(() => (ks.held.length ? true : null), 5000, 10), "the store is asked");
        await wvT.sleep(150); // fixed-wait: nothing is expected to happen.
        assert.isFalse(over, "still waiting");
        ks.mode = "ok"; ks.free();
        await Promise.all([p, put]);
        assert.strictEqual(sealed("s2"), ks.seal(ONE));
    });

    it("each line stands under its field; pictures, light and dark", async function () {
        const dir = Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "keystore-shots") : "";
        await open();
        assert.ok(await wvT.sizeInside(pw, 800, 700), "the window's page 800 px wide, is " + pw.innerWidth);
        const block = $("wv-oa-key").closest(".wv-block");
        const shots = async (name) => {
            block.scrollIntoView({ block: "center" });
            for (const s of BOTH) {
                const e = $(FIELD[s] + "-kept"), r = e.getBoundingClientRect(), f = field(s).getBoundingClientRect(), d = $(FIELD[s] + "-desc").getBoundingClientRect();
                if (!kept(s)) { assert.strictEqual(r.height, 0, name + ": no empty line"); continue; }
                assert.isAtLeast(r.top, f.bottom - 1, name); assert.isAtMost(r.bottom, d.top + 1, name);
                assert.isAtMost(e.scrollWidth, e.clientWidth + 1, name + ": not cut");
            }
            if (!dir) return;
            await IOUtils.makeDirectory(dir, { ignoreExisting: true });
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref("ui.systemUsesDarkTheme", dark);
                assert.ok(await wvT.waitFor(() => (pw.matchMedia("(prefers-color-scheme: dark)").matches === !!dark ? true : null), 4000, 30));
                await new Promise((r) => pw.requestAnimationFrame(() => pw.requestAnimationFrame(r)));
                const r = block.getBoundingClientRect();
                const bmp = await pw.browsingContext.currentWindowGlobal.drawSnapshot(new pw.DOMRect(0, Math.max(0, r.top - 40), pw.innerWidth, r.height + 80), 2, "white");
                const c = pw.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                c.width = bmp.width; c.height = bmp.height;
                c.getContext("2d").drawImage(bmp, 0, 0);
                const blob = await new Promise((res) => c.toBlob(res, "image/png"));
                await IOUtils.write(PathUtils.join(dir, name + "-" + (dark ? "dark" : "light") + "-fx" + Zotero.platformMajorVersion + ".png"), new Uint8Array(await blob.arrayBuffer()));
            }
        };
        for (const s of BOTH) type(s, ONE);
        assert.ok(await wvT.waitFor(() => (BOTH.every((s) => wv._wvKeyState(s) === "open" && txt($(FIELD[s] + "-state")).startsWith("Key accepted")) ? true : null), 8000, 30), "both kept and accepted");
        await shots("kept");
        for (const s of BOTH) wvT.key(s, "");
        await unopened();
        assert.ok(await says("openalex", LOST)); assert.ok(await says("s2", Zotero.getString("os-keystore-read-failed")));
        await shots("lost-and-no-answer");
        for (const s of BOTH) wvT.key(s, "");
        type("openalex", ONE);
        assert.ok(await says("openalex", SESSION));
        ks.yes = true;
        type("s2", ONE);
        assert.ok(await says("s2", Zotero.getString("os-keystore-migrate-failed")));
        assert.ok(await wvT.waitFor(() => (BOTH.every((s) => txt($(FIELD[s] + "-state")).startsWith("Key accepted")) ? true : null), 8000, 30), "both accepted");
        await shots("not-saved-and-as-text");
    });
});
