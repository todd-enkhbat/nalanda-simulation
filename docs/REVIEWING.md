# Reviewing claims and questions

Every claim and question starts as `draft`. Review is how a record earns trust: a named person compares it with the
source page and records that they did. The app shows each record's review state next to it.

## Levels

| State | Meaning | Who may set it |
|---|---|---|
| `draft` | Entered from a source, not yet checked by a second person. | Anyone (the default). |
| `checked` | A reviewer compared the record with the page it cites and found it faithful. | A handle in `content/reviewers.json` with `checked`. |
| `expert-reviewed` | A specialist in the field confirmed the reading and the certainty level. | A handle with `expert-reviewed`. |

AI agents are never reviewers and never appear in `content/reviewers.json`. `npm run validate` rejects any record past
`draft` whose `by` is not on the roster or that lacks a date.

## The desk

```bash
npm run review                                  # what to check next: claims learners meet first
npm run review -- show claim:temple-3.construction-phases.asi-ar-1926-27
npm run review -- mark claim:temple-3.construction-phases.asi-ar-1926-27 --by <your-handle>
```

`show` prints the record beside every passage it cites, with locators and links. `mark` changes only the record's
`review` field and stamps today's date.

## What to check for a claim

1. **Open the page.** Follow the link or locator to the scan or printed page. Excerpts can carry OCR errors; the
   page is the authority.
2. **Value.** The value (number, name, date, list) says what the page says, in the stated unit.
3. **Scope.** The subject, and the time span in `valid`, are what the page describes: the right building, the right
   period, Nālandā rather than India in general.
4. **Certainty.** `attested` only for what the source directly reports; `inferred` for reasoning from it; `analogy`
   for practice borrowed from elsewhere; `conjecture` for our guess. If it is too high, lower it before marking. Never
   raise it to make a record look better supported.
5. **Status.** `disputed` records list their alternatives, each with its own evidence. Traditions without evidence are
   `legend`.
6. **Paraphrase.** For copyrighted works the excerpt is our own wording, not the author's sentences.

## What to check for a question

1. Run `show` on the question: every claim it rests on must be `checked` first.
2. The right answer follows from those claims, and the prompt credits the source ("In Yijing's account…").
3. Wrong answers, and their "why", state nothing the sources do not support.

## When something is wrong

Fix the record in the same pull request, or open an issue if you are unsure. If the change alters something the app
showed as fact, add an entry to `docs/corrections.json` (what it said before, what it says now, and the evidence). `npm run validate` checks that each entry is dated and points at claims and passages that exist; the app shows the record under Research → How this is made.

## Adding a reviewer

Add `{ "handle": "<github-handle>", "levels": ["checked"], "since": "YYYY-MM-DD" }` to `content/reviewers.json` in a
pull request. Grant `expert-reviewed` only to people with standing in the field (for example a scholar of Indian
Buddhism or South Asian archaeology).
