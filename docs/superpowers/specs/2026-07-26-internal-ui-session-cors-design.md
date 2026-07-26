# AMS Internal UI, Session Focus, and CORS Design

## Goal

Finish the production shell experience by making the existing internal tools
visually consistent, keeping the application stable when the browser regains
focus, and allowing the protected member-management functions from the stable
Vercel origin.

## Scope

- Restyle roster administration, member management, and organization settings.
- Reuse the current dark AMS palette, typography, spacing, and responsive rules.
- Preserve all existing form behavior, permissions, repositories, and data.
- Prevent redundant auth bootstrap work for repeated events concerning the same
  signed-in user.
- Keep cached query data visible during background focus revalidation.
- Allow Edge Function browser requests only from the production hostname and the
  stable protected preview hostname.

## UI Architecture

The internal pages will use a small shared vocabulary of CSS classes rather than
introducing a component library:

- `workspace-page` for page width and vertical rhythm.
- `workspace-header` for title, eyebrow, and supporting copy.
- `workspace-card` for forms and grouped content.
- `workspace-grid` and `workspace-field` for responsive form layout.
- `workspace-actions`, `workspace-button`, and status/empty-state variants.
- Compact chips and list rows for roles, teams, athletes, and members.

On desktop, forms use two-column grids where useful. At narrow widths, every
field and action stacks and fills the available width. Native inputs remain
accessible and retain their labels, validation attributes, and keyboard
behavior.

## Session Behavior

`AuthProvider` will distinguish auth events instead of reloading the complete
application session for every notification:

- Initial session, actual sign-in, user update, and sign-out update application
  state.
- A repeated `SIGNED_IN` event for the same active user does not set the shell to
  loading or repeat profile and membership queries.
- Token refresh for the same user does not blank the current route.
- A changed user identity still clears private query cache and reloads safely.

TanStack Query may revalidate stale server data in the background, but cached
content remains rendered. A modest global `staleTime` will prevent immediate,
repeated focus fetches without disabling intentional invalidations.

## Edge Function CORS

The `ALLOWED_ORIGINS` secret will contain exact HTTPS origins only:

- `https://ams-seven-vert.vercel.app`
- `https://ams-maticirillo-9605-maticirillo-9605s-projects.vercel.app`

Wildcards and arbitrary Vercel preview hostnames remain disallowed. Both member
Edge Functions retain JWT verification and their existing authorization checks.

## Error and Loading States

Initial loads show a styled status card. Background refreshes do not replace
existing content. Failed queries render a clear inline alert and expose a retry
action where the page already supports reloading. Mutation failures continue to
use safe user-facing messages.

## Verification

- One focused auth regression test for redundant same-user `SIGNED_IN` events.
- Existing page tests plus light structural assertions for shared workspace UI.
- CORS preflight verification against the stable alias and rejection of an
  unconfigured origin.
- Full typecheck, lint, unit suite, and production build.
- Vercel preview deployment and Supabase Edge Function log verification.

