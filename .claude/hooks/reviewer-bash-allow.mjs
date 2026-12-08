// PreToolUse (Bash) hook of the reviewer agent (.claude/agents/reviewer.md):
// an allow-list, so the reviewer stays read-only whatever the main
// session's permission mode. Allowed, as one plain command:
//   git [-C <dir>] diff|log|show|status|merge-base|grep|rev-parse ...
//   npm run typecheck | npm run test:unit
// Everything else is refused (exit 2, the reason on stderr), and so is any
// error here: the agent's frontmatter adds `|| exit 2`, so a missing or
// crashing script refuses too (fails closed).
let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
	let why;
	try {
		why = check(JSON.parse(raw)?.tool_input?.command);
	} catch (e) {
		why = `could not read the hook input (${e && e.message})`;
	}
	if (why) {
		process.stderr.write(`reviewer is read-only: ${why}. Allowed: git diff|log|show|status|merge-base|grep|rev-parse, npm run typecheck, npm run test:unit -- one plain command, no pipes or redirects; use Read/Grep/Glob for the rest.\n`);
		process.exit(2);
	}
	process.exit(0);
});

function check(cmd) {
	if (typeof cmd !== "string" || !cmd.trim()) return "no command";
	let c = cmd.trim();
	// No chaining, pipes, redirects, substitutions, variables or newlines.
	if (/[;&|<>`$\n\r]/.test(c)) return "shell operators are not allowed";
	if (/^npm run (typecheck|test:unit)$/.test(c)) return null;
	let m = /^git(?:\s+-C\s+(?:"[^"]*"|'[^']*'|\S+))?\s+(\S+)(?:\s|$)/.exec(c);
	if (!m) return "not an allowed command";
	if (!["diff", "log", "show", "status", "merge-base", "grep", "rev-parse"].includes(m[1])) {
		return `git ${m[1]} is not allowed`;
	}
	// Options that write files or run programs.
	if (/(^|\s)(--output(=|\s|$)|-O|--open-files-in-pager|--ext-diff)/.test(c)) {
		return "that option writes a file or runs a program";
	}
	return null;
}
