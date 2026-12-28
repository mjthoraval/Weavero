// Node-tier tests for scripts/check-release-lib.mjs -- what `npm run check:release` calls wrong before a
// release's push and before its tag (`npm run test:unit`, no Zotero, no network).
import { expect } from "chai";
// Node, not the plugin runtime: the tsconfig carries no @types/node (as amber-light.unit.ts).
// @ts-ignore
import { readFileSync, readdirSync } from "node:fs";
import { isRead, ciScripts, ciChecks, parseKnown, judgeWorkflows, hiddenReds, judgeVersions, judgeRefs, verdict } from "../../scripts/check-release-lib.mjs";

const run = (conclusion: string, createdAt: string, more: object = {}) =>
    ({ conclusion, createdAt, status: conclusion ? "completed" : "in_progress", event: "push", headSha: "a".repeat(40), attempt: 1, url: "u", ...more });
const LINT = { id: 1, name: "Workflow lint", path: ".github/workflows/zizmor.yml", state: "active" };
const TEST = { id: 2, name: "Test", path: ".github/workflows/test.yml", state: "active" };

describe("check-release — what CI runs", () => {
    it("reads the npm scripts of a workflow, not its comments, and never the publishing one", () => {
        const y = "      # npm run lint\n        run: npm run check:lint\n          npm run build --ignore-scripts\n          npm test\n          npm run release";
        expect(ciScripts(y)).to.deep.equal([{ name: "check:lint", args: [] }, { name: "build", args: ["--ignore-scripts"] }]);
    });

    it("takes the build apart, runs each check once, any strictly", () => {
        const scripts = { typecheck: "tsc", "check:any": "x", "check:lint": "x", "check:atlas": "x", build: "x", "test:unit": "x",
            prebuild: "npm run typecheck && npm run check:any && npm run check:lint", postbuild: "npm run check:atlas" };
        const c = ciChecks(scripts, [{ name: "typecheck", args: [] }, { name: "build", args: [] }, { name: "check:atlas", args: [] }, { name: "test:unit", args: [] }]);
        expect(c.missing).to.deep.equal([]);
        expect(c.run.map((r: string[]) => r.join(" "))).to.deep.equal(["run typecheck", "run check:any -- --strict", "run check:lint",
            "run build --ignore-scripts", "run check:atlas", "run test:unit"]);
    });

    it("names a script a workflow calls and package.json lacks", () => {
        expect(ciChecks({ typecheck: "tsc" }, [{ name: "check:waits", args: [] }]).missing).to.deep.equal(["check:waits"]);
    });

    it("this tree: every script its workflows call exists", () => {
        const dir = new URL("../../.github/workflows/", import.meta.url);
        const calls = readdirSync(dir).flatMap((f: string) => ciScripts(readFileSync(new URL(f, dir), "utf8")));
        const { scripts } = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
        const c = ciChecks(scripts, calls);
        expect(c.missing).to.deep.equal([]);
        expect(c.run.map((r: string[]) => r[1])).to.include.members(["check:lint", "check:any", "check:sync-io", "check:ignored", "check:size", "check:atlas", "test:unit"]);
    });
});

describe("check-release — main's workflows", () => {
    it("1.3.10: a workflow lint red for two weeks stops it, though Test is green", () => {
        const j = judgeWorkflows([LINT, TEST], { 1: [run("failure", "2026-12-22T19:04:11Z"), run("failure", "2026-12-08T10:00:00Z")], 2: [run("success", "2026-12-22T19:04:11Z")] });
        expect(j.wrong).to.have.length(1);
        expect(j.wrong[0]).to.contain("Workflow lint");
    });

    it("judges the newest finished run, whatever the order; an older red does not count", () => {
        const j = judgeWorkflows([LINT], { 1: [run("failure", "2026-12-08T10:00:00Z"), run("success", "2026-12-23T08:32:44Z")] });
        expect(j.wrong).to.deep.equal([]);
    });

    it("a newer unfinished run is named and does not hide the red under it; cancelled is not green", () => {
        const j = judgeWorkflows([LINT, TEST], { 1: [run("", "2026-12-23T09:00:00Z"), run("failure", "2026-12-22T19:04:11Z")], 2: [run("cancelled", "2026-12-23T08:32:44Z")] });
        expect(j.wrong).to.have.length(2);
        expect(j.notes[0]).to.contain("not finished");
    });

    it("--known lets one red pass, printed with its reason; a --known that matches no red is wrong", () => {
        const k = parseKnown(["--known", "Workflow lint: its repair is in this push", "--known", "Test"]);
        expect(k.wrong).to.have.length(1);
        const j = judgeWorkflows([LINT], { 1: [run("failure", "2026-12-22T19:04:11Z")] }, k.known);
        expect(j.wrong).to.deep.equal([]);
        expect(j.notes[0]).to.contain("KNOWN RED, its repair is in this push");
        expect(judgeWorkflows([LINT], { 1: [run("success", "2026-12-22T19:04:11Z")] }, k.known).wrong).to.have.length(1);
    });

    it("names what it does not judge: never run on main, informational, switched off, a fork's pull request", () => {
        const j = judgeWorkflows([LINT, { id: 3, name: "Grade", path: ".github/workflows/check-xpi.yml", state: "active" }, { ...TEST, state: "disabled_manually" }],
            { 1: [run("failure", "2026-12-22T19:04:11Z", { event: "pull_request" })], 3: [run("failure", "2026-12-22T19:04:11Z")] });
        expect(j.wrong).to.deep.equal([]);
        expect(j.notes.map((n: string) => n.split(":")[0])).to.deep.equal(["Workflow lint", "Grade", "Test"]);
    });

    it("names the red jobs a green run hides: not deciding, or green only when run again", () => {
        const j = hiddenReds("Test", 2, [{ name: "macOS 11", conclusion: "failure" }, { name: "Ubuntu", conclusion: "success" }], [{ name: "Ubuntu", conclusion: "failure" }]);
        expect(j).to.have.length(2);
        expect(j[1]).to.contain("Ubuntu. Name both runs");
        expect(hiddenReds("Test", 1, [{ name: "Ubuntu", conclusion: "success" }], [])).to.deep.equal([]);
    });
});

describe("check-release — versions, main and the tag", () => {
    it("the three files agree, on a release or a beta", () => {
        const v = (x: string, m = x) => judgeVersions({ manifest: m, pkg: x, lock: x, lockRoot: x });
        expect(v("1.4.0")).to.deep.equal([]);
        expect(v("1.4.0-beta.1")).to.deep.equal([]);
        expect(v("1.4.0", "1.3.11")).to.have.length(1);
        expect(v("1.4.0-dev.255")).to.have.length(1);
    });

    const refs = { branch: "main", head: "b".repeat(40), remote: "a".repeat(40), local: true, ancestor: true, ahead: 2, tag: "v1.4.0", remoteTag: "", localTag: "", dirty: "", headRuns: [] as object[] };
    const onHead = { ...refs, remote: refs.head };

    it("before the push: main's remote tip is a parent of HEAD, the tag is free, nothing uncommitted", () => {
        expect(judgeRefs(refs)).to.deep.include({ stage: "push", wrong: [] });
        for (const bad of [{ local: false }, { ancestor: false }, { remoteTag: "c" }, { localTag: "c" }, { dirty: " M package.json" }]) {
            expect(judgeRefs({ ...refs, ...bad }).wrong, JSON.stringify(bad)).to.have.length(1);
        }
    });

    it("before the tag: test.yml has a green push run on that very commit", () => {
        expect(judgeRefs({ ...onHead, headRuns: [run("success", "2026-12-23T08:37:01Z")] })).to.deep.include({ stage: "tag", wrong: [] });
        expect(judgeRefs(onHead).wrong).to.have.length(1);
        expect(judgeRefs({ ...onHead, headRuns: [run("", "2026-12-23T08:37:01Z")] }).wrong).to.have.length(1);
        expect(judgeRefs({ ...onHead, headRuns: [run("success", "2026-12-23T08:37:01Z", { event: "pull_request" })] }).wrong).to.have.length(1);
    });

    it("says ready, or everything wrong at once with exit 1", () => {
        expect(verdict("push", [])).to.deep.equal({ code: 0, text: "check:release: ready to push" });
        const v = verdict("push", ["one", "two"]);
        expect(v.code).to.equal(1);
        expect(v.text).to.contain("- one").and.to.contain("- two");
    });
});

describe("check-release — it only reads", () => {
    it("lets the reads through and refuses every write", () => {
        for (const c of ["gh run list --branch main", "gh run view 1 --json jobs", "gh api repos/o/r/actions/workflows --paginate", "git ls-remote origin", "git status --porcelain"]) {
            const [cmd, ...args] = c.split(" ");
            expect(isRead(cmd, args), c).to.equal(true);
        }
        for (const c of ["gh run rerun 1", "gh run cancel 1", "gh workflow run flip.yml", "gh release create v1", "gh api -X POST repos/o/r/actions/workflows/1/dispatches",
            "gh api repos/o/r/actions/workflows/1/dispatches -f ref=main", "git push origin main", "git tag v1", "git fetch", "git remote set-url origin x"]) {
            const [cmd, ...args] = c.split(" ");
            expect(isRead(cmd, args), c).to.equal(false);
        }
    });
});
