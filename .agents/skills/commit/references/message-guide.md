# Commit message guide

Read when writing or reviewing a commit message. The subject is a signpost; the body is the permanent explanation a future reader uses to understand the change without the author, the ticket or the chat history.

## Reader contract

Write for a **junior developer who knows general programming but nothing about this project, its domain or its architecture**. A non-technical reader must be able to follow the summary, the problem and the observable effect. Never assume the reader knows the ticket, the service names, the acronyms or why the change matters.

## Shape

```text
type(scope): imperative summary (≤72 characters)

One-sentence answer: what is different for the reader now.

What changed
Before → after, including the observable effect on a user, client or developer.
The important behavior, not a file-by-file diff.

Why
The problem, who hit it, and what went wrong or stayed expensive without the change.
Name the alternative only when the choice is not obvious.

How it works
The parts in the order a reader meets them, how they connect, and why this approach.
Name the key files and each one's job when that helps navigation.

Example (when the change has an observable effect)
A before/after command, screen, request or short snippet with the actual result.

Terms (when the change introduces any)
Define each project, business or technical term, acronym or component the reader needs.
```

## Rules

1. **Summary first, detail second.** The first sentence says what the reader gets. The next sections add the problem, the mechanism and the proof; they never replace the answer.
2. **Explain what, why and how in that order.** A reader who stops after the first paragraph still knows what changed. A reader who continues learns why it was needed and how it works.
3. **Define before use.** Expand every acronym, project name and domain term the first time it appears; do not make the reader open another file to decode the message.
4. **Use one concrete example** when the change has an observable effect: a command with its old and new output, a screen path, a request/response, or a short snippet. Keep it real and representative; never paste a diff.
5. **Write the outcome, not the choreography.** "Exports now finish without the 30-second timeout" beats "refactored the export pipeline". Name the symptom that disappeared or the capability that appeared.
6. **Keep it teachable, not exhaustive.** A few short paragraphs are usually enough; longer is justified only when the mechanism or migration is genuinely hard. Never pad with a commit-by-commit inventory or files that did not change.
7. **Be honest about limits.** A behavior not verified, a follow-up still open or an assumption made in the change belongs in the body; do not imply more proof than exists.
8. **No secrets, no local-only links.** Never include credentials, personal data, `tmp/` paths or a link a clean checkout cannot open.
9. **Trailers follow the body.** Add only the project-configured trailers (`references/trailers.md`), each on its own line at the end.
10. **Administrative and merge-only commits** carry a one-line purpose and their required trailers; they introduce no change of their own to teach.

## Quality gate

- [ ] The subject is conventional, imperative, ≤72 characters, and does not end with a period.
- [ ] The first paragraph answers "what is different now?" without requiring the rest.
- [ ] **What changed**, **Why** and **How it works** are present and in that order.
- [ ] Every project, business and technical term is defined on first use.
- [ ] A concrete example exists when the change has an observable effect.
- [ ] A reader who has never seen the repository can explain the change back after one read.
- [ ] No secret, personal data or unopenable local path appears.
- [ ] Any configured trailer is correct and on its own line.
- [ ] Re-read the created message (`git log -1 --format=%B`) before pushing; a hook or quoting step must not have truncated the body or trailers.
