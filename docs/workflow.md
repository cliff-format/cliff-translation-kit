# Translate and review a project

## Define the scope

Put source files and glossaries in `projects/demo/`. Keep the original
directory structure and any `.translation/` records. Start with the
[read-only scan](../README.md#quick-start). CLIFF files declare their target
languages in their headers. For Markdown and MDX, specify a language and a
separate output path for each translation.

> Translate pending CLIFF entries in projects/demo for all declared target
> languages. Preserve reviewed entries and explicit empty values. Save each
> batch, validate it and report unresolved entries by language.

> Translate projects/demo/help.en-US.mdx into French at
> projects/demo/help.fr-FR.mdx. Include the French CLIFF resources from
> projects/demo in the same task so the guide uses the reviewed UI labels.

For a preview, request `apply` with `dry_run`. For a read-only language
review, request `apply` with `audit`. A review can consume model credits.

## Keep terminology consistent

In a combined task, the coordinator processes interface resources first.
It supplies matching reviewed labels, names and terms to the document
translator and reviewer for the same language. Record decisions that span
batches in a glossary. A repeated phrase can mean different things in
different scenes.

For example, when Copilot encounters identical translations in different
contexts, it can request independent interpretations of the source without
showing the translations or resource IDs. The reviewer compares each
interpretation with the meaning conveyed to readers.

The document tools supply whole paragraphs when source and target each fit
within 1,800 characters. Longer passages use nearby segments. After writing,
the tools parse the document again to verify structure and protected content.

## Specialist channels

The coordinator defines scope and checks evidence. A translator drafts or
revises the text. A fresh reviewer checks the saved result against the
source. Check `validate` to see which channels are available.

1. **Native dispatch** uses client agents in Codex, Antigravity desktop,
   VS Code Copilot and Grok Build desktop, or the DSH preset and OpenCode plugin.
2. **MCP sampling** requests a separate model response for each assignment
   when the client supports it.
3. **Command** runs a trusted executable. Codex, Copilot and Grok can discover
   their own CLI. To configure either role explicitly, set `CLIFF_TRANSLATOR`
   or `CLIFF_REVIEWER` in the MCP server environment to a JSON array containing
   an absolute executable path followed by fixed arguments. Use `off` to disable
   the command fallback for that role. Restart the service after changes.

Antigravity CLI and generic MCP clients use sampling or commands. If a
required channel is unavailable, the task stops. Check the client's tool
approvals and account access before retrying.

## Verify and resume

The coordinator can run up to four specialist tasks concurrently. Independent
languages can proceed together. Files that depend on shared terminology run
in sequence. A reviewer can request revisions for up to three review rounds.
When evidence is missing or requirements conflict, the translator can leave
individual items unresolved while the rest proceed. The task stays incomplete
until blockers are resolved.

> Audit projects/demo without editing. Compare source and target for names,
> numbers, UI actions, conditions and exceptions. Check validation coverage,
> rendered examples and anchor warnings. List findings by severity and location.

Keep `.translation/qa-*.json` local. These records can contain source excerpts
and runtime examples. After interruption, inspect the saved files and progress
before requesting the remaining work. When switching clients, finish active
writes first. Keep one stdio connection per session and obtain a fresh
`read_batch` after reconnecting. Revisions, cursors and render examples belong
to the connection that created them.
