# Anyway

Anyway swaps out stock phrases on web pages and in text files. Turn on jokes and “Why this matters” might become “I'm violently shitting myself rn” instead.

| Original | One possible edit |
| --- | --- |
| Why this matters | So what? |
| Speed, not accuracy. | Speed rather than accuracy. |
| It’s a cache, not a backup. | It’s a cache. It isn’t a backup. |
| It’s not just a calendar, it’s a database. | It’s both a calendar and a database. |
| One honest caveat | One thing to keep in mind |

## Browser extension

For a test run in Firefox 142 or newer, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, then select [extension/manifest.json](extension/manifest.json). Reload any tabs you already had open. A temporary install lasts until you restart the browser. For a copy that stays installed, see [Signing](#signing).

Click the toolbar button to see how many edits Anyway made, pause it on the current site or turn it off everywhere. Open **Edit phrases and preview changes** to try a paragraph of your own. Jokes are off by default.

**Turn Anyway off before quoting someone.** Copying a passage can pick up the replacement text. Turning it off restores the original, even on pages you already have open.

Anyway needs site access to change the text you see. It makes the edits locally, and scripts on the page can see them too. It skips links, code blocks, forms, editable areas and marked-up quotations. It can miss text in custom layouts, frames or shadow DOM.

## Text files

You can copy [anyway.cjs](skills/anyway/scripts/anyway.cjs) anywhere and run it with Node.js 22 or newer. It includes the rewrite engine and default rules. From the repo root, run

```sh
node skills/anyway/scripts/anyway.cjs draft.txt
node skills/anyway/scripts/anyway.cjs draft.txt -o edited.txt
node skills/anyway/scripts/anyway.cjs --jokes draft.txt -o regrettable.txt
node skills/anyway/scripts/anyway.cjs --config anyway-rules.json --seed review draft.txt
```

The script reads UTF-8 and prints the result to standard output. Leave off the input path to read from a pipe. Use `-o` to write a new file with the original line endings and any UTF-8 BOM intact. If the file already exists, the script stops.

Use `--jokes` for the funny replacements. Otherwise you’ll get plain wording, even if you exported the rules with jokes turned on. Set `--seed` to repeat the same choices for a given input and set of rules.

Each file counts as one article. Put headings and opening phrases at the start of a line. The script recognizes Markdown headings that start with `#` and skips fenced code and quoted lines. Stick to prose. It can still change text inside more complicated markup.

## Writing skill

Copy [skills/anyway](skills/anyway) into your agent’s skills folder. It contains the instructions, script and agent metadata. For Codex on Windows, you can also link the skill to your checkout. From the repo root, run this in PowerShell if the destination doesn’t already exist.

```powershell
New-Item -ItemType Junction -Path "$HOME\.agents\skills\anyway" -Target (Resolve-Path .\skills\anyway).Path
```

Try “Use $anyway to check the release notes you just wrote.” The agent runs the script on its draft and checks the result in context. Sometimes it makes more sense to drop a heading altogether.

## Editing the rules

If you like a rule but hate one of its replacements, find the phrase in the editor, delete that line and click **Save changes**. To try your edits on a file, click **Export JSON** and pass the file to `--config`. The export leaves out paused sites.

The defaults live in [extension/rules.json](extension/rules.json). You can edit that file directly or replace it with an export. Keep existing rule IDs intact and give new rules their own IDs. Leave final punctuation off the phrases to match. Straight and curly apostrophes both work.

After editing the file, reload the temporary add-on and refresh the page. For a signed copy, package an update. Your browser keeps any fields you’ve customized. If you change the extension’s default rules or rewrite engine, run `node scripts/sync-cli.cjs` to update the standalone script, then copy it to any installations that need the changes.

### When a phrase matches

“Why this matters” can match on its own. “Why it matters” needs another rule to match in the same article. Ten copies of the same heading still count as one rule. The [20-page experiment](experiment.html) compares what happened when “Why this matters” also needed a second match.

By default, a short aside between em dashes gets parentheses only if something else in the article matched. A single dash stays put. The citation cleanup keeps the reference numbers, though it can’t recover a missing source.

Some rules look at the surrounding words. For instance, “an escape hatch” near a mention of an API might become “a fallback.” The same phrase in a story about a submarine should stay put.

For contrasts, `{x}` and `{y}` stand for the two parts of the sentence. In “It’s a cache, not a backup,” `{s}` is “It’s” and `{p}` is “It.” The patterns work best on short phrases and can get the grammar wrong. To change which sentences qualify, see `contrast()` in [engine.js](extension/engine.js).

## Tests and packaging

```sh
node --test
npx --yes web-ext@10.10.0 lint --source-dir extension --warnings-as-errors
npx --yes web-ext@10.10.0 build --source-dir extension --artifacts-dir dist --overwrite-dest
```

To try the add-on on a local page, run `node demo.cjs` and open the address it prints. The page includes an editable paragraph and a button that adds a heading after the page loads.

## Signing

The build command writes an unsigned ZIP to `dist/`. For a personal install, upload that ZIP to the [Mozilla Add-on Developer Hub](https://addons.mozilla.org/developers/) and choose [self-distribution](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/) to keep it unlisted. Install the signed XPI when it’s available. For updates, bump the version in the manifest and keep the add-on ID.
