// The update test (test/upgrade/run.mjs) stops a Zotero of its own that outlived its launcher, and no other program. On Linux the
// launcher is a script that starts another file, zotero-bin: asked "do you run the launcher?", the Zotero left said no, and it
// stayed on the computer after the run (31 Dec 2026). Here with a made-up launcher and a made-up program.
import { expect } from "chai";
// @ts-ignore -- Node's own modules, without @types/node (as backup.unit.ts)
import { spawn } from "node:child_process";
// @ts-ignore
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
// @ts-ignore
import { tmpdir } from "node:os";
// @ts-ignore
import { join } from "node:path";

declare const process: { platform: string; execPath: string; kill(pid: number, signal: number | string): void };

const LINUX = process.platform === "linux";

describe("test/upgrade/run.mjs -- it stops the Zotero it started, and no other", () => {
    let isOwn: (pid: number, exe: string, profile: string) => boolean;
    let stopOwn: (pid: number, exe: string, profile: string) => { killed: boolean; said: string };
    let dir = "", exe = "", started: number[] = [];
    // Loaded by its address: a static import would draw this Node script into the typecheck.
    before(async () => { ({ isOwn, stopOwn } = await import(new URL("../upgrade/run.mjs", import.meta.url).href) as { isOwn: typeof isOwn; stopOwn: typeof stopOwn }); });
    beforeEach(() => {
        dir = mkdtempSync(join(tmpdir(), "wv-stop-"));
        started = [];
        exe = process.execPath;
        if (!LINUX) return;
        // As Zotero's own launcher on Linux: a script, and the program it starts is another file.
        exe = join(dir, "zotero");
        writeFileSync(exe, "#!/bin/sh\n\"" + process.execPath + "\" -e 'console.log(process.pid); setInterval(() => {}, 1000)' -- \"$@\"\n", { mode: 0o755 });
    });
    afterEach(() => {
        for (const pid of started) { try { process.kill(pid, "SIGKILL"); } catch (e) { /* ignored: gone already */ } }
        rmSync(dir, { recursive: true, force: true });
    });

    /** The made-up program on `profile`, its launcher killed as at the time limit: its pid. */
    async function left(profile: string): Promise<number> {
        const args = ["-profile", profile, "-no-remote"];
        const child = spawn(exe, LINUX ? args : ["-e", "console.log(process.pid); setInterval(() => {}, 1000)", "--", ...args], { stdio: ["ignore", "pipe", "ignore"] });
        const pid = await new Promise<number>((resolve, reject) => {
            child.stdout.on("data", (d: unknown) => resolve(Number(String(d).trim())));
            child.on("error", reject);
        });
        started.push(pid);
        if (LINUX) {
            expect(pid, "the launcher is another process").to.not.equal(child.pid);
            const gone = new Promise((r) => child.on("exit", r));
            child.kill("SIGKILL");
            await gone;
        }
        return pid;
    }
    const alive = (pid: number): boolean => { try { process.kill(pid, 0); return true; } catch (e) { return false; } };

    it("the one left on this test's profile is stopped", async () => {
        const profile = join(dir, "profile"), pid = await left(profile);
        expect(isOwn(pid, exe, profile), "known as its own").to.equal(true);
        expect(stopOwn(pid, exe, profile)).to.deep.equal({ killed: true, said: "killed pid " + pid });
        for (let i = 0; i < 100 && isOwn(pid, exe, profile); i++) await new Promise((r) => setTimeout(r, 50));
        expect(isOwn(pid, exe, profile), "still there").to.equal(false);
    });

    it("the same program on another profile is left alone", async function () {
        if (!LINUX) return;   // elsewhere the program is known by its file
        const pid = await left(join(dir, "profile2"));
        for (const mine of [join(dir, "profile"), dir, ""]) expect(stopOwn(pid, exe, mine).killed, "for " + mine).to.equal(false);
        expect(alive(pid)).to.equal(true);
    });

    it("another program, or no pid, is left alone", async () => {
        const profile = join(dir, "profile"), pid = await left(profile);
        expect(stopOwn(0, exe, profile).killed, "no pid").to.equal(false);
        if (!LINUX) expect(stopOwn(pid, join(dir, "zotero"), profile).killed, "another file").to.equal(false);
        // This test itself, which was given no such profile.
        expect(stopOwn(Number((process as unknown as { pid: number }).pid), join(dir, "zotero"), profile).killed).to.equal(false);
        expect(alive(pid)).to.equal(true);
    });
});
