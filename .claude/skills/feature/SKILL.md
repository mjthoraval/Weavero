---
name: feature
description: Develop a new Weavero feature end-to-end. Use when the user requests a new feature or capability. Asks structured intake questions, produces a plan for approval, then implements, verifies, and reports autonomously.
---

# Feature development workflow

The user interacts at the intake questions and the plan approval; a
feature of several visible steps adds one look at the first (Step 4).

## Step 1: Intake — ask before reading code

Ask structured questions with AskUserQuestion (1–4 questions, batched). Always
cover whichever of these the request leaves open:

- **Scope** — which surface does this live on (filter pane, reader, tabs, item
  pane, notes)? Main window only or every window?
- **Interaction design** — where does the control sit, what does a click do,
  what does Alt+click do? Offer 2–3 concrete alternatives with previews when
  the answer isn't obvious from the request. An option that says "the way
  Firefox / Zotero does it" is a claim about upstream: grep the mirror for
  that behaviour BEFORE writing the option, and name the file in it. The
  user's pick of a mis-described option approves the description, not the
  real thing.
- **Persistence** — does state survive restart? Synced (Extra field) or local
  (weavero/*.json)? Remember: no plugin-only features — links and data must
  degrade gracefully without Weavero (flag any exception explicitly BEFORE
  implementing).
- **Compatibility** — Zotero 10 and 11 (the minimum is Zotero 10.0.10 since
  1.4.0): does it need a version guard (a Zotero with its own windows,
  zotero#6035; Firefox 153 renames)? Check docs/compatibility.md for the
  current matrix.
- **Done-when** — what observable behaviour defines success, and what would
  make it a failure even if it works? This becomes the verification
  checklist. When the request does not say WHY the feature is wanted, add
  that as one question in the same batch.

Do NOT ask about things the codebase already answers (conventions, file
placement, version numbering) or that have a standing decision in memory.

## Step 2: Ground truth

Before planning: grep the relevant `modules/*.ts` bundle(s), the upstream
mirrors for any native behaviour being mirrored, and the maintainer's
tracking notes (private `work/` registers when present; otherwise open
issues and `docs/`) for prior decisions touching the same surface.
Never assert how Zotero/Firefox behaves from memory — verify in the mirror or
live via `zotero_execute_js`, or label it a guess.

Grep ALL of `src/` for the feature's own name (`_wv<Feature>`, `wv-<feature>`)
before writing a method, not just the bundle it "should" live in: every
module lands on ONE prototype, so a later `defineProperties` silently wins.
The same grep keeps the plan from claiming "nothing exists" for something
Weavero already has.

Then check the capability isn't already done or under way: open upstream
issues and PRs on zotero/zotero and zotero/reader (an open upstream PR for the
same thing changes the plan — the undo work had to account for PR #6021), and
the plugin registry for a plugin that already does it. Say what you found in
the plan, including "nothing".

### Interactions with the existing features

The plugin is large: a new feature lands among features that already use the
same surface, the same data, the same gestures and the same Zotero hooks.
Before planning, map them, so that everything stays consistent and compatible
(a feature planned beside an existing one that already holds the same thing
is the failure this prevents). List, with the file each lives in:

- **Same concept**: an existing feature that already does part of it, under
  another name (bookmarks vs. pins vs. favorites; hiding vs. filtering).
  Extend the existing concept before adding a parallel one: one store per
  concept, one word per concept across the UI. Two places that apply one
  rule call ONE function; a builder shared by two surfaces is tested on
  both (2026-12-12).
- **Same surface**: every Weavero feature on that pane, menu, row or strip
  (Settings' section for it lists them; `window-wiring.ts` lists what is wired
  per window), and what the new one does to each: room, order, look.
- **Same hooks**: every wrap on the Zotero members the feature will touch --
  grep `wvWrap(` and hand-written own-property wraps for the member names
  (`_expandRow`, `toggleOpenState`, `notify`, `renderItem`...). A new layer
  stacks with them or goes inside them; never a second hand-written wrap of
  one member. Note other plugins known to patch the same members (the
  plugin-survey notes, `work/*-coexistence-*`).
- **Same data and state**: the stores in `<data dir>/weavero/`, the session
  record's per-window fields (sessions.ts), the per-window and per-view state,
  prefs; whether the feature must survive a reload, a disable, a restart, a
  session switch, a second window, a library tab (Zotero 11).
- **Same gestures**: clicks, modifiers, drags, keys and right-click entries
  already taken on that surface; the new gesture means the same thing it means
  elsewhere in Weavero and in Zotero.
- **Standing decisions**: the past decisions that touch the feature (the
  maintainer's decisions register when present, the tracking notes, the rules
  files). Each was right for its context: when that context changed and the
  decision now blocks a better option, the plan names it (what, when, why),
  says what changed and proposes revisiting it -- never a silent workaround
  that lets an old decision block a new idea. A new decision the plan takes
  is recorded with its context and a "Revisit when" line.

Put the result in the plan as a table -- existing feature, interaction,
decision (reuse / extend / coexist / conflict to resolve) -- and give every
"coexist" row a spec in the test plan that exercises the two features
together.

**How it fails**, one line in the plan for each thing done without a click (a
write, a match, something hidden or moved): what the user sees, and what it
costs, when it does nothing and when it does the wrong thing. The default is
the cheaper mistake; at like cost, the one that shows. A wrong action nobody
sees that can change or lose the user's data: the maintainer decides.

## Step 3: Plan checkpoint

Present a short plan: files touched, approach, the interactions table and how
it fails (Step 2), invariants at risk (check the "Hard invariants" list in the
root AGENTS.md), test plan, and anything that deviates from a standing
convention. Wait for approval. After it, only Step 4's look at a first visible
step.

- [ ] Atlas grade: name each new network address, setting write, install,
  eval or native call the feature brings; one that `npm run check:atlas`
  would rate above low goes in the plan as a decision for the maintainer
  (AGENTS.md, Hard invariants), before any code.

A UI change (anything a user sees): INVOKE the `design` skill before writing
the plan, and put its precedents and departures in it; its checklist goes,
ticked, into Step 7's report.

**Critic pass** (plans with several work packages only; it costs a subagent):
before presenting the plan, a fresh subagent reads it cold, as a builder who
cannot ask the maintainer. It lists, ranked, only the questions where a wrong
guess changes the build, and checks that every point of the request and
every "coexist" row maps to a package and a test. Sort its output: already
answered (write the answer into the plan); minor ("my call: <reason>"); the
maintainer's (asked at this checkpoint, in the same interaction). The plan
keeps a "Critic pass" section with the points accepted and rejected.

### The plan file

Once approved, write the plan to a file in the maintainer's private
layer when present (`work/<feature>-plan-<YYYY-MM-DD>.md`, beside the
earlier plans); otherwise put it in the reply, then in the PR description
once the PR is opened. It ends with a **Done when**
section: each done-when item with the check that proves it, by tier --
typecheck, unit test, spec (name it), live check, the user's hands. When the
work departs from the plan (another approach, an item dropped or added),
update the file when the change is committed, with the reason (the plan
may live in another repository than the code). Step 7's
report goes through "Done when" item by item: proved (evidence), left to the
user's hands, or not done (why). A feature put aside: one WIP commit and a
"Restart" section in the plan (branch, last green tip, steps, decisions).

## Step 4: Implement

- **Write the check before the code.** For each done-when item a spec
  (`test/*.spec.js`) or a live-suite check can express, write that check
  first and run it once, targeted, to watch it fail: the failing run is the
  proof the check can see the feature at all, and it becomes Step 6's guard
  for free. Items only a human can verify stay on Step 5's hands-on list.
- Several visible steps: show the maintainer the first one working before
  building the next; review polish waits until they keep the feature (six
  steps built in a night were put aside as too complicated, 2026-12-12).
- New methods go in the right `modules/*.ts` bundle as
  `function(this: WeaveroPlugin, …)`; wire via `Object.assign` in index.ts.
- Follow the path rules (auto-loaded from `.claude/rules/` when editing).
- Comments state constraints and hard-won invariants, not narration.
- An agent that thinks a test is wrong stops and reports it; it never
  weakens or deletes a test to get green.
- A decision that departs from the approved plan is written into the plan
  file as "Ruling: <what> -- <why> -- <cost if wrong>".

## Step 5: Verify — INVOKE the /verify skill

Load /verify with the Skill tool; never reproduce its steps from memory — it
owns the version rules (incl. branch suffixes), the install cycle, and the
live-check discipline. Its cycle: bump the version per its §1, build, install
into the RUNNING Zotero (check which profile is
live first: `PathUtils.profileDir`), force-reload, then verify each "done-when"
item live via the bridge — DOM checks, row counts, screenshots as evidence.
Simulate manual gestures where the feature involves them; note that scripted
events are `isTrusted: false` and XUL handlers may ignore them — if a check
can only be done by hand, SAY so in the report rather than faking it.

## Step 6: Lock in what the work taught

If the work surprised you (an API, a missing convention, a check invented
on the spot), route the lesson to its one home (/bugfix Step 6.2) before
reporting. New
behaviour with a contract worth keeping gets a guard: a spec, a live-suite
check, or a manual-protocol entry (same rules as /bugfix Step 6) — usually
the check already written in Step 4.

## Step 7: Report

Lead with what shipped and the verified evidence. Include:
- the rebuilt-XPI link with version in the text,
- `npm run check:atlas` on that build: its grade line (A, no finding above low),
- any checks that need the user's hands (list them explicitly at the end),
- commits made (logical units, conventional prefixes, bump separate),
- guards added and lessons routed (or "none needed"),
- every Ruling (Step 4) with its cost if wrong,
- what you left: every warning, failing or skipped check, and shortcut you
  decided to accept, and why — never silently.

Do not push, release, or comment on public issues — those wait for the user.

## Revisit when

- An index of the features exists in the repo (each feature's surfaces, hooks,
  stores, specs): Step 2's interactions come from it instead of grepping
  `src/` and the notes.
- Zotero adopts sandboxed plugins (zotero/zotero#6080): "Same hooks" becomes
  "same plugin-API surfaces", and new features start from the API, not a wrap.
- docs/compatibility.md adds or drops a Zotero version: Step 1's
  compatibility question and Step 5's versions follow the matrix.
- The agent can make trusted gestures itself (real clicks, drags, keys): the
  hands-on list of Steps 4, 5 and 7 shrinks to what needs a human's judgment.
- The structured-question tool changes or goes away: the interaction points
  (intake, plan, first visible step) are kept by whatever replaces it.

Eval: [../../skill-evals/feature/](../../skill-evals/feature/) -- run it after editing this file.
