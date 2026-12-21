---
titulo: 'harness-claude: recurring mistakes become machine-enforced guards'
resumo: 'An open, MIT-licensed agent harness template for Claude Code: hooks that block what is forbidden, skills, subagents and evidence gates.'
capitulo: harness
ficha:
  - rotulo: Role
    valor: Author
  - rotulo: Published
    valor: 2026, MIT license
  - rotulo: Stack
    valor: Plain Node, no dependencies
  - rotulo: Code
    valor: diegofemello/harness-claude
    href: https://github.com/diegofemello/harness-claude
---

harness-claude is a set of rules, hooks, skills and subagents that lets a coding agent work on a large project without repeating the same mistakes. It is the generic version of the workflow I use to maintain [Bit](/en/bit), published as an open template under the MIT license. Nothing in it depends on Bit's domain: copy the `.claude/` folder and the `AGENTS.md` into another project and adjust the rules.

The template itself is written in Portuguese: rules, hook patterns and messages.

Bit started out written by hand. The agents came later, when the project already had four services and a single developer, and it had to keep evolving without losing quality.

## The problem

A coding agent fails in predictable ways. It commits what it should not, runs the whole test suite and calls that a gate, claims the tests passed without having run anything, forgets the rule it was given yesterday. Writing the rule into the prompt helps until the context grows large. What holds is machine enforcement.

## Six principles

1. **A recurring mistake becomes a machine-enforced guard**: a hook, a ratchet check or a lint rule. A note in memory is not enough.
2. **Every prohibition names the guard that enforces it**, in the same item of the guide: `trava: hook bloqueios.mjs`. If there is no way to enforce it, the guide says `trava: não dá` (it can't be enforced) and why. A ratchet check fails the guide that leaves it out.
3. **"Done" only with literal evidence**: the command output, pasted. An answer that claims green without having run anything is sent back by the hook.
4. **A spec counts when it goes red before and green after.** Green alone proves the test runs, not that it tests the change.
5. **Delegate when it pays off.** A subagent rereads the context and returns a report the session has to read. Small work is done directly; what goes to a subagent is large work that splits, reading that would fill the context, and long implementation on a cheaper model. A dispatch has five parts, because the subagent does not inherit the conversation.
6. **Limits in code, lean process.** Every rule weighs on every session and is a bet on what the model cannot do alone. A one-off slip does not become a rule, and the harness is reviewed with every new model.

## The pieces

- **`bloqueios.mjs`**, before every command: blocks a forbidden command before it runs. The rules live in a separate configuration file.
- **`exige-evidencia.mjs`**, at the end of every answer: sends back an answer that claims green ("verde", "passou") when no command ran in the conversation.
- **`correcao-vira-trava.mjs`**, on every message from the owner: when it sounds like a correction ("errou de novo", "já falei": "wrong again", "I already told you"), it reminds the agent to fix it first and, if the mistake repeats, to propose a guard. A one-off slip does not become a rule.
- **`pos-edicao.mjs`**, after every file write: flags the file's defect in the same turn, such as CRLF line endings.
- **`check-travas.mjs`**, the ratchet check: fails a prohibition with no guard, or with a guard that does not exist.
- **Three subagents**: the explorer locates things, read-only and at low effort; the executor builds; the reviewer tries to refute the executor's work and any risky change, in a single round, and marks each finding as confirmed or plausible.
- **Two skills**: `spec-vermelho-antes` and `orquestrar-subagentes`.

## Decisions and why

**Read what the command executes, not its text.** A text-based block quickly turns into a nuisance: it blocks a search for "git add", a commit message that mentions the command, a comment. So the hook splits the line on Bash and PowerShell separators, follows `cd`, `git -C`, `bash -c` and `powershell -Command`, and treats quoted text, here-strings and heredocs as arguments. `rg "git add"` passes; `git add .` does not. Every new rule comes with the case that only mentions the command, and that case is what keeps the hook from becoming noise.

**Plain Node, no dependencies.** With no package to install, copying the folder is enough, in any project with Node 22 or newer. The harness ships with its own tests, which run with `node --test`.

**The harness goes through red too.** A new rule starts as a case in the hook's test suite and runs red. Then the rule goes into the configuration and the case turns green. Finally the prohibition goes into `AGENTS.md` with its guard next to it, and the ratchet check confirms it.

**The dispatch carries the context.** A subagent does not inherit the conversation, the memory or the session's skills. Every build dispatch has five parts: a goal with a measurable acceptance criterion, the territory, what not to touch, named skills (automatic triggering is not a guarantee) and the context only the main session has.

**Small dispatches, one review round.** A dispatch covers up to about five files, because cost grows with messages times context. Parallel work only in disjoint folders: two subagents on the same file is a race. A style finding goes into the report, not into another round.

## As the model grows, the harness shrinks

In December 2026 a claim went around that human-written harnesses had started to hold the newest models back. I went to the sources before changing anything: Anthropic's prompt audit guide and migration guide, the articles by Prithvi Rajasekaran and Lance Martin on harness design, and two studies, Freehand, from Microsoft Research, and Yong-eun Cho's. They support a narrower version of the claim. What makes results worse is process imposed in prose: step-by-step scripts, delegation mandates, mandatory generic verification and all-caps emphasis. Context only the owner knows and limits enforced by code still help. And the effect depends on the model: in Freehand, a minimal harness beat the vendor's on Opus 5.5 and lost on Sonnet 5.5.

On December 21 the Bit harness and the template went through that audit. The mandate "the main session orchestrates, only the trivial inline" is gone: small work is done directly, behind the same gate, and subagents are kept for large work that splits or for long implementation on a cheaper model. The fleet had reached 84–89% of the cost. The reviewer now steps in on the executor's work and on risky changes, not on every "done". The correction reminder no longer turns every slip into a new rule. A generic process plugin, which ordered a skill to be opened "if there is even a 1% chance" it applied, came out, along with the hook that existed only to correct it. The memory index loaded into every session went from 11.6 thousand to 7.3 thousand characters. Reasoning depth is now set by the model's effort level, not by text.

No code gate came out. The changes are hypotheses, and the measure is cost per completed task, comparing one change at a time, with the same model and the same effort on both sides. The full study, with its sources, is in the [repository](https://github.com/diegofemello/harness-claude/blob/main/docs/modelos-de-fronteira.md) (in Portuguese).

## Where it comes from

When I published the template, the original project's harness had 11 hooks, 19 skills and 6 subagents, and the guide listed 154 guards: 37 hooks, 24 ratchet checks, 2 permissions and 91 rules openly declared as "não dá", the semantic ones that no machine checks. The blocking hook's test suite there had 570 cases, each one born from a mistake that really happened. After the December 21 review, the guide lists 158 guards: 40 hooks, 24 ratchet checks, 2 permissions and 92 "não dá". Process written in prose came out, not gates.

## What I learned

A rule written in the prompt is a request. What changes the agent's behavior is the machine blocking it, and the proof that a guard works is the same as for any test: red before, green after.

The agent says "green" in exactly the same way whether it ran the test or not. That is why the evidence is the pasted command output, and the hook checks what the answer claims against what was actually executed in the conversation: claim green with no command run, and the answer comes back.

Every component of a harness is a bet on what the model cannot yet do alone, and the bet ages with every model. Limits in code still hold. Process written in prose has to be reviewed, and sometimes the best adjustment is to delete it.
