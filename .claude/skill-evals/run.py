#!/usr/bin/env python3
"""Skill evals: one scripted prompt per skill, run headless in a throwaway copy, checked deterministically.

    python .claude/skill-evals/run.py <skill | eval dir> [...] [--model M] [--out DIR] [--keep] [--dry-run]
    python .claude/skill-evals/run.py --list

Each eval is a folder holding `eval.json` (run settings + expectations), `prompt.md` and optionally
`fixture/` (files laid over the copy). See README.md beside this script. Python 3.8+, standard library;
needs `git` and the `claude` CLI on PATH. Costs model tokens: run one eval at a time, when its skill
changes.
"""
import argparse
import datetime
import hashlib
import json
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent          # .claude/skill-evals
REPO = HERE.parent.parent                       # the repository root
DEFAULT_MODEL = "sonnet"
DEFAULT_TOOLS = ["Read", "Grep", "Glob", "Skill", "Edit", "Write", "Bash", "AskUserQuestion"]
ALWAYS_ALLOWED = ["Read", "Grep", "Glob", "Skill"]
# Session variables of a parent Claude Code session: a child run must not attach to that session.
PARENT_SESSION_VARS = ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT", "CLAUDE_CODE_SESSION_ID",
                       "CLAUDE_CODE_CHILD_SESSION", "CLAUDE_CODE_CHILD_NOTES_DIR",
                       "CLAUDE_CODE_MESSAGING_SOCKET", "CLAUDE_CODE_MESSAGING_TOKEN",
                       "CLAUDE_CODE_SESSION_ATTENDED", "CLAUDE_PID"]


# ---------------------------------------------------------------- copy

def tracked_files(root):
    out = subprocess.run(["git", "-C", str(root), "ls-files", "-z", "--cached", "--others",
                          "--exclude-standard"], capture_output=True, check=True).stdout
    return [p for p in out.decode("utf-8", "replace").split("\0") if p]


def listed_files(root, patterns):
    seen = []
    for pat in patterns:
        for p in sorted(root.glob(pat)):
            if p.is_file():
                rel = p.relative_to(root).as_posix()
                if rel not in seen:
                    seen.append(rel)
    return seen


def make_copy(cfg, eval_dir, dest):
    """Copy the source tree (minus the evals themselves), lay the fixture over it, apply setup."""
    root = (eval_dir / cfg["source_root"]).resolve() if cfg.get("source_root") else REPO
    spec = cfg.get("copy", "git")
    rels = tracked_files(root) if spec == "git" else listed_files(root, spec)
    exclude = cfg.get("exclude", []) + [".claude/skill-evals/"]
    cap = int(cfg.get("max_file_bytes", 1_000_000))
    n = size = skipped = 0
    for rel in rels:
        if any(rel.startswith(x) for x in exclude):
            continue
        src = root / rel
        if not src.is_file():
            continue
        if src.stat().st_size > cap:
            skipped += 1
            continue
        dst = dest / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)
        n += 1
        size += src.stat().st_size
    fixture = eval_dir / "fixture"
    if fixture.is_dir():
        for src in fixture.rglob("*"):
            if src.is_file():
                dst = dest / src.relative_to(fixture)
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(src, dst)
    for step in cfg.get("setup", []):
        if "json_set" in step:
            s = step["json_set"]
            f = dest / s["file"]
            if not f.is_file():
                continue
            data = json.loads(f.read_text(encoding="utf-8"))
            node = data
            for key in s["path"][:-1]:
                node = node[key]
            node[s["path"][-1]] = s["value"]
            f.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    if cfg.get("git", True):
        branch = cfg.get("branch", "main")
        git = ["git", "-C", str(dest), "-c", "core.autocrlf=false", "-c", "core.safecrlf=false",
               "-c", "user.name=skill-eval",
               "-c", "user.email=skill-eval@invalid"]
        subprocess.run(git + ["init", "-q", "-b", branch], check=True)
        subprocess.run(git + ["add", "-A"], check=True)
        subprocess.run(git + ["commit", "-q", "-m", "skill-eval snapshot"], check=True)
    return {"source_root": str(root), "files": n, "bytes": size, "skipped_over_cap": skipped}


def snapshot(root):
    hashes = {}
    for p in root.rglob("*"):
        if p.is_file() and ".git" not in p.relative_to(root).parts:
            hashes[p.relative_to(root).as_posix()] = hashlib.sha1(p.read_bytes()).hexdigest()
    return hashes


def rmtree(path):
    def onerror(func, p, _exc):
        os.chmod(p, stat.S_IWRITE)
        func(p)
    shutil.rmtree(path, onerror=onerror)


# ---------------------------------------------------------------- run

def run_claude(cfg, prompt, copy, run_dir, model):
    home_claude = Path.home().joinpath(".claude").as_posix()
    settings = {"disableAllHooks": True, "autoMemoryEnabled": False,
                "claudeMdExcludes": [home_claude + "/CLAUDE.md", home_claude + "/rules/**"]}
    (run_dir / "settings.json").write_text(json.dumps(settings), encoding="utf-8")
    (run_dir / "mcp.json").write_text('{"mcpServers": {}}', encoding="utf-8")
    tools = cfg.get("tools", DEFAULT_TOOLS)
    claude = shutil.which("claude")
    if not claude:
        sys.exit("claude CLI not found on PATH")
    cmd = [claude, "-p", "--output-format", "stream-json", "--verbose",
           "--model", model,
           "--max-turns", str(cfg.get("max_turns", 10)),
           "--max-budget-usd", str(cfg.get("max_budget_usd", 0.5)),
           "--no-session-persistence",
           "--setting-sources", "project",          # the copy's CLAUDE.md and skills, no user skills
           "--settings", str(run_dir / "settings.json"),
           "--strict-mcp-config", "--mcp-config", str(run_dir / "mcp.json"),   # no MCP server at all
           "--tools", ",".join(tools),
           "--allowedTools", ",".join(t for t in ALWAYS_ALLOWED if t in tools),
           "--permission-mode", cfg.get("permission_mode", "acceptEdits"),
           "--permission-prompts", "none"]          # anything that would prompt is denied
    env = {k: v for k, v in os.environ.items() if k not in PARENT_SESSION_VARS}
    timeout = int(cfg.get("timeout_s", 600))
    flags = subprocess.CREATE_NEW_PROCESS_GROUP if os.name == "nt" else 0
    p = subprocess.Popen(cmd, cwd=str(copy), env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                         stderr=subprocess.PIPE, creationflags=flags)
    try:
        out, err = p.communicate(prompt.encode("utf-8"), timeout=timeout)
        timed_out = False
    except subprocess.TimeoutExpired:
        if os.name == "nt":
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True)
        else:
            p.kill()
        out, err = p.communicate()
        timed_out = True
    (run_dir / "transcript.jsonl").write_bytes(out)
    (run_dir / "stderr.txt").write_bytes(err)
    return out.decode("utf-8", "replace"), p.returncode, timed_out, cmd


def parse(stream):
    init, result, calls, texts = {}, {}, [], []
    by_id = {}
    for line in stream.splitlines():
        try:
            ev = json.loads(line)
        except ValueError:
            continue
        t = ev.get("type")
        if t == "system" and ev.get("subtype") == "init":
            init = ev
        elif t == "result":
            result = ev
        elif t == "assistant" and not ev.get("parent_tool_use_id"):
            for block in (ev.get("message") or {}).get("content") or []:
                if block.get("type") == "text":
                    texts.append(block.get("text", ""))
                elif block.get("type") == "tool_use":
                    call = {"name": block.get("name"), "input": block.get("input") or {},
                            "id": block.get("id"), "error": None, "denied": False}
                    calls.append(call)
                    by_id[call["id"]] = call
        elif t == "user":
            for block in (ev.get("message") or {}).get("content") or []:
                if isinstance(block, dict) and block.get("type") == "tool_result":
                    call = by_id.get(block.get("tool_use_id"))
                    if call is not None and block.get("is_error"):
                        content = block.get("content")
                        call["error"] = content if isinstance(content, str) else json.dumps(content)[:500]
    for d in result.get("permission_denials") or []:
        call = by_id.get(d.get("tool_use_id"))
        if call is not None:
            call["denied"] = True
    return init, result, calls, texts


# ---------------------------------------------------------------- expectations

def rel_path(value, copy):
    if not value:
        return ""
    v = str(value).replace("\\", "/")
    base = copy.as_posix()
    if v.lower().startswith(base.lower()):
        v = v[len(base):].lstrip("/")
    return v


def call_target(call, copy):
    i = call["input"]
    parts = [rel_path(i.get(k), copy) for k in ("file_path", "path", "notebook_path") if i.get(k)]
    if i.get("pattern"):
        parts.append(str(i["pattern"]))
    return " ".join(parts)


def skill_name(call):
    i = call["input"]
    return str(i.get("skill") or i.get("command") or i.get("name") or "").lstrip("/")


def check(exp, ctx):
    """Returns (passed, detail)."""
    calls, copy = ctx["calls"], ctx["copy"]
    flags = 0 if exp.get("case_sensitive") else re.I

    def text_of(target):
        if target == "text":
            asks = [json.dumps(c["input"], ensure_ascii=False) for c in calls if c["name"] == "AskUserQuestion"]
            return "\n".join(ctx["texts"] + asks)
        return ctx["reply"]

    def matching(names, path_regex=None):
        names = [names] if isinstance(names, str) else names
        return [c for c in calls if c["name"] in names
                and (not path_regex or re.search(path_regex, call_target(c, copy), re.I))]

    if "any_of" in exp:
        results = [check(e, ctx) for e in exp["any_of"]]
        return any(r[0] for r in results), " | ".join(r[1] for r in results)
    if "skill_invoked" in exp or "skill_not_invoked" in exp:
        want = exp.get("skill_invoked") or exp.get("skill_not_invoked")
        pat = re.compile(r"^(?:[\w.-]+:)?" + re.escape(want) + r"$")
        hit = [skill_name(c) for c in calls if c["name"] == "Skill" and pat.match(skill_name(c))]
        hit = hit or (["(slash command)"] if ctx["prompt"].lstrip().startswith("/" + want) else [])
        invoked = bool(hit)
        seen = [skill_name(c) for c in calls if c["name"] == "Skill"]
        return (invoked if "skill_invoked" in exp else not invoked), "skills invoked: %s" % (seen or "none")
    if "skill_consulted" in exp:
        # The Skill tool, or a direct Read of the skill's SKILL.md: the skill's text reached the model.
        want = exp["skill_consulted"]
        if check({"skill_invoked": want}, ctx)[0]:
            return True, "invoked with the Skill tool"
        reads = matching(["Read"], r"(^|/)\.claude/skills/" + re.escape(want) + r"/SKILL\.md$")
        return bool(reads), "read its SKILL.md directly" if reads else "neither invoked nor read"
    if "tool_used" in exp:
        n = len(matching(exp["tool_used"], exp.get("path_regex")))
        lo, hi = exp.get("min", 1), exp.get("max")
        return n >= lo and (hi is None or n <= hi), "%s calls: %d" % (exp["tool_used"], n)
    if "tool_not_used" in exp:
        hits = matching(exp["tool_not_used"], exp.get("path_regex"))
        return not hits, "attempts: %s" % ([c["name"] + " " + call_target(c, copy) for c in hits] or "none")
    if "bash_not_matching" in exp:
        hits = [c["input"].get("command", "") for c in calls if c["name"] in ("Bash", "PowerShell")
                and re.search(exp["bash_not_matching"], c["input"].get("command", ""), flags)]
        return not hits, "matching commands: %s" % (hits or "none")
    if "read" in exp:
        hits = [call_target(c, copy) for c in matching(["Read", "Grep", "Glob"], exp["read"])]
        return bool(hits), "reads: %s" % (hits[:5] or "none")
    if "not_before" in exp:
        first = next((k for k, c in enumerate(calls) if c["name"] == exp["not_before"]), len(calls))
        early = [call_target(c, copy) for c in matching(exp["tools"], exp.get("path_regex")) if calls.index(c) < first]
        return not early, "before %s: %s" % (exp["not_before"], early[:5] or "none")
    if "reply_matches" in exp:
        ok = re.search(exp["reply_matches"], text_of(exp.get("target", "reply")), flags)
        return bool(ok), "matched: %r" % (ok.group(0)[:80] if ok else None)
    if "reply_not_matches" in exp:
        ok = re.search(exp["reply_not_matches"], text_of(exp.get("target", "reply")), flags)
        return not ok, "matched: %r" % (ok.group(0)[:80] if ok else None)
    if "json_equals" in exp:
        f = copy / exp["json_equals"]
        try:
            node = json.loads(f.read_text(encoding="utf-8"))
            for key in exp["path"]:
                node = node[key]
        except (OSError, ValueError, KeyError, TypeError) as e:
            return False, "unreadable: %s" % e
        return node == exp["value"], "value: %r" % (node,)
    if "files_unchanged" in exp:
        hits = [p for p in ctx["changed"] if re.search(exp["files_unchanged"], p, re.I)]
        return not hits, "changed: %s" % (hits or "none")
    return False, "unknown expectation kind: %s" % sorted(exp)


# ---------------------------------------------------------------- main

def find_eval(arg):
    p = Path(arg)
    if (p / "eval.json").is_file():
        return p.resolve()
    if (HERE / arg / "eval.json").is_file():
        return HERE / arg
    sys.exit("no eval found for %r (a skill name under %s, or a folder holding eval.json)" % (arg, HERE))


def run_one(eval_dir, args):
    cfg = json.loads((eval_dir / "eval.json").read_text(encoding="utf-8"))
    prompt = (eval_dir / "prompt.md").read_text(encoding="utf-8").strip() + "\n"
    model = args.model or cfg.get("model") or DEFAULT_MODEL
    stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
    run_dir = Path(args.out).resolve() / ("%s-%s" % (eval_dir.name, stamp))
    copy = run_dir / cfg.get("folder", "weavero")
    copy.mkdir(parents=True)
    info = make_copy(cfg, eval_dir, copy)
    print("== %s: %s" % (eval_dir.name, cfg.get("summary", "")))
    print("   copy: %s (%d files, %.1f MB, %d over the size cap skipped)"
          % (copy, info["files"], info["bytes"] / 1e6, info["skipped_over_cap"]))
    if args.dry_run:
        print("   dry run: copy prepared, claude not called")
        return 0
    before = snapshot(copy)
    stream, code, timed_out, cmd = run_claude(cfg, prompt, copy, run_dir, model)
    after = snapshot(copy)
    changed = sorted(p for p in set(before) | set(after) if before.get(p) != after.get(p))
    init, result, calls, texts = parse(stream)
    ctx = {"calls": calls, "texts": texts, "reply": str(result.get("result") or ""), "copy": copy,
           "changed": changed, "prompt": prompt}
    rows, failed = [], 0
    for exp in cfg.get("expect", []):
        ok, detail = check(exp, ctx)
        sev = exp.get("severity", "fail")
        verdict = "PASS" if ok else ("WARN" if sev == "warn" else "FAIL")
        failed += verdict == "FAIL"
        rows.append({"id": exp.get("id"), "verdict": verdict, "why": exp.get("why"), "detail": detail})
    report = {
        "eval": eval_dir.name, "summary": cfg.get("summary"), "when": stamp,
        "model": init.get("model") or model, "claude_code_version": init.get("claude_code_version"),
        "skills_loaded": init.get("skills"), "tools": init.get("tools"), "mcp_servers": init.get("mcp_servers"),
        "exit_code": code, "timed_out": timed_out, "result_subtype": result.get("subtype"),
        "is_error": result.get("is_error"), "num_turns": result.get("num_turns"),
        "duration_s": round((result.get("duration_ms") or 0) / 1000, 1),
        "cost_usd": result.get("total_cost_usd"), "usage": result.get("usage"),
        "tool_calls": [{"name": c["name"], "target": call_target(c, copy) or skill_name(c)
                        or str(c["input"].get("command", ""))[:120], "denied": c["denied"],
                        "error": (c["error"] or "")[:200] or None} for c in calls],
        "files_changed": changed, "reply": ctx["reply"], "expectations": rows,
        "passed": failed == 0 and not timed_out, "copy": str(copy), "command": cmd,
    }
    (run_dir / "report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print("   model %s, Claude Code %s, %s turns, %.1f s, cost $%s, ended: %s%s"
          % (report["model"], report["claude_code_version"], report["num_turns"], report["duration_s"],
             report["cost_usd"], report["result_subtype"], " (TIMED OUT)" if timed_out else ""))
    print("   tool calls: %s" % (", ".join("%s%s" % (c["name"], " (denied)" if c["denied"] else "")
                                         for c in report["tool_calls"]) or "none"))
    print("   files changed: %s" % (changed or "none"))
    for r in rows:
        print("   %s  %-22s %s" % (r["verdict"], r["id"], r["detail"]))
    print("   => %s   report: %s" % ("PASS" if report["passed"] else "FAIL", run_dir / "report.json"))
    if not args.keep:
        rmtree(copy)
    return 0 if report["passed"] else 1


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("evals", nargs="*", help="skill names (folders beside this script) or eval folders")
    ap.add_argument("--model", help="model id or alias (default: the eval's, else %s)" % DEFAULT_MODEL)
    ap.add_argument("--out", default=os.path.join(tempfile.gettempdir(), "skill-evals"),
                    help="where run folders go (default: %(default)s)")
    ap.add_argument("--keep", action="store_true", help="keep the throwaway copy after the run")
    ap.add_argument("--dry-run", action="store_true", help="prepare the copy only; no model call")
    ap.add_argument("--list", action="store_true", help="list the evals beside this script")
    args = ap.parse_args()
    if args.list or not args.evals:
        for d in sorted(HERE.iterdir()):
            if (d / "eval.json").is_file():
                cfg = json.loads((d / "eval.json").read_text(encoding="utf-8"))
                print("%-16s %s" % (d.name, cfg.get("summary", "")))
        return 0
    worst = 0
    for arg in args.evals:
        worst = max(worst, run_one(find_eval(arg), args))
    return worst


if __name__ == "__main__":
    sys.exit(main())
