// What must hold before a release's push of main, and again before its tag. It only reads GitHub.
//
//   npm run check:release                                         (node scripts/check-release.mjs)
//   npm run check:release -- --known "<workflow>: <reason>"       (a red workflow accepted, printed; repeatable)
//   npm run check:release -- --branch release-1.3.x               (a patch on an older line: that branch, not main)
//
// Why (2026-12-23): 1.3.10 went out while main's Workflow lint had been red since 8 December, unread; 1.3.11 was
// pushed with a stale scripts/lint-baseline.json, which `npm run build` only mentions and CI refuses. 1.4.0-beta.1's
// push lost twelve jobs to their time limit (2026-12-24).
//
//   a. Every npm script the workflows call (.github/workflows/*.yml, read at each run, so the list follows them)
//      exists and passes with CI=true, as on GitHub; `check:any` with --strict, which CI does not ask for. Not
//      `npm test`: the suite is a gate of its own. And `check:ci-time`, which no workflow calls: whether test.yml's
//      jobs would end within their time limit.
//   b. The newest finished run on main of every workflow is a success. Named, not judged: a workflow never run on
//      main, a switched-off one, one that decides nothing (INFORMATIONAL in the lib). Red jobs inside a green
//      run are named too.
//   c. The version files agree; the tag is not on the remote; the remote's branch is a parent of HEAD (before the
//      push), or is HEAD, with a green test.yml on it (before the tag); nothing is uncommitted.
//   d. "ready to push", or everything wrong at once and exit 1. GitHub not reached: b was not checked, exit 1.
//
// The rules are in check-release-lib.mjs (unit test: test/unit/check-release.unit.ts).

import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { isRead, ciScripts, ciChecks, parseKnown, judgeWorkflows, hiddenReds, judgeVersions, judgeRefs, verdict } from "./check-release-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const RUN_FIELDS = "attempt,conclusion,createdAt,databaseId,event,headSha,status,url";

const text = (f) => readFileSync(join(ROOT, f), "utf8");
const json = (f) => JSON.parse(text(f));

/** The output of a command that only reads. Throws when it is not one, or when it fails. */
function read(cmd, ...args) {
    if (!isRead(cmd, args)) throw new Error(`refused, not a read: ${cmd} ${args.join(" ")}`);
    const r = spawnSync(cmd, args, { cwd: ROOT, encoding: "utf8", timeout: 60000, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
    if (r.error) throw r.error;
    if (r.status !== 0) throw new Error(`${cmd} ${args.slice(0, 2).join(" ")}: ${(r.stderr || r.stdout).trim().split("\n")[0]}`);
    return r.stdout.trim();
}
/** Whether a git question is answered yes (exit 0). */
function yes(...args) {
    try { read("git", ...args); return true; } catch { return false; }
}
const message = (e) => (e instanceof Error ? e.message : String(e));

/** a. */
function checkScripts() {
    const wrong = [], dir = join(ROOT, ".github", "workflows");
    const calls = readdirSync(dir).filter(f => /\.ya?ml$/.test(f)).sort().flatMap(f => ciScripts(readFileSync(join(dir, f), "utf8")));
    calls.push({ name: "check:ci-time", args: [] });
    const { run, missing } = ciChecks(json("package.json").scripts, calls);
    for (const name of missing) wrong.push(`a workflow calls \`npm run ${name}\`, which package.json does not have`);
    for (const args of run) {
        const t0 = Date.now();
        // One string through the shell: npm is npm.cmd on Windows. The names come from package.json's own keys.
        const r = spawnSync(["npm", ...args].join(" "), { cwd: ROOT, encoding: "utf8", shell: true, maxBuffer: 256 * 1024 * 1024, env: { ...process.env, CI: "true" } });
        const name = args.slice(1).join(" "), s = ((Date.now() - t0) / 1000).toFixed(0);
        console.log(`  ${r.status === 0 ? "ok " : "RED"} npm run ${name} (${s} s)`);
        if (r.status !== 0) {
            const tail = `${r.stdout || ""}\n${r.stderr || ""}`.split("\n").filter(l => l.trim() && !/^(> |npm )/.test(l)).slice(-15);
            wrong.push(`\`npm run ${name}\` fails (run with CI=true):\n${tail.map(l => "      " + l).join("\n")}`);
        }
    }
    return wrong;
}

/** b. */
function checkWorkflows(repo, known) {
    const workflows = JSON.parse(read("gh", "api", `repos/${repo}/actions/workflows?per_page=100`)).workflows;
    const runs = {};
    for (const w of workflows) {
        if (w.state === "active") runs[w.id] = JSON.parse(read("gh", "run", "list", "-R", repo, "--workflow", String(w.id), "--branch", "main", "--limit", "20", "--json", RUN_FIELDS));
    }
    const j = judgeWorkflows(workflows, runs, known);
    const test = workflows.find(w => w.path === ".github/workflows/test.yml");
    const last = test && (runs[test.id] || []).find(r => r.status === "completed" && !/^pull_request/.test(r.event));
    if (last && last.conclusion === "success") {
        const jobs = (attempt) => JSON.parse(read("gh", "run", "view", String(last.databaseId), "-R", repo, "--attempt", String(attempt), "--json", "jobs")).jobs;
        const earlier = [];
        for (let a = 1; a < last.attempt; a++) earlier.push(...jobs(a));
        j.notes.push(...hiddenReds(test.name, last.attempt, jobs(last.attempt), earlier));
    }
    return j;
}

/** c. */
function checkRefs(repo, branch, tag) {
    const head = read("git", "rev-parse", "HEAD"), ref = `refs/heads/${branch}`;
    const refs = {};
    for (const l of read("git", "ls-remote", "origin", ref, `refs/tags/${tag}`).split("\n").filter(Boolean)) {
        const [sha, name] = l.split(/\s+/);
        refs[name] = sha;
    }
    const remote = refs[ref] || "";
    const local = !!remote && yes("cat-file", "-e", `${remote}^{commit}`);
    const ancestor = local && yes("merge-base", "--is-ancestor", remote, head);
    let localTag = "";
    if (yes("rev-parse", "--verify", "--quiet", `refs/tags/${tag}`)) localTag = read("git", "rev-parse", `refs/tags/${tag}^{commit}`);
    const headRuns = remote === head
        ? JSON.parse(read("gh", "run", "list", "-R", repo, "--workflow", "test.yml", "--commit", head, "--limit", "20", "--json", RUN_FIELDS)) : [];
    return judgeRefs({
        branch, head, remote, local, ancestor, tag, localTag, headRuns,
        ahead: ancestor ? Number(read("git", "rev-list", "--count", `${remote}..${head}`)) : 0,
        remoteTag: refs[`refs/tags/${tag}`] || "",
        dirty: read("git", "status", "--porcelain", "--untracked-files=no"),
    });
}

function main() {
    const argv = process.argv.slice(2);
    const at = argv.indexOf("--branch"), branch = at >= 0 ? argv[at + 1] || "" : "main";
    const { known, wrong } = parseKnown(argv);
    if (!/^[\w./-]+$/.test(branch) || branch.startsWith("-")) {
        console.error("check:release: --branch needs a branch name");
        process.exit(1);
    }

    console.log("a. what CI runs, as CI runs it");
    wrong.push(...checkScripts());

    const lock = json("package-lock.json"), pkg = json("package.json").version;
    wrong.push(...judgeVersions({ manifest: json("src/manifest.json").version, pkg, lock: lock.version, lockRoot: lock.packages[""].version }));

    let stage = "push", repo = "";
    try {
        const m = /github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?$/.exec(read("git", "remote", "get-url", "origin"));
        if (!m) throw new Error("origin is not a GitHub repository");
        repo = m[1];
        const w = checkWorkflows(repo, known);
        console.log("b. main's workflows");
        for (const n of w.notes) console.log("  " + n);
        wrong.push(...w.wrong);
    } catch (e) {
        wrong.push(`main's workflows were NOT checked: ${message(e)}`);
    }
    try {
        const r = checkRefs(repo, branch, "v" + pkg);
        stage = r.stage;
        console.log(`c. ${branch} and v${pkg} on the remote`);
        for (const n of r.notes) console.log("  " + n);
        wrong.push(...r.wrong);
    } catch (e) {
        wrong.push(`${branch} and the tag on the remote were NOT checked: ${message(e)}`);
    }

    const v = verdict(stage, wrong);
    if (v.code) console.error(v.text); else console.log(v.text);
    process.exit(v.code);
}

main();
