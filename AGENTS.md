# zen-tab-closer

This repository is on the [golden path](https://github.com/janeriklysander/home/blob/main/docs/golden-path.md). Its tooling comes from the `@janeriklysander` presets in [golden-path](https://github.com/janeriklysander/golden-path), so change a setting there, not here.

## Done

Work is done when `pnpm check` passes. CI runs exactly that as the `checks` job. After changing what closes, run `pnpm test:zen` too, as the [README](README.md#test-in-zen) says.

## Rules

- Use the terms in the [glossary](GLOSSARY.md) in code, tests, the settings page and the listing. Ask the owner before you add or redefine one.
- Use the `coding-standards` skill, in `.agents/skills/coding-standards/SKILL.md`, when you write, change or review code or tests. This repository's own standards in @docs/coding-standards.md add to it and win where the two differ. Add new ones there.
- Write the test first.
- Every lint disable names its rule and gives a reason. Record a wider deviation from the golden path as an ADR in `docs/adr/`.
- Never edit the skills in `.agents/skills/`. The `Update skills` workflow updates them every week. If your agent looks for skills elsewhere, link them with `pnpm exec skills install -a <agent>`, such as `claude-code`.

## Code Review Rules

Review with the `code-review` skill, in `.agents/skills/code-review/SKILL.md`.

- **Standards:** the `coding-standards` skill, in `.agents/skills/coding-standards/SKILL.md`, with the topics it lists, and `docs/coding-standards.md`.
- **Spec:** the Linear ticket the pull request implements. Find its id (`ENG-NN`) in the pull request's title, description, branch name or comments, and read its description and acceptance criteria in Linear.
