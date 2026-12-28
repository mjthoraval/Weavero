/* global describe, it, before, after, beforeEach, afterEach, assert, Zotero, Services, wvT */

// The Graphical Abstract sooner (gafast140, MJT 2026-12-22 16:54, going down a feeds list sorted by Relevance: "The
// graphical abstracts take time to load. Can they be impoved?"; src/modules/feeds-graphical.ts _wvGaAhead,
// _wvGaFrames). Once the selection rests, the pictures of the next 3 rows and the previous one are fetched, one at a
// time; the section holds its place while a picture loads, keeps its browser from item to item, and Zotero never waits
// for it. No network: the fetch is stood in for (_wvGaFetch on the instance), each picture of a colour of its own.

describe("Weavero — Feeds: the graphical abstracts of the next rows, fetched ahead (gafast140)", function () {
    this.timeout(180000);
    const SEC = 'item-pane-custom-section[data-pane$="weavero-graphical-abstract"]';
    const N = 12, HOST = "https://wv-ga-ahead.invalid/";
    const url = (i) => HOST + i + ".png";
    let wv, win, feed, ids = [], bytes = [];
    /** Each request: its row, when it was asked, whether it was aborted. */
    let calls = [], on = 0, most = 0, delay = 20, hold = null, fail = false;

    const iv = () => win.ZoteroPane.itemsView;
    const section = () => win.document.querySelector("#zotero-item-pane " + SEC);
    const pic = () => section() && section().querySelector(".wv-ga-pic");
    const asked = () => calls.map((c) => c.i);
    const rowOf = (i) => iv().getRowIndexByID(ids[i]);
    const select = (i) => iv().selectItem(ids[i]);
    /** The section drawn for item `i`, brought into view until Zotero draws it. */
    const shown = (i) => wvT.waitFor(() => {
        const p = pic();
        if (p && p.getAttribute("data-wv-ga-src") === url(i) && p.getAttribute("data-wv-ga-state") === "shown") return p;
        try { const d = win.document.querySelector("#zotero-item-pane item-details"); if (!d.isPaneVisible(wv._wvGaSecKey)) d.scrollToPane(wv._wvGaSecKey, "instant").catch(() => {}); } catch (e) {}
        return null;
    }, 15000, 50);
    /** `get()` until it says true, a promise allowed. */
    const poll = async (get, ms) => {
        for (const b = wvT.budget(ms); !b.over();) { if (await get()) return true; await wvT.sleep(60); }
        return false;
    };
    const quiet = async (ms) => { await wvT.sleep(ms); };   // fixed-wait: that nothing more is asked

    function png(color, w, h) {
        const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
        c.width = w; c.height = h;
        const g = c.getContext("2d");
        g.fillStyle = color; g.fillRect(0, 0, w, h);
        return Uint8Array.from(win.atob(c.toDataURL("image/png").split(",")[1]), (x) => x.charCodeAt(0));
    }
    async function pixel(b) {
        try {
            const bmp = await b.browsingContext.currentWindowGlobal.drawSnapshot(new win.DOMRect(4, 4, 2, 2), 1, "rgb(255,0,255)");
            const c = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
            c.width = c.height = 2;
            const g = c.getContext("2d");
            g.drawImage(bmp, 0, 0);
            return Array.from(g.getImageData(0, 0, 1, 1).data.slice(0, 3)).join();
        } catch (e) { return ""; }
    }

    before(async function () {
        bytes.length = ids.length = 0;   // a rerun alone runs this again: the first pass's are erased
        wv = wvT.plugin();
        for (const m of ["_wvGaFetch", "_wvGaForget", "_wvGaSecBuild", "_wvGaSecAsyncRender"]) wvT.method(m);
        win = Zotero.getMainWindow();
        for (let i = 0; i < N; i++) bytes.push(png("rgb(" + (10 + i * 20) + ",120,60)", 400, i % 2 ? 100 : 300));
        feed = /** @type {any} */ (new Zotero.Feed());
        Object.assign(feed, { name: "WV-TEST ahead", description: "", url: "https://wv-ga-ahead.invalid/" + Zotero.Utilities.randomString() + ".xml", refreshInterval: 1440, cleanupReadAfter: 60, cleanupUnreadAfter: 90 });
        await feed.saveTx();
        for (let i = 0; i < N; i++) {
            const it = /** @type {any} */ (new Zotero.FeedItem("journalArticle"));
            it.libraryID = feed.libraryID;
            it.guid = "wv-ahead-" + Zotero.Utilities.randomString();
            it.setField("title", "WV-TEST ahead " + String(i).padStart(2, "0"));
            it.setField("abstractNote", '<p><img src="' + url(i) + '"/></p><p>Text ' + i + "</p>");
            it.isRead = true;
            await it.saveTx();
            ids.push(it.id);
        }
        wv._wvGaFetch = async function (u, l) {
            const i = parseInt(u.slice(HOST.length), 10), c = { i, t: Date.now(), aborted: false };
            calls.push(c);
            on++;
            most = Math.max(most, on);
            try {
                await new Promise((ok, no) => {
                    if (l) l.abort = () => { c.aborted = true; no(new Error("aborted")); };
                    if (hold) hold.then(ok); else Zotero.Promise.delay(delay).then(ok);
                });
                if (fail) throw new Error("HTTP 503 (stand-in)");
                return { bytes: bytes[i], type: "image/png" };
            }
            finally { on--; }
        };
        const cv = win.ZoteroPane.collectionsView, row = "L" + feed.libraryID;
        assert.ok(await poll(async () => { await cv.selectByID(row); return cv.selectedTreeRow && cv.selectedTreeRow.id === row; }, 15000), "the feed: " + row + " in the tree " + cv.getRowIndexByID(row) + ", selected " + (cv.selectedTreeRow && cv.selectedTreeRow.id));
        await iv().waitForLoad();
        assert.ok(await wvT.waitFor(() => (rowOf(N - 1) !== false ? true : null), 10000, 50), "its rows");
        // The rows' order as the list has it.
        const order = ids.map((id, i) => ({ id, i, r: iv().getRowIndexByID(id) })).sort((a, b) => a.r - b.r);
        assert.deepEqual(order.map((o) => o.r), order.map((_, k) => k), "the feed's rows alone");
        ids = order.map((o) => o.id);
        // Row k's picture is url(k): the abstracts follow the rows.
        for (const o of order.keys()) {
            const it = /** @type {any} */ (Zotero.Items.get(ids[o]));
            it.setField("abstractNote", '<p><img src="' + url(o) + '"/></p><p>Text ' + o + "</p>");
            await it.saveTx();
        }
        await select(0);
        await shown(0);
    });

    beforeEach(function () { delay = 20; hold = null; fail = false; });

    /** Nothing kept, nothing asked, row `i` selected and drawn. */
    async function start(i, ahead) {
        await select(i === 0 ? 1 : 0);
        await quiet(500);
        await wvT.waitFor(() => (on === 0 ? true : null), 5000, 20);
        wv._wvGaForget();
        calls = []; most = 0;
        await select(i);
        assert.ok(await shown(i), "row " + i + " drawn");
        if (ahead) assert.ok(await wvT.waitFor(() => (calls.length >= ahead && on === 0 ? true : null), 8000, 20), "fetched ahead: " + asked());
    }

    after(async function () {
        try { delete wv._wvGaFetch; wv._wvGaForget(); } catch (e) {}
        try { await win.ZoteroPane.collectionsView.selectByID("L" + Zotero.Libraries.userLibraryID); } catch (e) {}
        try { if (feed) await feed.eraseTx(); } catch (e) {}
    });

    it("the selection at rest: the next 3 rows, then the previous one, one at a time, never more", async function () {
        // The rest (300 ms) counts from the moment the pane is told of the selection. The selected row's own picture is asked
        // for later, once its section is drawn: 59 ms later on a busy machine, and the rest looked 241 ms long (2026-12-24).
        const ahead = wv._wvGaAhead;
        let told = 0;
        wv._wvGaAhead = function (...a) { if (calls.length < 2) told = Date.now(); return ahead.apply(this, a); };
        try { await start(4, 5); }
        finally { delete wv._wvGaAhead; }
        await quiet(700);
        assert.deepEqual(asked(), [4, 5, 6, 7, 3]);
        assert.equal(most, 1, "one at a time");
        assert.isAbove(told, 0, "the pane told of the selection");
        assert.isAtLeast(calls[1].t - told, 290, "not before the selection rests");
    });

    it("going up: the rows above first; a row fetched ahead shows without a request", async function () {
        await start(8, 5);
        calls = [];
        await select(7);
        assert.ok(await shown(7));
        assert.notInclude(asked(), 7, "kept");
        assert.ok(await wvT.waitFor(() => (calls.length >= 1 && on === 0 ? true : null), 5000, 20));
        await quiet(500);
        assert.deepEqual(asked(), [6, 5, 4], "above, nearest first; 8 is kept");
    });

    it("a selection that moves far aborts the one on its way; one still near goes on", async function () {
        await start(1);
        let free;
        hold = new Promise((r) => { free = r; });
        assert.ok(await wvT.waitFor(() => (calls.length === 2 ? true : null), 5000, 20), "row 2 on its way");
        await select(2);
        await quiet(100);
        assert.isFalse(calls[1].aborted, "the row selected waits for it");
        free();
        hold = null;
        assert.ok(await shown(2));
        assert.equal(asked().filter((i) => i === 2).length, 1, "asked once");
        await start(1);
        hold = new Promise((r) => { free = r; });
        assert.ok(await wvT.waitFor(() => (calls.length === 2 ? true : null), 5000, 20));
        const c = calls[1];
        await select(10);
        assert.ok(await wvT.waitFor(() => (c.aborted ? true : null), 3000, 20), "aborted");
        free();
    });

    it("a server that failed is left alone for a while, but for the row selected", async function () {
        await start(1);
        fail = true;
        assert.ok(await wvT.waitFor(() => (calls.length === 2 && on === 0 ? true : null), 5000, 20));
        await quiet(500);
        assert.equal(calls.length, 2, "the failure ends it: " + asked());
        fail = false;
        await select(5);
        assert.ok(await shown(5), "the selected row is asked for all the same");
    });

    it("Zotero never waits for a picture: the section's async part returns at once", async function () {
        await start(3, 5);
        let free;
        hold = new Promise((r) => { free = r; });
        const body = section().querySelector(".wv-ga-sec").parentElement, t0 = Date.now();
        wv._wvGaSecRender({ body, item: Zotero.Items.get(ids[9]), doc: win.document });
        await wv._wvGaSecAsyncRender({ body, item: Zotero.Items.get(ids[9]), doc: win.document });
        assert.isBelow(Date.now() - t0, 100, "returned while the picture is on its way");
        assert.equal(pic().getAttribute("data-wv-ga-state"), "loading");
        free();
        assert.ok(await wvT.waitFor(() => (pic().getAttribute("data-wv-ga-state") === "shown" ? true : null), 5000, 20));
        assert.equal(pic().getAttribute("data-wv-ga-src"), url(9), "drawn on its own");
    });

    it("in view, Zotero's call never coming: the section draws all the same", async function () {
        await start(3, 5);
        const body = section().querySelector(".wv-ga-sec").parentElement;
        wv._wvGaSecRender({ body, item: Zotero.Items.get(ids[9]), doc: win.document });
        assert.equal(pic().getAttribute("data-wv-ga-src"), url(9));
        assert.ok(await wvT.waitFor(() => (pic().getAttribute("data-wv-ga-state") === "shown" ? true : null), 5000, 20), "drawn without the async part");
    });

    it("the next item: its place held, the picture before gone at once, the same sandboxed browser drawn again", async function () {
        await start(2, 5);
        const b = pic().querySelector("browser");
        const first = await poll(async () => (await pixel(b)) === "50,120,60", 8000);
        assert.ok(first, "row 2's colour: " + await pixel(b));
        let free;
        hold = new Promise((r) => { free = r; });
        await select(9);
        assert.ok(await wvT.waitFor(() => (pic() && pic().getAttribute("data-wv-ga-src") === url(9) ? true : null), 5000, 10));
        assert.equal(pic().getAttribute("data-wv-ga-state"), "loading");
        assert.isAtLeast(pic().getBoundingClientRect().height, 40, "a place for it");
        assert.equal(win.getComputedStyle(b).visibility, "hidden", "not the picture before");
        assert.isNull(pic().querySelector(".wv-ga-hit"), "no click for the picture before");
        free();
        hold = null;
        assert.ok(await shown(9));
        assert.strictEqual(pic().querySelector("browser"), b, "the same browser");
        assert.equal(b.browsingContext.sandboxFlags & 0xFFFFF, 0xFFFFF, "every sandbox flag still");
        assert.ok(await poll(async () => (await pixel(b)) === "190,120,60", 8000), "row 9's colour: " + await pixel(b));
        const r = b.getBoundingClientRect();
        assert.approximately(r.height, Math.min(400, r.width) / 4, 2, "row 9's shape");
    });

    it("a kept picture takes its height at once: no jump", async function () {
        await start(4, 5);
        await select(5);
        assert.ok(await wvT.waitFor(() => (pic() && pic().getAttribute("data-wv-ga-src") === url(5) ? true : null), 5000, 5));
        const h0 = pic().getBoundingClientRect().height;
        assert.ok(await shown(5));
        assert.approximately(pic().getBoundingClientRect().height, h0, 1);
    });

    it("Feeds switched off: nothing more is fetched, nothing kept", async function () {
        await start(4);
        await wvT.withPref("weavero.enableFeeds", false, async () => {
            const n = calls.length;
            await quiet(800);
            assert.equal(calls.length, n, "nothing after the switch");
        });
        assert.ok(await wvT.waitFor(() => (wv._wvGaSecKey ? true : null), 8000, 50), "on again");
        await quiet(1500);
    });

    it("the real request: Gecko's own disk cache keeps the picture", async function () {
        // A server of our own on this computer's loopback address, one answer.
        const Cc = Components.classes, Ci = Components.interfaces;
        const srv = Cc["@mozilla.org/network/server-socket;1"].createInstance(Ci.nsIServerSocket);
        let hits = 0;
        srv.init(-1, true, -1);
        srv.asyncListen({
            onSocketAccepted(_s, tr) {
                hits++;
                const input = tr.openInputStream(0, 0, 0), output = tr.openOutputStream(Ci.nsITransport.OPEN_BLOCKING, 0, 0);
                input.QueryInterface(Ci.nsIAsyncInputStream).asyncWait({ onInputStreamReady() {
                    const bin = Cc["@mozilla.org/binaryoutputstream;1"].createInstance(Ci.nsIBinaryOutputStream);
                    bin.setOutputStream(output);
                    const h = "HTTP/1.1 200 OK\r\nContent-Type: image/png\r\nCache-Control: max-age=86400\r\nContent-Length: " + bytes[0].length + "\r\nConnection: close\r\n\r\n";
                    bin.writeBytes(h, h.length);
                    bin.writeByteArray(Array.from(bytes[0]));
                    bin.close();
                } }, 0, 0, Services.tm.mainThread);
            },
            onStopListening() {},
        });
        const u = "http://127.0.0.1:" + srv.port + "/" + Zotero.Utilities.randomString() + ".png";
        const real = Object.getPrototypeOf(wv)._wvGaFetch;
        try {
            const l = { wanted: false, abort: null, channel: null };
            const a = await real.call(wv, u, l);
            assert.equal(a.bytes.length, bytes[0].length);
            assert.equal(l.channel.priority, 20, "the lowest priority");
            assert.isFunction(l.abort, "it can be aborted");
            const b = await real.call(wv, u);
            assert.equal(b.bytes.length, bytes[0].length);
            assert.equal(hits, 1, "the second time from the cache");
            const st = Services.cache2.diskCacheStorage(Services.loadContextInfo.anonymous);
            assert.isTrue(st.exists(Services.io.newURI(u), ""), "in the cache that stays on the disk");
        }
        finally { srv.close(); }
    });

    // A server that says what `head` says (or answers for the request), then sends `n` bytes as the other side takes them, and keeps
    // the line open. Never more than two parts wait in this Zotero: 25 MB were put into the connection at once until
    // 2026-12-27, and closed unsent; right after it a macOS run of GitHub's stood still for 54 minutes (cause not proven).
    // (With no byte after the headers, the request stays silent until its time limit.)
    const slowServer = (head, n) => {
        const Cc = Components.classes, Ci = Components.interfaces, Cr = Components.results;
        const srv = Cc["@mozilla.org/network/server-socket;1"].createInstance(Ci.nsIServerSocket), open = [];
        let over = false;
        const r = { hits: 0, url: "", close() { over = true; srv.close(); for (const t of open) try { if (t instanceof Ci.nsISocketTransport) t.close(Cr.NS_BINDING_ABORTED); } catch (e) {} } };
        srv.init(-1, true, -1);
        srv.asyncListen({
            onSocketAccepted(_s, tr) {
                r.hits++;
                const input = tr.openInputStream(0, 0, 0), output = tr.openOutputStream(0, 65536, 2).QueryInterface(Ci.nsIAsyncOutputStream);
                open.push(tr, input, output);   // kept: a stream collected would end the connection
                input.QueryInterface(Ci.nsIAsyncInputStream).asyncWait({ onInputStreamReady() {
                    // The request read first: a connection closed with it unread is reset.
                    const said = Cc["@mozilla.org/scriptableinputstream;1"].createInstance(Ci.nsIScriptableInputStream);
                    said.init(input);
                    const req = said.read(said.available());
                    const some = "x".repeat(65536);
                    let left = "HTTP/1.1 " + (typeof head === "function" ? head(req) : head) + "\r\nConnection: close\r\n\r\n", sent = 0;
                    const send = () => {
                        if (over) return;
                        try {
                            while (left || sent < n) {
                                if (!left) { left = some.slice(0, n - sent); sent += left.length; }
                                left = left.slice(output.write(left, left.length));
                            }
                        }
                        catch (e) {   // full: on when there is room again. Anything else: the other side has gone.
                            if (/** @type {any} */ (e).result === Cr.NS_BASE_STREAM_WOULD_BLOCK) output.asyncWait({ onOutputStreamReady: send }, 0, 0, Services.tm.mainThread);
                        }
                    };
                    send();
                } }, 0, 0, Services.tm.mainThread);
            },
            onStopListening() {},
        });
        r.url = "http://127.0.0.1:" + srv.port + "/" + Zotero.Utilities.randomString() + ".png";
        return r;
    };

    it("a picture over 10 MB is stopped at its headers, or once more has come", async function () {
        const real = Object.getPrototypeOf(wv)._wvGaFetch;
        for (const said of [true, false]) {
            const head = "200 OK\r\nContent-Type: image/png" + (said ? "\r\nContent-Length: 11000000" : "");
            const srv = slowServer(head, said ? 1000 : 11000000), t0 = Date.now();
            try {
                let got;
                try { got = await real.call(wv, srv.url); }
                catch (e) { throw new Error(head + " (" + srv.hits + " asked, " + (Date.now() - t0) + " ms): " + e); }
                assert.isNull(got, head);
                assert.isBelow(Date.now() - t0, 10000, "not at the time limit: " + head);
            }
            finally { srv.close(); }
        }
    });

    it("fetched ahead, a redirect to an address the section would not load itself waits for the selection", async function () {
        const real = Object.getPrototypeOf(wv)._wvGaFetch;
        // Another address of this computer: one the feed does not come from.
        const other = slowServer("200 OK\r\nContent-Type: image/png\r\nContent-Length: 1000", 1000);
        const srv = slowServer((req) => (/^GET \/end/.test(req) ? "200 OK\r\nContent-Type: image/png\r\nContent-Length: 1000"
            : "302 Found\r\nLocation: " + (/^GET \/same/.test(req) ? "/end.png" : other.url) + "\r\nContent-Length: 1000"), 1000);
        const was = wv._wvGaFetch, at = (p) => srv.url.replace(/[^/]*$/, p);
        try {
            const same = await real.call(wv, at("same.png"), { wanted: false, abort: null, channel: null });
            assert.equal(same && same.bytes.length, 1000, "to the same host: followed");
            wv._wvGaFetch = real;
            assert.isNull(await wv._wvGaLoad(at("away.png"), true));
            assert.equal(other.hits, 0, "ahead: the other address is not asked");
            await wv._wvGaLoad(at("away.png"));
            assert.equal(other.hits, 1, "selected: followed, as Zotero does");
        }
        finally { wv._wvGaFetch = was; wv._wvGaForget(); srv.close(); other.close(); }
    });

    it("what is no picture, too big or refused is not asked again; a failure on the way is", async function () {
        const was = wv._wvGaFetch;
        let n = 0, answer;
        wv._wvGaFetch = async () => { n++; return answer(); };
        const no = (status) => () => { throw Object.assign(new Error("HTTP " + status), { status }); };
        try {
            for (const [name, a, times] of /** @type {[string, () => any, number][]} */ ([["html", () => ({ bytes: new Uint8Array([60, 104, 116, 109, 108]), type: "text/html" }), 1], ["big", () => null, 1], ["404", no(404), 1],
                ["503", no(503), 2], ["429", no(429), 2], ["0", no(0), 2]])) {
                n = 0; answer = a;
                const u = "https://wv-ga-ahead.invalid/refused/" + name + ".png";
                assert.isNull(await wv._wvGaLoad(u));
                assert.isNull(await wv._wvGaLoad(u));
                assert.equal(n, times, name);
            }
            wv._wvGaForget();
            n = 0; answer = () => null;
            await wv._wvGaLoad("https://wv-ga-ahead.invalid/refused/404.png");
            assert.equal(n, 1, "switched off and on: asked anew");
        }
        finally { wv._wvGaFetch = was; wv._wvGaForget(); }
    });
});
