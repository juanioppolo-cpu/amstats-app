# Production shell visual design

## Goal

Make the production application look intentional and usable without importing
the legacy demo shell or enabling deferred business modules.

## Design

- Keep the existing dark slate and amber visual identity.
- Turn the header into a responsive product bar with a compact brand block,
  clearly separated navigation links, active-route feedback, and a styled
  sign-out action.
- Present the production home as a focused dashboard: an introductory hero,
  a primary card linking to the roster, and a secondary panel that explains
  which modules remain unavailable.
- Preserve the current production route and authorization boundaries. This is
  a presentation-only change and must not import demo modules or mock data.
- On narrow screens, allow the header and navigation to wrap cleanly and stack
  the home cards into one column.

## Verification

- One lightweight component regression test verifies the structural style
  hooks needed by the production shell and home.
- Run the production test suite and build.
- Inspect the rendered desktop and mobile layouts for native browser controls,
  overflow, active navigation state, and readable hierarchy.

## Non-goals

- Recreating the legacy demo interface.
- Enabling deferred production modules.
- Changing authentication, authorization, data access, or deployment settings.
