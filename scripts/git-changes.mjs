// The changes of a git range as scripts/test-diff.mjs reads them: what a change does to
// itself must not decide what is shown of it. So:
//   - the attributes (.gitattributes) come from the BASE, never from the change or the folder this runs in
//     (`test/** -diff` there would make git print "Binary files differ" and nothing else);
//   - the file names come from git's own list (-z), not from the patch's headers, which quote or blur some names;
//   - a file whose content git does not print (it holds a NUL byte, for one) is named in `hidden`.
// Reads git only.

import { spawnSync } from "node:child_process";

/** The first git with --attr-source. GitHub's ubuntu-latest had 2.56.1 on 2026-12-26. */
const MIN_GIT = [2, 41];

/** Whether the text of `git --version` names a git new enough for --attr-source. */
function gitIsNew(versionText) {
    const m = /(\d+)\.(\d+)/.exec(versionText || "");
    if (!m) return false;
    const major = Number(m[1]), minor = Number(m[2]);
    return major > MIN_GIT[0] || (major === MIN_GIT[0] && minor >= MIN_GIT[1]);
}

/** Files that are binary by nature: git printing nothing of them is no surprise. */
const BINARY_RE = /\.(?:png|jpe?g|gif|webp|ico|icns|pdf|xpi|zip|gz|epub|woff2?|ttf|otf)$/i;

/**
 * The files changed in a range, with the patch.
 * @param {string} cwd      a folder of the repository
 * @param {string} base     the revision whose attributes count
 * @param {string[]} range  git diff's range: ["a...b"], or ["a", "b"]
 * @param {string[]} paths  only these paths ([]: all)
 * @returns {{ patch: string, entries: { status: string, oldPath: string, path: string }[], hidden: string[] }}
 *   `entries`: one per section of the patch, in its order; `hidden`: the files whose content the patch lacks
 * @throws {Error} when git is too old or fails: the caller exits 2, it never reads as "no change"
 */
export function changes(cwd, base, range, paths = []) {
    const git = (...argv) => {
        const r = spawnSync("git", argv, { cwd, encoding: "utf8", maxBuffer: 512 * 1024 * 1024 });
        if (r.error || r.status !== 0) {
            throw new Error(`git ${argv.join(" ")} failed: ${(r.stderr || "").trim() || (r.error ? r.error.message : `exit ${r.status}`)}`);
        }
        return r.stdout;
    };
    const version = git("--version").trim();
    if (!gitIsNew(version)) {
        throw new Error(`${version} is too old: git ${MIN_GIT.join(".")} or newer is needed (--attr-source reads the attributes from the base).`);
    }
    // The flags a contributor's own git settings could change are given, so that everyone reads the same patch.
    const diff = (...what) => git(`--attr-source=${base}`, "diff", "--no-color", "--no-ext-diff", "--no-textconv", "-M",
        "--ignore-submodules=none", "--submodule=short", "--src-prefix=a/", "--dst-prefix=b/", "--inter-hunk-context=0",
        ...what, ...range, "--", ...paths);

    const entries = [];
    const names = diff("--name-status", "-z").split("\0");
    for (let i = 0; i < names.length - 1;) {
        const status = names[i++][0], oldPath = names[i++], path = /[RC]/.test(status) ? names[i++] : oldPath;
        // A file that becomes a link (or back) is two sections of the patch: one deleted, one added.
        if (status === "T") entries.push({ status: "D", oldPath, path }, { status: "A", oldPath, path });
        else entries.push({ status, oldPath, path });
    }

    const hidden = [];
    const stats = diff("--numstat", "-z").split("\0");
    for (let i = 0; i < stats.length - 1;) {
        const [added, , name] = stats[i++].split("\t");
        const path = name || (i += 2, stats[i - 1]);   // a rename: "n<tab>n<tab>", the old name, the new one
        if (added === "-" && !BINARY_RE.test(path)) hidden.push(path);
    }

    const patch = diff("--unified=0");
    const sections = patch.match(/^diff --git /gm)?.length ?? 0;
    if (sections !== entries.length) throw new Error(`git lists ${entries.length} changed files, but its patch has ${sections}.`);
    return { patch, entries, hidden };
}
