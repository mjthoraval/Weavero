// The logic of `npm run check:release` (scripts/check-release.mjs): pure, no Node module, so the unit test
// (test/unit/check-release.unit.ts) can import it. What is checked, and why, is in check-release.mjs.

/** The commands the check may give `gh` and `git`: each only reads. Anything else is refused before it runs. */
const READS = [
    /^gh run (list|view)( |$)/,
    /^gh api (?!.*(^| )(-X|--method|-f|--raw-field|-F|--field|--input)\b)repos\/[\w.-]+\/[\w.-]+\/actions\/workflows\b/,
    /^git (rev-parse|ls-remote|status|merge-base|rev-list|remote get-url|cat-file)( |$)/,
];

/** True when `cmd args` can only read. */
export function isRead(cmd, args) {
    const line = [cmd, ...args].join(" ");
    return READS.some(re => re.test(line));
}

/** Never run by the check, whatever a workflow calls: this one publishes. */
const NEVER = new Set(["release"]);

/** The npm scripts a workflow file calls (`npm run <script> [--flag ...]`, comment lines apart), in order. */
export function ciScripts(yaml) {
    const out = [];
    for (const line of String(yaml).split(/\r?\n/)) {
        if (/^\s*#/.test(line)) continue;
        for (const m of line.matchAll(/\bnpm run ([\w:.-]+)((?: --?[\w-]+)*)/g)) {
            if (!NEVER.has(m[1])) out.push({ name: m[1], args: m[2].trim().split(" ").filter(Boolean) });
        }
    }
    return out;
}

/** The checks to run, each once, so that one red does not hide the next. `npm run build` is taken apart into
 *  its prebuild, the bare build and its postbuild (npm stops a `&&` chain at the first failure).
 *  @returns {{ run: string[][], missing: string[] }} npm argument lists, and the scripts package.json lacks */
export function ciChecks(scripts, calls) {
    const run = [], missing = [], seen = new Set();
    const add = (name, args) => {
        if (seen.has(name)) return;
        seen.add(name);
        if (!scripts[name]) missing.push(name);
        else run.push(["run", name, ...args]);
    };
    const chain = (text) => { for (const c of ciScripts(text || "")) add(c.name, c.args); };
    // The build first: it needs the ratchets before it, and check:atlas after it.
    const calledBuild = calls.some(c => c.name === "build");
    if (calledBuild) {
        chain(scripts.prebuild);
        add("build", ["--ignore-scripts"]);
        chain(scripts.postbuild);
    }
    for (const c of calls) if (c.name !== "build") add(c.name, c.args);
    // CI lets a lowered `any` count pass with a stale baseline; a release does not.
    for (const r of run) if (r[1] === "check:any") r.push("--", "--strict");
    return { run, missing };
}

/** `--known "<workflow>: <reason>"`, repeatable. */
export function parseKnown(argv) {
    const known = {}, wrong = [];
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] !== "--known") continue;
        const text = argv[++i] || "";
        const at = text.indexOf(": ");
        const name = at > 0 ? text.slice(0, at).trim() : "", reason = at > 0 ? text.slice(at + 2).trim() : "";
        if (name && reason) known[name] = reason;
        else wrong.push(`--known needs "<workflow>: <reason>", got "${text}"`);
    }
    return { known, wrong };
}

/** Workflows whose result decides nothing, by file: named in the output, never judged. */
export const INFORMATIONAL = {
    ".github/workflows/check-xpi.yml": "grades a published XPI on its tag, decides nothing",
};

const by = (r) => `${r.conclusion || r.status} on ${String(r.headSha).slice(0, 8)}, ${r.createdAt}, ${r.url}`;

/** The newest finished run on main of every workflow.
 *  @param {{ id: number, name: string, path: string, state: string }[]} workflows
 *  @param {Record<string, any[]>} runs `gh run list`'s runs, by workflow id
 *  @param {Record<string, string>} known */
export function judgeWorkflows(workflows, runs, known = {}) {
    const wrong = [], notes = [], used = new Set();
    for (const w of workflows) {
        if (INFORMATIONAL[w.path]) { notes.push(`${w.name}: not judged (${INFORMATIONAL[w.path]})`); continue; }
        if (w.state !== "active") { notes.push(`${w.name}: not judged (${w.state})`); continue; }
        // A pull request from a fork's own `main` carries that branch name too.
        const list = (runs[w.id] || []).filter(r => !/^pull_request/.test(r.event))
            .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
        if (!list.length) { notes.push(`${w.name}: never run on main`); continue; }
        const last = list.find(r => r.status === "completed");
        if (list[0] !== last) notes.push(`${w.name}: a newer run is not finished (${by(list[0])})`);
        if (!last) continue;
        if (last.conclusion === "success") {
            notes.push(`${w.name}: ${by(last)}${last.attempt > 1 ? `, attempt ${last.attempt}` : ""}`);
        } else if (known[w.name]) {
            used.add(w.name);
            notes.push(`${w.name}: KNOWN RED, ${known[w.name]} (${by(last)})`);
        } else {
            wrong.push(`${w.name}: its newest finished run on main is not green: ${by(last)}. Repair it, or --known "${w.name}: <reason>"`);
        }
    }
    for (const name of Object.keys(known)) if (!used.has(name)) wrong.push(`--known "${name}": no red workflow of that name`);
    return { wrong, notes };
}

/** Red jobs a green run hides: a job that does not decide, or one that passed only when run again. */
export function hiddenReds(name, attempt, jobs, earlier) {
    const red = (l) => l.filter(j => !["success", "skipped", "neutral", null, ""].includes(j.conclusion)).map(j => j.name);
    const out = red(jobs).map(j => `${name}: red but not deciding: ${j}`);
    if (attempt > 1) for (const j of red(earlier)) out.push(`${name}: red before attempt ${attempt}: ${j}. Name both runs in the notes draft`);
    return out;
}

/** The three version files. */
export function judgeVersions({ manifest, pkg, lock, lockRoot }) {
    const wrong = [];
    if (new Set([manifest, pkg, lock, lockRoot]).size !== 1) {
        wrong.push(`the version files differ: src/manifest.json ${manifest}, package.json ${pkg}, package-lock.json ${lock} and ${lockRoot}`);
    }
    if (!/^\d+\.\d+\.\d+(-beta\.\d+)?$/.test(String(pkg))) wrong.push(`${pkg} is neither a release (X.Y.Z) nor a beta (X.Y.Z-beta.N)`);
    return wrong;
}

/** Where main and the tag stand on the remote. `stage`: "push" (main not pushed yet) or "tag" (main is HEAD).
 *  In `r`: `remote` is the branch's commit there ("" = no such branch), `local` whether this clone has it,
 *  `remoteTag` and `localTag` commits ("" = none), `dirty` git status's lines, `headRuns` test.yml's runs on HEAD. */
export function judgeRefs(r) {
    const wrong = [], notes = [], s = (x) => String(x).slice(0, 8);
    const stage = r.remote === r.head ? "tag" : "push";
    if (r.dirty) wrong.push(`uncommitted changes, so the checks did not read what would be pushed:\n${r.dirty}`);
    if (r.remoteTag) wrong.push(`${r.tag} is already on the remote (${s(r.remoteTag)})`);
    if (r.localTag && r.localTag !== r.head) wrong.push(`the local tag ${r.tag} is on ${s(r.localTag)}, not on HEAD ${s(r.head)}`);
    if (stage === "tag") {
        const runs = (r.headRuns || []).filter(x => x.event === "push");
        if (!runs.some(x => x.conclusion === "success")) {
            const why = runs.length ? runs.map(by).join("; ") : "no push run on it";
            wrong.push(`test.yml is not green on ${s(r.head)}: ${why}`);
        }
        notes.push(`${r.branch} on the remote is HEAD ${s(r.head)}: checked for the tag ${r.tag}`);
    } else if (!r.remote) {
        notes.push(`${r.branch} is not on the remote yet`);
    } else if (!r.local) {
        wrong.push(`${r.branch} on the remote is ${s(r.remote)}, which this clone does not have: it moved, fetch and look`);
    } else if (!r.ancestor) {
        wrong.push(`${r.branch} on the remote (${s(r.remote)}) is not a parent of HEAD ${s(r.head)}: it moved`);
    } else {
        notes.push(`${r.branch} on the remote is ${s(r.remote)}; the push adds ${r.ahead} commit(s)`);
    }
    return { stage, wrong, notes };
}

/** The last lines, and the exit code. */
export function verdict(stage, wrong) {
    if (!wrong.length) return { code: 0, text: `check:release: ready to ${stage === "tag" ? "push the tag" : "push"}` };
    return { code: 1, text: `check:release: NOT ready, ${wrong.length} thing(s) wrong:\n` + wrong.map(w => "  - " + w).join("\n") };
}
