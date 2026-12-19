// The update test (test/upgrade/run.mjs) starts Zoteros of its own, outside the scaffold
// and its prefs: each one has the computer's speech off. Until 1.3.9 only a wrapper on the
// maintainer's Linux runner added the pref, and every other start wrote speech-dispatcher's
// whole voice list to its log (2026-12-19).
import { expect } from "chai";

declare const process: { env: Record<string, string | undefined> };

/** prefs.js as Gecko reads it: the last line of a name wins. */
function read(js: string): Map<string, unknown> {
    const out = new Map<string, unknown>();
    for (const m of js.matchAll(/^user_pref\((".*?"), (.*)\);$/gm)) out.set(JSON.parse(m[1]) as string, JSON.parse(m[2]));
    return out;
}

describe("test/upgrade/run.mjs -- the prefs of the Zoteros it starts", () => {
    const was = process.env.WV_UPG_PREFS;
    let prefsJs: (planPath: string, dataDir: string) => string;
    // Loaded by its address: a static import would draw this Node script into the typecheck.
    before(async () => { ({ prefsJs } = await import(new URL("../upgrade/run.mjs", import.meta.url).href) as { prefsJs: typeof prefsJs }); });
    beforeEach(() => { delete process.env.WV_UPG_PREFS; });
    after(() => {
        if (was === undefined) delete process.env.WV_UPG_PREFS;
        else process.env.WV_UPG_PREFS = was;
    });

    it("speech is off, by the pref that keeps the reader working", () => {
        const p = read(prefsJs("plan.json", "data"));
        expect(p.get("media.webspeech.synth.test")).to.equal(true);
        expect(p.has("media.webspeech.synth.enabled"), "false there would keep every reader from being ready").to.equal(false);
        expect(p.get("extensions.wvupgrade.plan"), "the driver's plan").to.equal("plan.json");
    });

    it("WV_UPG_PREFS changes a pref for one run", () => {
        process.env.WV_UPG_PREFS = JSON.stringify({ "media.webspeech.synth.test": false });
        const p = read(prefsJs("plan.json", "data"));
        expect(p.get("media.webspeech.synth.test")).to.equal(false);
        expect(p.get("extensions.wvupgrade.plan")).to.equal("plan.json");
    });
});
