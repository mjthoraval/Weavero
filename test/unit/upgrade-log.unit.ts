// The update test's reading of Zotero's debug output (test/upgrade/check.upgrade.js wvUpgradeLog), and the dead end
// its Zoteros' requests are sent to (test/upgrade/run.mjs noNet): nothing of a test run leaves the computer, a
// request that got no connection is listed, and every other error line still fails the update (updlog141).
import { expect } from "chai";
// @ts-ignore -- Node's own module, without @types/node (as zotero10-minimum.unit.ts)
import { readFileSync } from "node:fs";
// @ts-ignore -- Node's own module, without @types/node (as zotero10-minimum.unit.ts)
import http from "node:http";

type Log = { bad: string[]; listed: string[] };
const W = "(3)(+0000001): [Weavero] ";

describe("test/upgrade -- the debug output's errors", () => {
    let read: (lines: string[]) => Log;
    before(() => {
        const src = readFileSync(new URL("../upgrade/check.upgrade.js", import.meta.url), "utf8");
        read = (new Function(src + "\nreturn wvUpgradeLog;") as () => typeof read)();
    });

    it("OpenAlex not reached, as in every run without a network: listed, no error", () => {
        const l = W + "cited by online: OpenAlex did not answer (no connection, 0x804b0048)";
        expect(read(["x", l])).to.deep.equal({ bad: [], listed: [l] });
        const none = W + "cited by online: OpenAlex does not have the paper (HTTP 404)";
        expect(read([none]), "the seeded DOI, made up, asked for real (WV_UPG_NET=1)").to.deep.equal({ bad: [], listed: [none] });
    });

    it("any other reason fails: a status, a stop, one nobody knows", () => {
        for (const why of ["HTTP 503", "HTTP 429", "stopped, 0x804b0002", "Request cancelled", "Request timed out after 30000 ms", "unknown error", "not a list"]) {
            const l = W + "cited by online: OpenAlex did not answer (" + why + ")";
            expect(read([l]).bad, why).to.deep.equal([l]);
        }
    });

    it("every other error line of Weavero's fails as before, another program's does not", () => {
        const bad = [W + "people store err: x", W + "outlines.json unreadable", W + "bookmark store: write refused (no connection)", W + "people sync failed"];
        expect(read([...bad, W + "cited by online: 3 works from OpenAlex", "(1)(+0000001): HTTP GET https://example.org failed with status code 0"]).bad).to.deep.equal(bad);
    });
});

describe("test/upgrade/run.mjs -- a test without a network", () => {
    type NoNet = { port: number; asked: string[]; close(): void };
    let noNet: () => Promise<NoNet>, prefsJs: (planPath: string, dataDir: string, proxyPort?: number) => string;
    before(async () => { ({ noNet, prefsJs } = await import(new URL("../upgrade/run.mjs", import.meta.url).href) as { noNet: typeof noNet; prefsJs: typeof prefsJs }); });

    it("every request is refused, its host noted", async () => {
        const n = await noNet();
        try {
            const status = await new Promise<number | undefined>((done, fail) => {
                const r = http.request({ host: "127.0.0.1", port: n.port, method: "CONNECT", path: "api.openalex.org:443" });
                r.on("connect", (res) => { res.destroy(); done(res.statusCode); });
                r.on("error", fail);
                r.end();
            });
            expect(status).to.equal(502);
            const plain = await new Promise<number | undefined>((done, fail) => {
                http.get({ host: "127.0.0.1", port: n.port, path: "http://example.org/a?b=c" }, (res) => { res.resume(); done(res.statusCode); }).on("error", fail);
            });
            expect(plain).to.equal(502);
            expect(n.asked, "the host alone").to.deep.equal(["api.openalex.org", "example.org"]);
        }
        finally { n.close(); }
    });

    it("the Zoteros are sent there; not with WV_UPG_NET=1's port 0", () => {
        const on = prefsJs("p", "d", 4321);
        for (const [k, v] of [["type", 1], ["http_port", 4321], ["ssl_port", 4321]]) expect(on).to.contain('user_pref("network.proxy.' + k + '", ' + v + ");");
        for (const k of ["http", "ssl"]) expect(on).to.contain('user_pref("network.proxy.' + k + '", "127.0.0.1");');
        expect(prefsJs("p", "d", 0)).to.not.contain("network.proxy");
    });
});
