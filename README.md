# Anyway

I got tired of reading “Why this matters.” I still want to know why it matters, though.

Anyway changes a few reliably annoying bits of English while leaving the rest of the article alone. Firefox, the text script and the writing skill all use [the same rules](extension/rules.json) and [the same JavaScript](extension/engine.js). Jokes are off by default. Some of them are pretty vulgar.

| Original | One possible edit |
| --- | --- |
| Why this matters | So what? |
| Speed, not accuracy. | Speed rather than accuracy. |
| It’s a cache, not a backup. | It’s a cache. It isn’t a backup. |
| It’s not just a calendar, it’s a database. | It’s both a calendar and a database. |
| One honest caveat | One thing to keep in mind |
| Why this matters (jokes on) | I'm violently shitting myself rn |

The [first experiment](experiment.html) compares the original five candidates on real pages. The options page lets you try the current set on whatever text you want.

## Firefox

For a temporary install, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and pick [extension/manifest.json](extension/manifest.json). Open a new web page or reload one you already have open. Firefox removes a temporary add-on when it restarts.

Use the toolbar button to see the number of edits, pause one hostname, restore the originals everywhere, turn on jokes or open the rule editor. There’s a preview so you can try out replacements before saving. Site access is needed to read and change the text. The extension runs locally on ordinary HTTP and HTTPS pages. It doesn’t call an AI service or send your text anywhere.

The page itself can see the edits, and selecting and copying text can copy the replacements. Turn Anyway off before quoting someone. It skips links, code blocks, forms, editable areas and marked-up quotations. It can miss text in custom layouts, frames or shadow DOM. Firefox also restricts add-ons on some pages.

## Text files

Use Node.js 22 or later. No package install is needed. Run these from the repo root.

```sh
node anyway.cjs draft.txt
node anyway.cjs draft.txt -o edited.txt
node anyway.cjs --jokes draft.txt -o regrettable.txt
node anyway.cjs --config anyway-rules.json --seed review draft.txt
```

It reads UTF-8 and prints to standard output unless you use `-o`. Omit the input path to read from a pipe. An existing output file is never overwritten. Use `-o` to preserve the original line endings and any UTF-8 BOM regardless of your shell’s redirection settings.

`--jokes` picks funny alternatives whenever available. Without it you get plain wording even if the Firefox file you exported has jokes turned on. A seed repeats the choices for a given input and configuration.

The file is treated as a single article. Headings and opening phrases need to start a line. There are a few accommodations for Markdown, including ATX headings, fenced code and quoted lines. It’s meant for prose. Don’t run it over source code or rely on it to parse arbitrary markup.

## Writing skill

This checkout is also the skill. Point your agent at [SKILL.md](SKILL.md) or put the checkout in a skill directory named `anyway`. For Codex you can keep a single copy by linking the checkout into your skills folder. On Windows, run this in PowerShell from the repo root if the destination doesn’t already exist.

```powershell
New-Item -ItemType Junction -Path "$HOME\.agents\skills\anyway" -Target (Get-Location).Path
```

Then try “Use $anyway to check the release notes you just wrote.” The skill runs the script on the draft and reviews the edits for meaning. It can drop a useless heading from its own draft where the browser would need to put something back in its place.

## Change something once

Edit [extension/rules.json](extension/rules.json). Each rule has literal matches, ordinary replacements and an optional list of jokes. Keep the rule ID stable. If you copy a rule to make another, give it a different ID. Leave final punctuation off matches. Straight and curly apostrophes both work.

The CLI and skill see the change on the next run. Reload the temporary add-on and refresh the page, or package an update for a signed copy. Firefox keeps your local overrides for fields you’ve changed. Other fields still get new defaults.

You can also make edits in Firefox. Use **Export JSON** to get a file for `--config`, or replace the repo’s `extension/rules.json` with that file to make those settings the new defaults. Firefox doesn’t write to the checkout. Paused sites stay in the browser.

- “Why this matters” works on its own. “Why it matters” and more common headings need a different enabled rule in the same article. A repeat doesn’t count. A closing line has to be the last block.
- The default dash rule only turns short paired asides into parentheses in a piece that already qualified for an edit. Single dashes stay put.
- Technical rules look for nearby software terms. The contrast rules handle short fragments and a few forms of “it is,” “this is” and “that is.” They leave many longer or ambiguous sentences alone. They can still get the grammar wrong.
- The four contrast patterns use `{x}` and `{y}` for the two parts, `{s}` for the opening such as “It’s” and `{p}` for the pronoun. Change the templates in the rule file. Change recognition in `contrast()` in [engine.js](extension/engine.js).
- Cleaning up a citation marker keeps its numbers. It can’t recover a missing source.

## Test and package

```sh
node --test
npx --yes web-ext@10.10.0 lint --source-dir extension --warnings-as-errors
npx --yes web-ext@10.10.0 build --source-dir extension --artifacts-dir dist --overwrite-dest
```

Only the last two commands need Mozilla’s development tool. The ZIP contains the readable files from `extension/` with the manifest at the top level. There’s no compilation step. To test the browser behavior locally, load the temporary add-on, run `node demo.cjs` and open the address it prints.

## Signing

The ZIP is unsigned. For a persistent personal install, submit just the extension ZIP through the [Mozilla Add-on Developer Hub](https://addons.mozilla.org/developers/) and choose self-distribution (unlisted). Install the signed XPI Mozilla returns. Increment the version in the manifest for the next upload and keep the same add-on ID.

The description mentions that Anyway changes page text and that optional jokes include profanity. The manifest targets Firefox 142 and newer and declares no data collection. Mozilla can review unlisted submissions. See [signing and distribution](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/), [add-on policies](https://extensionworkshop.com/documentation/publish/add-on-policies/) and [data declarations](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/).

For reviewers, try a page with a heading that says “Why this matters” and a paragraph that says “It’s a cache, not a backup.” The toolbar should report two edits. Turning the extension off should restore both originals. No account is required.
