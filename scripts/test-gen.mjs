// The properties of test/unit/gen-*.unit.ts on NEW generated inputs, by hand and for longer than `npm run test:unit`,
// which tries the same few hundred each time (test/unit/gen.ts says how).
//
//   npm run test:gen                        5 s for each property, a seed never tried (test/unit/gen-seeds.txt)
//   WV_GEN_MS=60000 npm run test:gen        a minute for each
//   npm run test:gen -- -g "a DOI"          some properties only (any option of Mocha); the seed is not written down
//   WV_GEN_SEED=<s> WV_GEN_CASE=<n> npm run test:gen -- -g "<property>"     one input again, as a failure says it
//
// A fault found here is a new input: write it as a case of its own in the module's unit tests, with its repair.
import { spawnSync } from "node:child_process";
import { appendFileSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), ".."), units = join(root, "test", "unit"), list = join(units, "gen-seeds.txt");
const env = { ...process.env }, more = process.argv.slice(2);
if (!env.WV_GEN_CASE) env.WV_GEN_MS ||= "5000";
const tried = readFileSync(list, "utf8").split(/\r?\n/).filter((l) => /^\d/.test(l)).map((l) => parseInt(l, 10));
if (env.WV_GEN_SEED && !env.WV_GEN_CASE && tried.includes(Number(env.WV_GEN_SEED))) console.log(`[test-gen] seed ${env.WV_GEN_SEED} was tried already (test/unit/gen-seeds.txt)`);
env.WV_GEN_SEED ||= String(Math.max(0, ...tried) + 1);
const files = readdirSync(units).filter((f) => /^gen-.+\.unit\.ts$/.test(f)).map((f) => "test/unit/" + f);
console.log(`[test-gen] seed ${env.WV_GEN_SEED}, ${env.WV_GEN_CASE ? "input " + env.WV_GEN_CASE + " alone" : env.WV_GEN_MS + " ms for each property"}`);
const r = spawnSync(process.execPath, [join(root, "node_modules", "mocha", "bin", "mocha.js"), "--node-option", "import=tsx", ...files, ...more], { cwd: root, env, stdio: "inherit" });
// The whole of it, to its end: written down.
if (!env.WV_GEN_CASE && !more.length && r.status !== null) {
  const commit = String(spawnSync("git", ["rev-parse", "--short=9", "HEAD"], { cwd: root, encoding: "utf8" }).stdout || "?").trim();
  const when = new Date().toISOString().slice(0, 16).replace("T", " ");
  appendFileSync(list, `${env.WV_GEN_SEED.padEnd(6)}  ${when}  ${(env.WV_GEN_MS + " ms").padEnd(17)}  ${commit}  ${r.status ? r.status + " failed" : "all hold"}\n`);
  console.log("[test-gen] written in test/unit/gen-seeds.txt");
}
process.exit(r.status ?? 1);
