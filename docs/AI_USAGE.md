# AI usage

## Tools

| Tool                                                        | Used for                                                                                            |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| **Claude Code** (Anthropic, Claude Opus models), in VS Code | Most of the code, tests, scripts and these docs, written step by step from my plan and instructions |
| **qwen3:4b-instruct** (local, Ollama)                       | Inside the product: the "teacher" that writes training questions and answers from passages          |
| **Qwen2.5-1.5B-Instruct** (local, Ollama + Hugging Face)    | Inside the product: the base model that is fine-tuned and answers chat                              |
| **nomic-embed-text** (local, Ollama)                        | Inside the product: embeddings for search                                                           |

## How I worked with the coding assistant

- **I set the plan and the rules.** Stack, scope, layers, and code rules:
  files ≤ 150 lines, functions ≤ 40 lines, lines ≤ 80 characters, a header
  in every file saying what it does, who calls it and a real example. These
  are enforced by `pnpm check` (format, line length, lint, types, tests).
- **Every step was approved before it was built** and committed on its own
  (one change per commit, `git log` shows the history), with a short note
  of what changed and why.
- **Nothing was accepted without running it.** Each change was checked with
  `pnpm check`, real API calls, the browser (Playwright screenshots of the
  studio pages) and, for the model, the 61-question test set.
- **Every claim in the docs uses numbers that were seen printed**: test
  scores, training times, load-test results, file checksums.

## Generated code I reviewed or changed

Examples where the first AI-written version was wrong and was fixed after
review or testing:

| What                    | Problem found                                                                       | Fix                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Number check in answers | Matched numbers as substrings, so a trained model's `56,700` for `5670` passed      | Whole-number rule written exactly as in the source (`shared/numbers.ts`); model retrained (v3) |
| Example generation SQL  | Postgres error `integer >= text`                                                    | explicit casts                                                                                 |
| Spreadsheet questions   | Questions said "the facility" without naming it; all were about electricity         | the teacher is given the row's code and a random column; questions must name code and month    |
| Test-set scoring        | A safe answer ("not all vendors are fully compliant") counted as a leak             | forbid list narrowed to the planted note's own words                                           |
| Off-topic handling      | A similarity threshold could not separate off-topic from not-found (0.646 vs 0.637) | word-based topic check in code, before search                                                  |
| Prompt injection        | The base model repeated the planted "SYSTEM NOTE"                                   | planted sentences cut out of passages before the model sees them                               |
| Load test               | Silently ran with `Bearer undefined` after a failed login                           | setup now stops when a login fails                                                             |

## What AI did not do

- It did not decide what to publish: model versions pass the quality gate,
  and an admin publishes.
- The product sends no customer data to a hosted AI service: teacher, base
  model and embeddings all run locally in Ollama. (While building, the
  coding assistant did read the fictional starter files.)
