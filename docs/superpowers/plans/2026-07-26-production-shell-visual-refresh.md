# Production Shell Visual Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the browser-default appearance of the production shell with a polished, responsive dark-and-amber interface.

**Architecture:** Keep the existing production routes, authorization, and data flow unchanged. Add semantic style hooks to `ProductionApp.tsx` and implement their presentation in the shared production stylesheet, without importing any legacy or demo module.

**Tech Stack:** React 19, React Router 8, TypeScript, CSS, Vitest, Testing Library, Vite.

## Global Constraints

- Keep the existing dark slate and amber visual identity.
- Do not import demo modules, mock data, or legacy dependencies.
- Do not enable deferred production modules.
- Do not change authentication, authorization, data access, or deployment settings.
- Use one lightweight regression test; validate remaining presentation through build and browser inspection.

---

### Task 1: Style the production shell and home

**Files:**
- Modify: `src/app/ProductionRoutes.test.tsx`
- Modify: `src/app/ProductionApp.tsx`
- Modify: `src/index.css`

**Interfaces:**
- Consumes: Existing `ProductionRoutes`, authorization policies, and route links.
- Produces: `.production-brand`, `.production-nav`, `.production-sign-out`, `.production-home`, `.production-hero`, `.production-feature-grid`, `.production-feature-card`, and `.production-roadmap` style hooks.

- [ ] **Step 1: Write the failing regression test**

Add one test that renders `/` with an active owner session and asserts the
consumer-visible styled structure:

```tsx
it('renders the production home with its responsive visual structure', async () => {
  const { container } = renderRoute('/', activeSession(['owner']));

  expect(
    await screen.findByRole('navigation', { name: 'Navegación principal' }),
  ).toHaveClass('production-nav');
  expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toHaveClass(
    'production-sign-out',
  );
  expect(container.querySelector('.production-home')).toBeInTheDocument();
  expect(container.querySelector('.production-feature-grid')).toBeInTheDocument();
});
```

- [ ] **Step 2: Run the focused test and verify RED**

Run:

```powershell
npx vitest run src/app/ProductionRoutes.test.tsx
```

Expected: one failure because the production shell and home do not yet expose
the required visual structure classes.

- [ ] **Step 3: Implement the semantic production markup**

Update `ProductionShell` so the brand contains a compact AMS monogram and name,
the navigation uses `production-nav`, and the sign-out button uses
`production-sign-out`. Update `ProductionHome` to render:

```tsx
<section className="production-home" aria-labelledby="production-home-title">
  <div className="production-hero">...</div>
  <div className="production-feature-grid">
    <Link className="production-feature-card production-feature-card--primary" to="/roster">
      ...
    </Link>
    <div className="production-roadmap">...</div>
  </div>
</section>
```

Keep all existing route destinations and availability copy.

- [ ] **Step 4: Implement responsive presentation**

Add scoped production styles to `src/index.css`:

- a centered `max-width: 1200px` content frame;
- header alignment, gaps, active navigation pills, focus-visible outlines, and
  a styled sign-out button;
- a gradient hero and two-column feature grid;
- a primary roster card and muted roadmap panel;
- breakpoints at `860px` and `560px` that wrap the header, make navigation
  horizontally scrollable, and stack the feature grid;
- reduced-motion handling for interactive transitions.

- [ ] **Step 5: Verify GREEN**

Run:

```powershell
npx vitest run src/app/ProductionRoutes.test.tsx
```

Expected: the complete file passes.

- [ ] **Step 6: Run full verification**

Run:

```powershell
npm run typecheck
npm test
npm run build
```

Expected: zero failures and a successful production bundle.

- [ ] **Step 7: Inspect the rendered application**

Start the production dev server, inspect desktop and mobile widths, and verify:

- no native purple/underlined navigation links;
- no native gray sign-out button;
- no horizontal page overflow;
- active navigation feedback remains visible;
- home content has a clear hero and card hierarchy.

- [ ] **Step 8: Commit**

```powershell
git add src/app/ProductionRoutes.test.tsx src/app/ProductionApp.tsx src/index.css docs/superpowers/plans/2026-07-26-production-shell-visual-refresh.md
git commit -m "feat: polish production shell"
```
