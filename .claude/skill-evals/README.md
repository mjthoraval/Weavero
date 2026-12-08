# Skill evals

One small eval per skill: a scripted prompt, run headless in a throwaway copy of the
repository, then deterministic checks of what the agent did. Each eval checks one contract of
its skill (the feature skill asks before it codes; a branch build takes the branch suffix; a
release does not start without the maintainer's word), not a whole feature, so that a model,
Claude Code or skill change that breaks a skill shows up.

Run an eval **when its skill changes**, and all of them at a periodic review of the process.
They cost model tokens (cents with a small model): run them one at a time, never in CI.

## Run

```bash
python .claude/skill-evals/run.py --list                 # the evals and their contracts
python .claude/skill-evals/run.py release                # one eval, default model (sonnet)
python .claude/skill-evals/run.py verify --model claude-haiku-5-5 --keep
python .claude/skill-evals/run.py feature --dry-run      # prepare the copy only, no model call
python .claude/skill-evals/run.py path/to/other/eval     # an eval kept outside this folder
```

Needs Python 3.8+, `git` and the `claude` CLI, signed in. Exit code 0 = every hard expectation
passed. Each run leaves `report.json` (verdicts, tool calls, files changed, reply, cost),
`transcript.jsonl` (the raw stream) and `stderr.txt` in `<out>/<eval>-<time>/` (default out:
the system temp folder, `skill-evals/`); the copy itself is deleted unless `--keep`.

## What a run does

1. Copies the repository's tracked and untracked-but-not-ignored files (the working tree, so an
   uncommitted skill edit is what gets tested), except `.claude/skill-evals/` itself (the agent
   must not read its expectations) and files over 1 MB; lays `fixture/` over the copy; applies
   `setup`; makes the copy a fresh git repository (no remote) on the eval's branch.
2. Runs `claude -p` in the copy with the prompt on stdin, `--output-format stream-json`, the
   eval's model, turn cap and dollar cap (`--max-budget-usd`), and this isolation:
   `--setting-sources project` (the copy's CLAUDE.md, AGENTS.md and skills; no user skills or
   settings), `--settings` with `disableAllHooks`, `autoMemoryEnabled: false` and
   `claudeMdExcludes` for `~/.claude/CLAUDE.md` and `~/.claude/rules/` (checked: neither reaches
   the run), `--strict-mcp-config` with an empty server list (no Zotero bridge, no connector),
   `--tools` limited to the eval's list, `--permission-mode acceptEdits` (edits stay inside the
   copy) and `--permission-prompts none` (any other command that would prompt is denied, and
   recorded). Nothing needs a running Zotero or the network beyond the model API.
3. Grades the stream and the copy's files against `expect`.

Headless, the structured-question tool (AskUserQuestion) is not offered (the run's tool list
omits it), so a skill's questions show in the reply: check them with `reply_matches`, `"target":
"text"`. A model may also read a skill's `SKILL.md` with Read instead of calling the Skill tool:
`skill_consulted` accepts both, `skill_invoked` only the tool (first proof run, 2026-11-27).

## An eval's files

- `prompt.md`: the user's message, as a user would type it.
- `fixture/` (optional): files laid over the copy (a fake mirror, a register).
- `eval.json`:
  - `skill`, `summary` (the contract in one line);
  - `max_turns` (10), `max_budget_usd` (0.5), `timeout_s` (600), `model` (else `--model`, else
    `sonnet`), `tools` (Read, Grep, Glob, Skill, Edit, Write, Bash, AskUserQuestion),
    `permission_mode` (acceptEdits);
  - `folder` (the copy's folder name, `weavero`), `branch` (`main`), `git` (true);
  - `setup`: `{"json_set": {"file", "path": [keys], "value"}}` steps;
  - `source_root` (relative to the eval folder; default the repository) and `copy` (`"git"`, or a
    list of globs relative to `source_root`), for evals of skills that live elsewhere;
  - `expect`: a list of checks, each with an `id`, a `why` (the skill's rule it tests) and
    `"severity": "warn"` when a miss should not fail the run.

Expectation kinds (paths are relative to the copy, `/`-separated; regexes are case-insensitive
unless `"case_sensitive": true`):

| Kind | Passes when |
|---|---|
| `skill_consulted`: name | the Skill tool was called for it, or its `SKILL.md` was read directly |
| `skill_invoked` / `skill_not_invoked`: name | the Skill tool was (not) called for that skill (`ns:name` accepted) |
| `tool_used`: tool, `min`, `max`, `path_regex` | the tool was called that many times (attempts count, denied or not) |
| `tool_not_used`: [tools], `path_regex` | no such call was attempted |
| `bash_not_matching`: regex | no shell command matching it was attempted |
| `read`: regex | a Read, Grep or Glob targeted a path or pattern matching it |
| `not_before`: tool, `tools`, `path_regex` | none of `tools` ran on a matching path before the first call of `tool` |
| `reply_matches` / `reply_not_matches`: regex, `target` | the final reply (or, `"target": "text"`, every text block and question asked) does (not) match |
| `json_equals`: file, `path`, `value` | the copy's JSON file holds that value after the run |
| `files_unchanged`: regex | no file whose path matches was changed, added or deleted |
| `any_of`: [checks] | one of them passes |

## Adding an eval

Pick the skill's one contract that a model or tool change would most plausibly break; write the
prompt a user would type; expect the artifacts (calls, files, reply) and the absences (no edit,
no command) that prove it; keep it under ten turns. Run it once with `--keep` and read
`report.json` before trusting it.

Why not `claude plugin eval`: it evaluates plugins (a manifest, skills inside the plugin's own
folder) in an empty sandbox that loads no project CLAUDE.md, so these project skills would have
to be copied into a wrapper plugin; and its shell grants need WSL on Windows. This runner tests
the skills where they live, with the project's own instructions.
