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

## Five principles

1. **A recurring mistake becomes a machine-enforced guard**: a hook, a ratchet check or a lint rule. A note in memory is not enough.
2. **Every prohibition names the guard that enforces it**, in the same item of the guide: `trava: hook bloqueios.mjs`. If there is no way to enforce it, the guide says `trava: não dá` (it can't be enforced) and why. A ratchet check fails the guide that leaves it out.
3. **"Done" only with literal evidence**: the command output, pasted. An answer that claims green without having run anything is sent back by the hook.
4. **A spec counts when it goes red before and green after.** Green alone proves the test runs, not that it tests the change.
5. **The main session orchestrates; subagents build and verify.** A dispatch has five parts, because the subagent does not inherit the conversation.

## The pieces

- **`bloqueios.mjs`**, before every command: blocks a forbidden command before it runs. The rules live in a separate configuration file.
- **`exige-evidencia.mjs`**, at the end of every answer: sends back an answer that claims green ("verde", "passou") when no command ran in the conversation.
- **`correcao-vira-trava.mjs`**, on every message from the owner: when it sounds like a correction ("errou de novo", "já falei": "wrong again", "I already told you"), it injects the reminder to turn the mistake into a guard.
- **`pos-edicao.mjs`**, after every file write: flags the file's defect in the same turn, such as CRLF line endings.
- **`regra-da-casa.mjs`**: attaches the project's rule when a generic planning skill fires.
- **`check-travas.mjs`**, the ratchet check: fails a prohibition with no guard, or with a guard that does not exist.
- **Three subagents**: the explorer locates things, read-only; the executor builds; the reviewer tries to refute the work, in a single round, and marks each finding as confirmed or plausible.
- **Two skills**: `spec-vermelho-antes` and `orquestrar-subagentes`.

## Decisions and why

**Read what the command executes, not its text.** A text-based block quickly turns into a nuisance: it blocks a search for "git add", a commit message that mentions the command, a comment. So the hook splits the line on Bash and PowerShell separators, follows `cd`, `git -C`, `bash -c` and `powershell -Command`, and treats quoted text, here-strings and heredocs as arguments. `rg "git add"` passes; `git add .` does not. Every new rule comes with the case that only mentions the command, and that case is what keeps the hook from becoming noise.

**Plain Node, no dependencies.** With no package to install, copying the folder is enough, in any project with Node 22 or newer. The harness ships with its own tests, which run with `node --test`.

**The harness goes through red too.** A new rule starts as a case in the hook's test suite and runs red. Then the rule goes into the configuration and the case turns green. Finally the prohibition goes into `AGENTS.md` with its guard next to it, and the ratchet check confirms it.

**The dispatch carries the context.** A subagent does not inherit the conversation, the memory or the session's skills. Every build dispatch has five parts: a goal with a measurable acceptance criterion, the territory, what not to touch, named skills (automatic triggering is not a guarantee) and the context only the main session has.

**Small dispatches, one review round.** A dispatch covers up to about five files, because cost grows with messages times context. Parallel work only in disjoint folders: two subagents on the same file is a race. A style finding goes into the report, not into another round.

## Where it comes from

When I published the template, the original project's harness had 11 hooks, 19 skills and 6 subagents, and the guide listed 154 guards: 37 hooks, 24 ratchet checks, 2 permissions and 91 rules openly declared as "não dá", the semantic ones that no machine checks. The blocking hook's test suite there had 570 cases, each one born from a mistake that really happened.

## What I learned

A rule written in the prompt is a request. What changes the agent's behavior is the machine blocking it, and the proof that a guard works is the same as for any test: red before, green after.

The agent says "green" in exactly the same way whether it ran the test or not. That is why the evidence is the pasted command output, and the hook checks what the answer claims against what was actually executed in the conversation: claim green with no command run, and the answer comes back.
