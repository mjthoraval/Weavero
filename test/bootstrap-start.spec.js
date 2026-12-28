// The plugin's start and stop as Zotero may call them. Zotero.Plugins.init() listens to the add-on manager before it asks
// for the list of add-ons (plugins.js), so an install that ends in between is started twice, on one scope: from onInstalled
// and from init(). Two Weaveros then ran at once, the first one for good (dupinst145, GitHub 2026-12-26: menus refused,
// marks drawn again after a teardown). The real bootstrap.js here, with a Zotero and a bundle of the test's own.
describe("Weavero — one instance, however often Zotero starts it", function () {
    const V1 = { id: "wv@test", version: "1.0", rootURI: "wv-test://one/" };
    const V2 = { id: "wv@test", version: "1.1", rootURI: "wv-test://two/" };
    let zot, made, ready;

    /** A plugin scope, as Zotero makes one, sharing this test's Zotero. */
    function scope() {
        const services = { scriptloader: { loadSubScriptWithOptions(uri) {
            const one = { from: uri, reason: 0, live: false, stopped: [] };
            zot.Weavero = { plugin: null, hooks: {
                onStartup({ reason }) { one.reason = reason; one.live = true; made.push(one); zot.Weavero.plugin = one; },
                onShutdown(reason) { if (one.live) one.stopped.push(reason); one.live = false; zot.Weavero.plugin = null; },
            } };
        } } };
        const s = new (/** @type {any} */ (Cu)).Sandbox(Services.scriptSecurityManager.getSystemPrincipal(), { sandboxName: "wv-test bootstrap" });
        Object.assign(s, { Zotero: zot, Services: services });
        Services.scriptloader.loadSubScriptWithOptions(/** @type {any} */ (Zotero).Weavero.plugin._rootURI + "bootstrap.js",
            /** @type {any} */ ({ target: s, ignoreCache: true, allowUnsafeURL: true }));
        return /** @type {any} */ (s);
    }
    const live = () => made.filter((m) => m.live);

    beforeEach(function () {
        made = [];
        zot = { debug() {}, initializationPromise: new Promise((r) => { ready = r; }) };
    });

    it("started twice at once, as when an install ends while Zotero starts its plugins: one instance", async function () {
        const s = scope(), both = [s.startup(V1, 5), s.startup(V1, 1)];
        ready();
        await Promise.all(both);
        assert.equal(live().length, 1, "running");
        assert.equal(made.length, 1, "made");
    });

    // What Weavero does only at Zotero's own start (the tabs' verify and repair, the focused window) goes by the reason 1.
    for (const [first, second, other] of [[1, 7, false], [7, 1, false], [1, 7, true]]) {
        it("two starts waiting, reasons " + first + " then " + second + (other ? ", the second of another version" : "") + ": the one that goes on has 1", async function () {
            const s = scope(), both = [s.startup(V1, first), s.startup(other ? V2 : V1, second)];
            ready();
            await Promise.all(both);
            assert.deepEqual(made.map((m) => [m.from, m.reason]), [[(other ? V2 : V1).rootURI + "index.js", 1]]);
        });
    }

    it("a start at Zotero's start, stopped while it waits: enabled later, the reason is the enable's", async function () {
        const s = scope(), start = s.startup(V1, 1);
        s.shutdown(V1, 4);
        ready();
        await start;
        await s.startup(V1, 3);
        assert.deepEqual(made.map((m) => m.reason), [3]);
    });

    it("started again while it runs: the same instance goes on", async function () {
        const s = scope();
        ready();
        await s.startup(V1, 1);
        await s.startup(V1, 7);
        assert.equal(made.length, 1, "made");
        assert.equal(made[0].reason, 1, "its reason");
        assert.equal(zot.Weavero.plugin, made[0]);
    });

    it("stopped while its start still waits for Zotero: it does not start", async function () {
        const s = scope(), start = s.startup(V1, 1);
        s.shutdown(V1, 4);
        ready();
        await start;
        assert.equal(made.length, 0, "made");
        assert.isUndefined(zot.Weavero);
    });

    for (const [what, other] of [["on the same scope", false], ["on a scope of its own", true]]) {
        it("another version started while the first still runs, " + what + ": the first is stopped", async function () {
            const s = scope();
            ready();
            await s.startup(V1, 1);
            await (other ? scope() : s).startup(V2, 7);
            assert.deepEqual(live().map((m) => m.from), [V2.rootURI + "index.js"], "running");
            assert.deepEqual(made[0].stopped, [7], "the first one, once");
            // Its own: the first one did what Zotero's start asks for, and done again it would bring closed tabs back.
            assert.equal(live()[0].reason, 7, "the reason");
        });
    }

    it("stopped, then started again: a new instance, the reason passed on", async function () {
        const s = scope();
        ready();
        await s.startup(V1, 1);
        s.shutdown(V1, 4);
        assert.isUndefined(zot.Weavero);
        await s.startup(V1, 3);
        assert.deepEqual(made.map((m) => [m.live, m.reason]), [[false, 1], [true, 3]]);
        assert.deepEqual(made[0].stopped, [4]);
    });
});
