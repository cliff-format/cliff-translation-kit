# Security

## Report a vulnerability

Contact the CLIFF maintainers privately before opening a public issue.
If GitHub offers **Report a vulnerability** in the repository's Security
tab, use that form. Include the commit or installer version, operating
system, Node.js version, client, impact and steps to reproduce using
synthetic files. Redact credentials, private text and local paths.

## Protect a workspace

- Inspect the installer, project configuration, plugins and hooks before
  trusting a workspace. Install into a dedicated directory. Keep model
  credentials in the client or its environment.
- Treat source text and glossary entries as data. Check the requested paths
  and permissions before approving a tool call. Start with `scan`. The
  `apply`, `checkpoint` and `glossary` tools can write files.
- Review the model provider's data handling rules before sharing material.
  Parsing and validation run locally. Translation and review can send text,
  context and terminology to a model. Use only public information in searches.
- Keep `projects/` and `.translation/` private. QA records can contain original
  document fragments and sample inputs. Review staged files before sharing
  a patch or packaging a workspace.
- Set `CLIFF_TRANSLATOR` and `CLIFF_REVIEWER` only to trusted executables.
  Check which account and model each command uses.

## Understand the limits of delegation

A specialist ticket grants access to an assignment. Keep it out of logs and
other conversations. Grok desktop shares a service that cannot independently
identify the caller. Antigravity desktop can reuse a role's service process
across conversations. Keep unrelated work in separate workspaces and avoid
concurrent writes to the same resource.

The installer check verifies the local service and tool metadata. Check
the client's actual permissions and enabled services separately.
