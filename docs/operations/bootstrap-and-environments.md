# Bootstrap and environments

This guide is expanded alongside the production rollout. Production and demo
builds are deliberately separate: `npm run build` includes only migrated
production modules, while `npm run build:demo` preserves the legacy prototype
and its fictitious data.

## Tracked dependency exceptions

### Demo-only XLSX parser

`xlsx@0.18.5` is retained temporarily as a development dependency used only by
the demo game-sequences import. Its published security advisory has no patched
release in the current package line, so it must never enter the production
dependency graph or production bundle.

This exception expires when game sequences are migrated. That migration must
remove `xlsx` or replace it with a maintained parser before the feature can be
enabled in production. Until then, verify both `npm audit --omit=dev` and the
contents of the production bundle on every release.
