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

### React Router RSC-mode advisory

`react-router-dom@7.18.1` currently reports
`GHSA-qwww-vcr4-c8h2` through its `react-router` dependency. The affected code
path is React Server Components action handling; AMS is a Vite client-side
application using `BrowserRouter` and does not enable React Router's RSC mode
or expose server actions.

The package is kept on the current release because npm's suggested downgrade
to `7.11.0` reintroduces multiple advisories that do affect ordinary routing.
This is a reviewed, production-audit exception rather than an ignored finding:
upgrade as soon as a release outside the affected range is published, and
reassess immediately if AMS adopts SSR, RSC, or React Router server actions.
