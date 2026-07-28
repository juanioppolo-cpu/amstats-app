import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';
import { vi } from 'vitest';

// A single `*ByRole(..., { name })` evaluation computes an accessible name for
// every candidate, which costs seconds on a slow jsdom host — more than the
// 1000 ms default. When one attempt outlasts the budget, `waitFor` never
// retries and the query fails even though the data arrived long before.
// Kept below `testTimeout` so an exhausted wait fails with Testing Library's
// "Unable to find ..." message instead of an opaque Vitest timeout.
configure({ asyncUtilTimeout: 10_000 });

vi.stubEnv('VITE_SUPABASE_URL', 'https://test.supabase.co');
vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
