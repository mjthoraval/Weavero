---
layout: default
title: "How to report a problem"
description: "What makes a Weavero report easy to act on: a short path without AI, a prompt for AI chats, and a path for Claude Code and Codex users."
---

# How to report a problem

[Open an issue](https://github.com/mjthoraval/Weavero/issues/new/choose) and pick the form that fits. You need a GitHub account. Pick the path below that suits you: a good report needs no AI and no technical knowledge.

An idea or a wish goes to [Ideas](https://github.com/mjthoraval/Weavero/discussions/categories/ideas). Look there first: if somebody already had yours, vote for it with its up arrow. If not, [post it](https://github.com/mjthoraval/Weavero/discussions/new?category=ideas), one idea per discussion.

**A short report is welcome.** The form needs only four things: what went wrong, your Weavero version, your Zotero version and your system. If something is missing, we ask.

If you have more time, these make the difference:

- **Steps** that someone else can follow on another computer.
- **What you saw, and what you expected**, with a screenshot or a short video.
- **One problem per issue.**

Issues are public. Leave out or hide private titles, notes, file paths, email addresses and keys, in screenshots too.

## Without AI

1. **Make it happen again**, and write down each click. "Click the funnel in the PDF's toolbar" is better than "use the filter".
2. **Take a screenshot or a short video** if you can see the problem, and drag it into the form.
3. **Copy your versions in one go**: in Zotero, choose *Help → Report Errors…* and copy the last paragraph, the one that starts with `appName`. It lists your Zotero version, your system and all your plugins with their versions. Then press *Cancel*: nothing is sent.
4. **If you have two more minutes, try it without any plugin**: choose *Help → Restart in Troubleshooting Mode…* and do the same steps. To leave this mode, quit Zotero and start it again. If the problem is also there, it comes from Zotero itself: ask in the [Zotero forums](https://forums.zotero.org).

Not sure it is a bug? Ask in [Q&A](https://github.com/mjthoraval/Weavero/discussions/categories/q-a).

**A Report ID or Debug ID from Zotero does not help here**: those reports go to the Zotero developers. If you are asked for a log, choose *Help → Debug Output Logging → Enable*, repeat the steps, choose *View Output* in the same menu, and paste only the lines around the problem.

## With ChatGPT, Claude, Gemini or another AI chat

An AI chat is good at putting your notes in order. It has not seen your Zotero, so it must not fill the gaps. Copy this prompt, then add your notes in any language:

```text
Help me report a problem with Weavero, a plugin for Zotero, on GitHub.
My notes are at the end.

Rules:
- Use only what I tell you or what my screenshots show. Never invent a step,
  a version or an error message.
- If something is missing, ask me first, at most three short questions.
  If I do not know, write "not known".
- Keep my own words for what I saw. Do not guess the cause and do not
  propose a fix.
- If my notes hold two problems, tell me, and write two reports.
- Point out anything private I should remove (titles, names, file paths,
  email addresses, keys).
- Keep it short, with no introduction and no summary.

Write it in English, under exactly these headings, so that I can paste each
part into the form:
Title (what goes wrong, and where)
What went wrong? (what I did, what happened, what I expected)
Weavero version
Zotero version
Operating system
Other plugins installed
Anything else (the steps, numbered, one action per line)

My notes:
```

Before you submit, **follow the steps yourself once, as written**, and correct what does not match. Add the screenshots to the form: the AI's description does not replace them. If the AI suggested a cause anyway, put it under *Anything else*, with the name of the AI.

## With Claude Code, Codex or another coding agent

An agent that can read the code can find the cause, and several reports made this way led straight to the fix. The most useful thing it can give is **proof**: steps that show the problem every time, or a test that fails. Go as far down this list as you like; each step is useful by itself.

### 1. Give it the code of the version you run

```bash
git clone https://github.com/mjthoraval/Weavero.git
cd Weavero
git checkout v1.3.12     # the version you have
npm ci
```

Start the agent in that folder. It finds its instructions there:

| File | What it is for |
|---|---|
| [AGENTS.md](https://github.com/mjthoraval/Weavero/blob/main/AGENTS.md) | Commands, layout, and rules the code must keep. Claude Code loads it through `CLAUDE.md`; for another agent, check that it has read it. |
| [bugfix skill](https://github.com/mjthoraval/Weavero/blob/main/.claude/skills/bugfix/SKILL.md) | How to reproduce and find the cause: `/bugfix` in Claude Code; ask any other agent to read the file. For a report, stop at the diagnosis. |
| [verify skill](https://github.com/mjthoraval/Weavero/blob/main/.claude/skills/verify/SKILL.md) | How to build, install and check. Only needed if you try a change. |
| [TESTING.md](https://github.com/mjthoraval/Weavero/blob/main/TESTING.md) | Which test covers what. |

The other skills are for building features and making releases. Where these files mention private notes or the maintainer's computers, skip that part.

A first message that works:

```text
I see this problem in Weavero <version> on Zotero <version>, <system>:
<what you saw, what you expected, the steps>.
Read AGENTS.md and .claude/skills/bugfix/SKILL.md. Find the cause, but do not
fix anything and do not post anything. Check the open and closed issues for the
same problem first. Tell me separately what you observed, what you read in the
code, and what you only suppose.
```

### 2. Reproduce it in a test Zotero, never in your library

Create a [separate Zotero profile](https://www.zotero.org/support/kb/multiple_profiles) with its own data directory, with Weavero as the only plugin, and follow your steps there by hand. If they work, your report is already a good one.

To let the agent look inside Zotero, add the [MCP bridge](developing-with-ai#the-bridge-let-the-agent-drive-a-live-zotero) **to that profile only**: through the bridge, an agent can run any code in Zotero. Simulated clicks do not behave like real ones everywhere, so check the result with your own mouse.

### 3. Narrow it down

In order of value:

1. the shortest steps, on an empty library or with one made-up item;
2. the line you suspect, as a link to your version (`.../blob/v1.3.12/src/...#L120`), and why;
3. a test that fails because of the bug:
   - logic that needs no Zotero: a case in `test/unit/`, run with `npm run test:unit`, in about a minute;
   - anything else: a spec in `test/`. `npm test` starts a Zotero of its own with a temporary profile, so your library is not touched; tell it [which Zotero to start](developing-with-ai#two-zotero-versions-side-by-side) with `ZOTERO_PLUGIN_ZOTERO_BIN_PATH`. To run one file, set `WV_TEST_ENTRIES` first, for example `WV_TEST_ENTRIES=test/popups.spec.js npm test` (PowerShell: `$env:WV_TEST_ENTRIES="test/popups.spec.js"; npm test`).

### 4. Write the report: facts first, AI text last

Use the same form as everyone. A long analysis easily hides the one fact that is missing, so:

- **The boxes at the top are yours**: what went wrong, the versions. Check that the Zotero version is there.
- **Everything from the agent goes under *Anything else***, after the steps you followed by hand, with the agent's name, in about 15 lines: the suspected line, the evidence, and what was not tested. Fold longer details:

```markdown
**Claude Code, not tried in a running Zotero.**
Suspected cause: <one sentence>, <link to the line>
Evidence: <what was run, and its result>
Not tested: <...>

<details><summary>Details</summary>

...

</details>
```

- **Attach or paste what you refer to.** A file on your computer cannot be opened by anyone else. GitHub accepts `.txt`, `.log`, `.json` and `.zip` files; of a long log, keep the part around the problem.

[Issue #81](https://github.com/mjthoraval/Weavero/issues/81) is a good example: a short description, a video, two steps, the versions, and the AI's part folded and named.

If your agent files the issue with the GitHub command line, let it write the text to a file under the form's headings, **read it yourself**, then:

```bash
gh issue create -R mjthoraval/Weavero --title "<what goes wrong, and where>" --body-file report.md
```

### 5. If you have a fix

Say so in the issue and link your branch. Please open a pull request only once we have agreed on it there: `main` holds releases only, and the problem may already be solved in the next version. A fix that can be used:

- changes one thing, with no reformatting around it, and leaves the version numbers alone;
- comes with a test that fails without it and passes with it;
- passes `npm run test:unit` and `npm run build`, which also checks the types;
- was tried by you, in a running Zotero.

### Please avoid

- issues found by an AI reading the code, for problems nobody has seen in use;
- several issues at once from one AI session: start with the one that bothers you most;
- fixes nobody has tried, presented as working;
- whole logs or whole conversations with an AI.

## What happens next

You may get a question or two, or a test version to try. When the fix is released, the issue is closed with the version that has it. If you still see the problem, comment there: GitHub does not let you reopen an issue that someone else closed, but a comment is enough.

Using a beta? *Settings → Weavero → Updates → Report a Beta Problem on GitHub* opens the beta form with your versions.
