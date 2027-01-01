// Which unit tests (test/unit/*.unit.ts) a change can affect, and what each of them depends on: the files it imports, the
// files those import, and so on, plus the files of the repository that any of them reads by itself. The decision part of
// scripts/pick-units.mjs, free of I/O (test/unit/pick-units.unit.ts runs it on made-up files).
//
// A doubt picks the test: an import is followed whatever its form, `import type` included; a file that reads the disk,
// or starts a program, depends on every file and folder of the repository that its text names, and on the whole
// repository when it names none.

/** A change of these can change any unit test's result: the packages, how the TypeScript is read, how Mocha runs. */
export const EVERY_UNIT = [/^package(-lock)?\.json$/, /^tsconfig[^/]*\.json$/, /^\.mocharc\b/];

/** package.json, or the lock file, without the add-on's own version (the lock's first two): a version bump, which every
 *  build makes, changes no test. */
export function withoutVersion(path, text) {
  let n = path === "package.json" ? 1 : path === "package-lock.json" ? 2 : 0;
  return n ? text.replace(/^(\s*"version": )"[^"]*"/gm, (m, a) => (n-- > 0 ? a + '""' : m)) : text;
}

const UNIT_RE = /^test\/unit\/.+\.unit\.ts$/;
const IMPORT_RE = /\b(?:import|export)\b[^"'`;]*?\bfrom\s*["']([^"'\n]+)["']|\bimport\s*["']([^"'\n]+)["']|\b(?:import|require)\s*\(\s*["'`]([^"'`\n$]+)["'`]\s*\)/g;
/** It reads the disk, starts a program, or imports a file whose name it works out. Not asked of src/: that code runs in
 *  Zotero, without Node's modules, and what it opens there a unit test gives it. */
const READS_RE = /(?:\bfrom|\bimport|\b(?:import|require)\s*\()\s*["'](?:node:)?(?:fs|fs\/promises|child_process|vm|module|worker_threads)["']|\b(?:import|require)\s*\(\s*(?!["'][^"'\n]*["']\s*\))/;
const TEXT_RE = /"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g;

/** The folders of `paths`, "a/b" for "a/b/c.ts". */
export function foldersOf(paths) {
  const out = new Set();
  for (const p of paths) for (let i = p.indexOf("/"); i >= 0; i = p.indexOf("/", i + 1)) out.add(p.slice(0, i));
  return out;
}

/** "../x" from "a/b/c.ts" -> "a/x"; null when it leaves the repository. */
function from(file, rel) {
  const parts = file.split("/").slice(0, -1);
  for (const seg of rel.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg !== "..") parts.push(seg);
    else if (!parts.length) return null;
    else parts.pop();
  }
  return parts.join("/");
}

/** What `file` itself depends on: { files, folders, all } -- `all`: it reads something it does not name. */
export function readsOf(file, text, paths, folders) {
  const files = new Set(), dirs = new Set();
  let unknown = false;
  for (const m of text.matchAll(IMPORT_RE)) {
    const spec = m[1] || m[2] || m[3];
    if (!spec.startsWith(".")) continue;   // a package: package-lock.json stands for it
    const p = from(file, spec);
    const hit = p === null ? undefined : [p, p + ".ts", p + ".js", p + ".mjs", p + ".d.ts", p + "/index.ts", p.replace(/\.js$/, ".ts")].find((c) => paths.has(c));
    if (hit) files.add(hit);
    else unknown = true;
  }
  let all = unknown;
  if (!file.startsWith("src/") && READS_RE.test(text)) {
    let named = false;
    const take = (p) => {
      if (p && paths.has(p)) { files.add(p); return true; }
      if (p && folders.has(p)) { dirs.add(p); return true; }
      return false;
    };
    for (const m of text.matchAll(TEXT_RE)) {
      const whole = m[1] ?? m[2] ?? m[3];
      // The name of a file or a folder, alone or in a longer text ("node scripts/x.mjs", `${root}src/locale/${l}`).
      for (const w of whole.match(/[\w.@-]+(?:\/[\w.@-]+)*/g) || []) {
        if (!w.includes("/") && whole.replace(/^[./]+|\/$/g, "") !== w && !/\.\w+$/.test(w)) continue;   // a word of a sentence
        const up = from(file, whole.startsWith(".") ? whole.slice(0, whole.indexOf(w) + w.length) : w);
        if (take(w) || take(up)) { named = true; continue; }
        // "src/locale/xx/none.ftl": the nearest folder that is there.
        for (let i = w.lastIndexOf("/"); i > 0; i = w.lastIndexOf("/", i - 1)) if (take(w.slice(0, i))) { named = true; break; }
      }
    }
    if (!named) all = true;
  }
  return { files, folders: dirs, all };
}

/** The unit tests of `paths`, each with all it depends on, itself included.
 *  input: { paths: Set of every file of the repository, textOf: (path) => string }
 *  returns Map(unit -> { files: Set, folders: Set, all: boolean, via: Map(file -> the one that led to it) }) */
export function unitInputs({ paths, textOf }) {
  const folders = foldersOf(paths), own = new Map(), out = new Map();
  const ownOf = (f) => {
    let r = own.get(f);
    if (!r) { r = /\.(?:[cm]?[jt]s)$/.test(f) ? readsOf(f, textOf(f), paths, folders) : { files: new Set(), folders: new Set(), all: false }; own.set(f, r); }
    return r;
  };
  for (const unit of [...paths].filter((p) => UNIT_RE.test(p)).sort()) {
    const files = new Set([unit]), dirs = new Set(), via = new Map();
    let all = false;
    for (const f of files) {   // grows while it is walked
      const r = ownOf(f);
      if (r.all) all = true;
      for (const d of r.folders) dirs.add(d);
      for (const g of r.files) if (!files.has(g)) { files.add(g); via.set(g, f); }
    }
    out.set(unit, { files, folders: dirs, all, via });
  }
  return out;
}

const inside = (p, folders) => { for (const d of folders) if (p.startsWith(d + "/")) return d; return null; };

/** The unit tests that the change of the files `changed` (removed ones included) can affect: Map(unit -> why).
 *  `bumped`: those of `changed` that changed by the add-on's version alone (withoutVersion). */
export function pickUnits(inputs, changed, bumped = new Set()) {
  const picked = new Map(), every = changed.find((f) => EVERY_UNIT.some((re) => re.test(f)) && !bumped.has(f));
  for (const [unit, { files, folders, all, via }] of inputs) {
    if (every) { picked.set(unit, `${every} changed`); continue; }
    for (const f of changed) {
      if (f === unit) { picked.set(unit, "changed"); break; }
      if (files.has(f)) { picked.set(unit, via.get(f) === unit ? `uses ${f}` : `uses ${f} (through ${via.get(f)})`); break; }
      const d = inside(f, folders);
      if (d) { picked.set(unit, `reads ${d}/ (${f})`); break; }
      if (all) { picked.set(unit, `reads files it does not name (${f})`); break; }
    }
  }
  return picked;
}

/** What `unit` was run on, as lines "path hash": its record is good for exactly this. `hashOf`: a file's content hash;
 *  with `true`, without the add-on's version, for a test that does not read that file itself. A test that reads what it
 *  does not name depends on every file. */
export function inputLines({ files, folders, all }, paths, hashOf) {
  const own = (p) => all || files.has(p) || !!inside(p, folders);
  return [...paths].filter((p) => own(p) || EVERY_UNIT.some((re) => re.test(p))).sort().map((p) => `${p} ${hashOf(p, !own(p))}`);
}
