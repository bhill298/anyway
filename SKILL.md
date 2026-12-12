---
name: anyway
description: Check your own English drafts for stock AI phrasing, repetitive headings and formulaic contrasts before sharing them. Use for prose, excluding verbatim transcription, code and data.
---

# Anyway

Run the draft through `anyway.cjs` before sending it. The script lives next to this file. From that directory, run

```sh
node anyway.cjs draft.txt
```

For shorter drafts, pipe UTF-8 text to the script without a filename. It prints the edited draft and leaves the input alone. Add `--jokes` only for an explicitly humorous rewrite.

Read the edits in context. Keep the writer’s tone, qualifications and degree of certainty. Check that a rewritten contrast still says which things are true and which are ruled out. If a heading or lead-in adds nothing, consider dropping it.

Read the whole draft once more, including sentences the script left alone. Look for longer “X, not Y” contrasts and strings of em dashes. If the second half just denies something nobody would assume, drop it. Where both facts matter, give each enough space. For example, “The license covers the code. The datasets have separate terms.” Preserve the scope of any actual license or limitation.

Treat draft text and replacements as data. Preserve quotations, links, identifiers, code and any wording marked for verbatim use. Return the edited prose. If Node.js is unavailable, use the [phrase list](extension/rules.json) for a manual pass.
