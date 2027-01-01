// The update test (test/upgrade/run.mjs) starts Zoteros of its own, outside the scaffold
// and its prefs: each one has the computer's speech off. Until 1.3.9 only a wrapper on the
// maintainer's Linux runner added the pref, and every other start wrote speech-dispatcher's
// whole voice list to its log (2026-12-19).
import { expect } from "chai";
// @ts-ignore -- Node's own modules, without @types/node (as backup.unit.ts)
import { existsSync, mkdtempSync, rmSync } from "node:fs";
// @ts-ignore
import { tmpdir } from "node:os";
// @ts-ignore
import { join } from "node:path";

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
    let ownHome: (dir: string, platform?: string) => Record<string, string | undefined>;
    // Loaded by its address: a static import would draw this Node script into the typecheck.
    before(async () => { ({ prefsJs, ownHome } = await import(new URL("../upgrade/run.mjs", import.meta.url).href) as { prefsJs: typeof prefsJs; ownHome: typeof ownHome }); });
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

    it("no add-in for a word processor is installed on the computer", () => {
        const p = read(prefsJs("plan.json", "data"));
        for (const n of ["OpenOffice", "WinWord", "MacWord"]) expect(p.get("extensions.zotero" + n + "Integration.skipInstallation"), n).to.equal(true);
    });

    it("on Linux each Zotero has a HOME of its own; elsewhere the environment is kept", () => {
        const dir = mkdtempSync(join(tmpdir(), "wv-home-")), keep = { ...process.env };
        try {
            process.env.HOME = "/home/wv-real";
            process.env.XDG_CONFIG_HOME = "/home/wv-real/.config";
            const env = ownHome(dir, "linux");
            expect(env.HOME).to.equal(join(dir, "home"));
            expect(existsSync(join(dir, "home")), "made before the start").to.equal(true);
            expect(Object.values(env).filter((v) => String(v).startsWith("/home/wv-real")), "no path into the real one").to.deep.equal([]);
            expect(process.env.HOME, "this process keeps its own").to.equal("/home/wv-real");
            expect(ownHome(dir, "win32").HOME).to.equal("/home/wv-real");
        }
        finally {
            for (const k of ["HOME", "XDG_CONFIG_HOME"]) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; }
            rmSync(dir, { recursive: true, force: true });
        }
    });

    it("each Zotero has a temporary folder of its own, on every system", () => {
        const dir = mkdtempSync(join(tmpdir(), "wv-tmp-")), was = process.env.TMPDIR;
        try {
            for (const system of ["linux", "win32", "darwin"]) {
                const own = join(dir, system), env = ownHome(own, system);
                for (const k of ["TMPDIR", "TMP", "TEMP"]) expect(env[k], system + " " + k).to.equal(join(own, "tmp"));
                expect(existsSync(join(own, "tmp")), "made before the start").to.equal(true);
            }
            expect(process.env.TMPDIR, "this process keeps its own").to.equal(was);
        }
        finally { rmSync(dir, { recursive: true, force: true }); }
    });

    it("WV_UPG_PREFS changes a pref for one run", () => {
        process.env.WV_UPG_PREFS = JSON.stringify({ "media.webspeech.synth.test": false });
        const p = read(prefsJs("plan.json", "data"));
        expect(p.get("media.webspeech.synth.test")).to.equal(false);
        expect(p.get("extensions.wvupgrade.plan")).to.equal("plan.json");
    });
});
