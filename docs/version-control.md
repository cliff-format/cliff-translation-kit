# Version control

CLIFF Translation Kit follows the CLIFF organization's two-branch workflow.

## Branches

- Use `dev` for integration. Start short-lived work branches from `dev` and
  target it with reviewed pull requests. Use lowercase names such as
  `feature/glossary-preview` or `fix/batch-recovery`.
- Reserve `main` for releases. Merge a reviewed release pull request from
  `dev` with a merge commit to preserve the integration history.
- Protect both branches against direct pushes, force pushes and deletion.

## Commits and releases

Use English Conventional Commits for commit subjects and pull request titles.
Start with the change type and an optional scope, as in
`feat(tools): validate glossary links`. Write an imperative subject of at most
72 characters without a trailing period. Explain the purpose and impact in the
commit body. Keep each commit focused on one logical change.

Record changes in the English changelog under `Unreleased`. Before a release,
verify the translation tools and the portable installer on `dev`. Follow
Semantic Versioning. After the release merge, create an annotated `vX.Y.Z`
tag on `main` with the message `cliff-translation-kit X.Y.Z`.
