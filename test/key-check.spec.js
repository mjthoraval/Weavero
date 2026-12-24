/* global describe, it, before, beforeEach, after, afterEach, assert, Zotero, wvT, PathUtils, IOUtils, Services */

// Is the key in Settings right? (keycheck140; MJT 2026-12-22 16:46, on the OpenAlex and Semantic Scholar keys: "There
// should be some kind of information telling me that the key I have put was correct or not"; 16:48: "The limits of the API
// keys should be explained in the settings in a compact form or from a info button going to the online documentation").
// Guards:
//  - a key put in its field is asked about once, on its own service, in a header; the answer is said under the field
//    (role="status"): accepted (with OpenAlex's requests left), refused, not activated, could not check, not reached;
//  - 429 is no verdict: asked again after a wait that is said, with Stop;
//  - nothing is asked when Settings opens: the last answer with its date; an empty field says nothing;
//  - the key and the words of the service's answer are in no line, no debug line, no pref;
//  - a key refused during a lookup: the same words, with a link to the field, and Settings knows it;
//  - each limits' line ends with the info button to the guide.
// The keys are made-up strings and Zotero.HTTP.request is stubbed for both services: nothing leaves the machine. What an
// answer means: test/unit/key-check.unit.ts.

describe("Weavero — Settings: is the key right?", function () {
    this.timeout(90000);
    const FAKE = "wvFAKEkey0000";
    /** The settings that hold the keys. */
    const PREF = { oa: "", s2: "" };
    const HOST = { oa: "https://api.openalex.org/", s2: "https://api.semanticscholar.org/" };
    const INVITE = "Create an account with the user's email";
    let wv, pw = null, asked, logged, answer, origRequest, origDebug;
    const txt = (e) => String((e && e.textContent) || "").replace(/[⁨⁩]/g, "");
    const $ = (id) => /** @type {any} */ (pw.document.getElementById(id));
    const line = (k) => txt($("wv-" + k + "-key-state"));
    const button = (k) => $("wv-" + k + "-key-check");
    const says = (k, want, ms = 6000) => wvT.waitFor(() => (line(k) === want ? true : null), ms, 20);
    const reply = (status, response, headers) => ({ status, response: response === undefined ? {} : response, getResponseHeader: (n) => (headers && n in headers ? headers[n] : null) });
    const put = (k, v) => { const i = $("wv-" + k + "-key"); i.value = v; i.dispatchEvent(new pw.Event("change", { bubbles: true })); };
    const clear = () => { for (const k of ["oa", "s2"]) Zotero.Prefs.set(PREF[k], ""); Zotero.Prefs.set("weavero.keyChecks", "{}"); };
    const prefsOpen = () => Services.wm.getEnumerator("zotero:pref").hasMoreElements();
    const open = async () => {
        // A window still closing would be handed back, and its unload ends every check.
        assert.ok(await wvT.waitFor(() => (prefsOpen() ? null : true), 8000, 50), "no Settings window left");
        pw = Zotero.Utilities.Internal.openPreferences("general");
        const paneID = () => [...pw.Zotero_Preferences.panes.keys()].find((k) => /weavero@mjthoraval/.test(k));
        assert.ok(await wvT.waitFor(() => !!paneID(), 10000, 50), "Weavero's pane registered");
        await pw.Zotero_Preferences.navigateToPane(paneID());
        assert.ok(await wvT.waitFor(() => { const i = $("wv-s2-key"); return i && i._wvBound && txt($("wv-s2-key-desc")) ? true : null; }, 15000, 50), "the fields bound");
        // Every group unfolded, as a Settings search shows them.
        pw.document.querySelector(".wv-pane").classList.add("wv-searching");
    };
    const close = async () => {
        try { if (pw) pw.close(); } catch (e) {}
        pw = null;
        await wvT.waitFor(() => (prefsOpen() ? null : true), 8000, 50);
    };

    before(function () {
        wv = wvT.plugin();
        Object.assign(PREF, { oa: wvT.lib().WV_OA_KEY_PREF, s2: wvT.lib().WV_S2_KEY_PREF });
        for (const m of ["_wvKeyCheck", "_wvKeyLast", "_wvKeyLink", "_wvKeyOpen"]) wvT.method(m);
    });
    beforeEach(async function () {
        asked = []; logged = [];
        answer = () => reply(200);
        origRequest = Zotero.HTTP.request; origDebug = Zotero.debug;
        Zotero.HTTP.request = /** @type {any} */ (async (method, url, opts, ...rest) => {
            if (!Object.values(HOST).some((h) => String(url).startsWith(h))) return origRequest.call(Zotero.HTTP, method, url, opts, ...rest);
            asked.push({ method, url: String(url), headers: Object.assign({}, opts.headers), opts });
            return answer(String(url), asked.length);
        });
        Zotero.debug = function (m, ...rest) { logged.push(typeof m === "string" ? m : JSON.stringify(m)); return origDebug.call(this, m, ...rest); };
        clear();
        await open();
    });
    afterEach(async function () {
        await close();
        // The pref set back ends a check that still waits.
        clear();
        Zotero.HTTP.request = origRequest; Zotero.debug = origDebug;
        for (const l of logged) { assert.notInclude(l, FAKE); assert.notInclude(l, INVITE); }
    });

    it("no key: nothing said, no button, nothing asked; the limits in one line each, their info button opens the guide", async function () {
        for (const k of ["oa", "s2"]) {
            assert.strictEqual(line(k), "");
            assert.isTrue(button(k).hidden);
            assert.strictEqual($("wv-" + k + "-key-state").getAttribute("role"), "status");
            assert.include($("wv-" + k + "-key").getAttribute("aria-describedby"), "wv-" + k + "-key-state");
        }
        assert.include(txt($("wv-oa-key-desc")), "About 10,000 requests a day; without a key, about 1,000. Get a free key");
        assert.include(txt($("wv-s2-key-desc")), "1 request a second; without a key, a limit shared by all. Request a key");
        const opened = [], orig = Zotero.launchURL;
        Zotero.launchURL = (u) => { opened.push(String(u)); };
        try {
            for (const k of ["oa", "s2"]) {
                const a = $("wv-" + k + "-key-desc").querySelector("a.wv-info-btn");
                assert.isOk(await wvT.waitFor(() => (a.getBoundingClientRect().width ? true : null), 5000, 30), "the info button drawn");
                const r = a.getBoundingClientRect();
                assert.closeTo(r.width, 16, 0.6, "the info button's size"); assert.closeTo(r.height, 16, 0.6);
                assert.strictEqual(pw.getComputedStyle(a, "::before").content, '"i"');
                assert.strictEqual(a.getAttribute("title"), "Learn more");
                a.click();
            }
        }
        finally { Zotero.launchURL = orig; }
        assert.deepEqual(opened, Array(2).fill("https://mjthoraval.github.io/Weavero/features/researchers#settings-keys"));
        assert.lengthOf(asked, 0);
    });

    it("a key put: asked once, on its own service, in the header; accepted or refused, said under its field", async function () {
        let free;
        const held = new Promise((r) => { free = r; });
        answer = async () => { await held; return reply(200, { results: [] }, { "X-RateLimit-Remaining": "9994" }); };
        put("oa", "  " + FAKE + " ");
        assert.ok(await says("oa", "Checking…"));
        assert.isFalse(button("oa").hidden);
        free();
        assert.ok(await says("oa", "Key accepted: 9,994 requests left today."), line("oa"));
        answer = () => reply(403, { message: INVITE });
        put("s2", FAKE);
        assert.ok(await says("s2", "Key refused by Semantic Scholar: check that you copied it whole."), line("s2"));
        answer = () => reply(404, { error: "Paper not found" });
        put("s2", FAKE + "2");
        assert.ok(await says("s2", "Key accepted."), line("s2"));
        answer = () => reply(401, { error: "Invalid or missing API key", message: INVITE });
        put("oa", FAKE + "2");
        assert.ok(await says("oa", "Key refused by OpenAlex: check that you copied it whole."), line("oa"));
        answer = () => reply(403, { code: "key_not_activated" });
        button("oa").click();
        assert.ok(await says("oa", "OpenAlex has not activated this key yet: see your account there."), line("oa"));
        assert.deepEqual(asked.map((a) => [a.url.startsWith(HOST.oa) ? "oa" : "s2", a.headers.Authorization || "", a.headers["x-api-key"] || ""]),
            [["oa", "Bearer " + FAKE, ""], ["s2", "", FAKE], ["s2", "", FAKE + "2"], ["oa", "Bearer " + FAKE + "2", ""], ["oa", "Bearer " + FAKE + "2", ""]]);
        for (const a of asked) { assert.notInclude(a.url, FAKE); assert.isFalse(a.opts.followRedirects); assert.isNotOk(a.opts.debug); }
        assert.notInclude(String(Zotero.Prefs.get("weavero.keyChecks")), FAKE);
        assert.notInclude(pw.document.querySelector(".wv-pane").textContent, INVITE);
    });

    it("typing asks nothing; Enter asks; the same key again asks nothing; what cannot be a key is said, never sent; emptied, nothing", async function () {
        const i = $("wv-s2-key");
        i.value = FAKE;
        i.dispatchEvent(new pw.Event("input", { bubbles: true }));
        assert.isFalse(button("s2").hidden, "the button is there as soon as there is a key");
        assert.lengthOf(asked, 0);
        i.dispatchEvent(new pw.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
        assert.ok(await says("s2", "Key accepted."));
        put("s2", FAKE);
        assert.lengthOf(asked, 1);
        put("s2", "two words");
        assert.strictEqual(line("s2"), "This cannot be a key: check that you copied it whole.");
        put("s2", "");
        assert.strictEqual(line("s2"), "");
        assert.isTrue(button("s2").hidden);
        assert.lengthOf(asked, 1);
    });

    it("busy (429) is no verdict: asked again, the wait said, then could not check; not reached: said", async function () {
        const said = [];
        const MO = new pw.MutationObserver(() => said.push(line("s2")));
        MO.observe($("wv-s2-key-state"), { childList: true, characterData: true, subtree: true });
        answer = () => reply(429, { message: "Too Many Requests" }, { "Retry-After": "1" });
        put("s2", FAKE);
        assert.ok(await says("s2", "Could not check now: Semantic Scholar is busy. Try again in a minute.", 20000), line("s2"));
        MO.disconnect();
        assert.lengthOf(asked, 5);
        assert.include(said, "Semantic Scholar is busy: asking again in 1 s…");
        assert.isNull(wv._wvKeyLast("s2"), "nothing is known of the key");
        assert.strictEqual(txt(button("s2")), "Check");
        // A good answer after a busy one.
        answer = (_u, n) => (n === 6 ? reply(429, {}, { "Retry-After": "1" }) : reply(200));
        button("s2").click();
        assert.ok(await says("s2", "Key accepted.", 8000), line("s2"));
        answer = () => { throw new Error("offline " + FAKE); };
        button("s2").click();
        assert.ok(await says("s2", "Could not reach Semantic Scholar. Try again later."), line("s2"));
        assert.strictEqual(wv._wvKeyLast("s2").state, "ok", "the last word stands");
    });

    it("Stop ends the wait; the press that leaves the field starts a check and does not stop it", async function () {
        answer = () => reply(429, {}, { "Retry-After": "30" });
        const b = button("s2");
        const i = $("wv-s2-key");
        // A key of its own: a refused key's pause (30 s) outlives the Stop, for that key alone.
        i.value = FAKE + "9";
        b.dispatchEvent(new pw.MouseEvent("mousedown", { bubbles: true }));
        i.dispatchEvent(new pw.Event("change", { bubbles: true }));
        b.click();
        assert.ok(await says("s2", "Semantic Scholar is busy: asking again in 30 s…"), line("s2"));
        assert.ok(await wvT.waitFor(() => (txt(b) === "Stop" ? true : null), 3000, 20), txt(b));
        b.dispatchEvent(new pw.MouseEvent("mousedown", { bubbles: true }));
        b.click();
        assert.strictEqual(line("s2"), "");
        assert.ok(await wvT.waitFor(() => (txt(b) === "Check" ? true : null), 3000, 20), txt(b));
        assert.lengthOf(asked, 1);
    });

    it("Settings opened again: nothing asked, the last answer with its date", async function () {
        put("s2", FAKE);
        assert.ok(await says("s2", "Key accepted."));
        const at = wv._wvKeyLast("s2").at;
        await close();
        await open();
        assert.strictEqual(line("s2"), "Key accepted. Checked " + wv._wvBkDateText(at) + ".");
        assert.isFalse(button("s2").hidden);
        assert.lengthOf(asked, 1, "nothing asked on opening");
    });

    it("refused during a lookup: the same words with a link to the field, and Settings knows it; a check that accepts it ends the stop", async function () {
        Zotero.Prefs.set(PREF.oa, FAKE);
        wv._wvPeopleGet = async () => { throw Object.assign(new Error("HTTP 401"), { status: 401, xmlhttp: { response: { error: INVITE }, getResponseHeader: () => null } }); };
        const win = Zotero.getMainWindow(), host = win.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
        win.document.documentElement.appendChild(host);
        const I = Zotero.Utilities.Internal, orig = I.openPreferences, opened = [];
        try {
            let why = "";
            try { await wv._wvOaGet(HOST.oa + "works?filter=x"); } catch (e) { why = /** @type {any} */ (e).wvOa; }
            assert.strictEqual(why, "key");
            const l = wv._wvOaLimitLine(win.document, host);
            assert.strictEqual(txt(l), "Key refused by OpenAlex: check that you copied it whole. Check the key in Settings.");
            I.openPreferences = (_pane, /** @type {any} */ o) => { opened.push(o && o.scrollTo); return null; };
            l.querySelector("[data-wv-key-link]").click();
            assert.deepEqual(opened, ["#wv-oa-key"]);
            assert.strictEqual(wv._wvKeyLast("openalex").state, "refused");
            assert.isOk(wv._wvOaHoldNow());
            assert.strictEqual((await wv._wvKeyCheck("openalex")).state, "ok");
            assert.isNull(wv._wvOaHoldNow(), "OpenAlex is asked again");
        }
        finally { I.openPreferences = orig; delete wv._wvPeopleGet; wv._wvOaHold = null; host.remove(); }
    });

    it("the lines fit the window at its default width; pictures, light and dark", async function () {
        const dir = Services.env.exists("WV_TEST_OUT") ? PathUtils.join(Services.env.get("WV_TEST_OUT"), "keycheck-shots") : "";
        assert.ok(await wvT.sizeInside(pw, 800, 700), "the window's page 800 px wide, is " + pw.innerWidth);
        answer = (u) => (u.startsWith(HOST.oa) ? reply(200, {}, { "X-RateLimit-Remaining": "9994" }) : reply(403));
        put("oa", FAKE); put("s2", FAKE);
        assert.ok(await says("oa", "Key accepted: 9,994 requests left today."));
        assert.ok(await says("s2", "Key refused by Semantic Scholar: check that you copied it whole."));
        const block = $("wv-oa-key").closest(".wv-block");
        block.scrollIntoView({ block: "center" });
        for (const k of ["oa", "s2"]) {
            for (const id of ["-key-state", "-key-desc"]) {
                const e = $("wv-" + k + id), lh = parseFloat(pw.getComputedStyle(e).lineHeight);
                assert.isBelow(e.getBoundingClientRect().height, 1.6 * lh, id + " on one line");
                assert.isAtMost(e.scrollWidth, e.clientWidth + 1, id);
            }
            const f = $("wv-" + k + "-key").getBoundingClientRect(), b = button(k).getBoundingClientRect();
            assert.isAtMost(Math.abs((f.top + f.bottom) / 2 - (b.top + b.bottom) / 2), 3, "the button beside its field");
        }
        if (!dir) return;
        await IOUtils.makeDirectory(dir, { ignoreExisting: true });
        const Z = Zotero.platformMajorVersion;
        try {
            for (const [name, dark] of [["light", 0], ["dark", 1]]) {
                Services.prefs.setIntPref("ui.systemUsesDarkTheme", Number(dark));
                assert.ok(await wvT.waitFor(() => (pw.matchMedia("(prefers-color-scheme: dark)").matches === !!dark ? true : null), 4000, 30));
                await new Promise((r) => pw.requestAnimationFrame(() => pw.requestAnimationFrame(r)));
                const r = block.getBoundingClientRect();
                const bmp = await pw.browsingContext.currentWindowGlobal.drawSnapshot(new pw.DOMRect(0, Math.max(0, r.top - 60), pw.innerWidth, r.height + 120), 2, "white");
                const c = pw.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                c.width = bmp.width; c.height = bmp.height;
                c.getContext("2d").drawImage(bmp, 0, 0);
                const blob = await new Promise((res) => c.toBlob(res, "image/png"));
                await IOUtils.write(PathUtils.join(dir, "keys-" + name + "-fx" + Z + ".png"), new Uint8Array(await blob.arrayBuffer()));
            }
        }
        finally { Services.prefs.clearUserPref("ui.systemUsesDarkTheme"); }
    });

    it("a line in red is readable: 4.5:1 or more in light and in dark, on each kind of line that has one", async function () {
        const pane = $("wv-oa-key").closest(".wv-pane");
        const rgb = (c) => { const m = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(c); return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])] : null; };
        const lum = (c) => { const v = c.slice(0, 3).map((x) => { const y = x / 255; return y <= 0.03928 ? y / 12.92 : Math.pow((y + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
        const kinds = { "a key refused": ["wv-desc wv-key-state", "refused"], "a shortcut refused": ["wv-okey-msg wv-okey-bad", ""], "a warning": ["wv-desc wv-bk-warn", ""] };
        try {
            for (const dark of [0, 1]) {
                Services.prefs.setIntPref("ui.systemUsesDarkTheme", dark);
                assert.ok(await wvT.waitFor(() => (pw.matchMedia("(prefers-color-scheme: dark)").matches === !!dark ? true : null), 4000, 30));
                for (const [name, [cls, state]] of Object.entries(kinds)) {
                    const e = pw.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
                    e.className = cls; if (state) e.setAttribute("data-state", state);
                    e.textContent = "WV-TEST";
                    pane.appendChild(e);
                    try {
                        const ink = rgb(pw.getComputedStyle(e).color);
                        let bg = null, dim = 1;
                        for (let n = e; n; n = n.parentElement) {
                            const cs = pw.getComputedStyle(n), c = rgb(cs.backgroundColor);
                            if (!bg) dim *= Number(cs.opacity);
                            if (!bg && c && c[3] === 1) bg = c;
                        }
                        assert.isOk(bg, name + ": what it stands on");
                        assert.strictEqual(dim, 1, name + ": not dimmed");
                        const [a, b] = [lum(ink), lum(bg)].sort((x, y) => y - x);
                        assert.isAtLeast((a + 0.05) / (b + 0.05), 4.5, name + (dark ? ", dark: " : ", light: ") + ink + " on " + bg);
                    }
                    finally { e.remove(); }
                }
                if (!Services.env.exists("WV_TEST_OUT")) continue;
                // The three as they stand in the pane, for the eye.
                const box = pw.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
                for (const [name, [cls, state]] of Object.entries(kinds)) {
                    const e = pw.document.createElementNS("http://www.w3.org/1999/xhtml", "div");
                    e.className = cls; if (state) e.setAttribute("data-state", state);
                    e.textContent = "WV-TEST: the line of " + name + ".";
                    box.appendChild(e);
                }
                const field = $("wv-s2-key").closest(".wv-block");
                field.appendChild(box);
                try {
                    box.scrollIntoView({ block: "center" });
                    await new Promise((res) => pw.requestAnimationFrame(() => pw.requestAnimationFrame(res)));
                    const b = box.getBoundingClientRect();
                    const bmp = await pw.browsingContext.currentWindowGlobal.drawSnapshot(new pw.DOMRect(0, Math.max(0, b.top - 120), pw.innerWidth, b.height + 160), 2, "white");
                    const c = pw.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
                    c.width = bmp.width; c.height = bmp.height;
                    c.getContext("2d").drawImage(bmp, 0, 0);
                    const blob = await new Promise((res) => c.toBlob(res, "image/png"));
                    const out = PathUtils.join(Services.env.get("WV_TEST_OUT"), "keycheck-shots");
                    await IOUtils.makeDirectory(out, { ignoreExisting: true });
                    await IOUtils.write(PathUtils.join(out, "red-" + (dark ? "dark" : "light") + "-fx" + Zotero.platformMajorVersion + ".png"), new Uint8Array(await blob.arrayBuffer()));
                }
                finally { box.remove(); }
            }
        }
        finally { Services.prefs.clearUserPref("ui.systemUsesDarkTheme"); }
    });
});
