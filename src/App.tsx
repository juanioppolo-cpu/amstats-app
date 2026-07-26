import { lazy, Suspense } from 'react';

const RootApp =
  import.meta.env.MODE === 'demo'
    ? lazy(() => import('@/app/DemoApp'))
    : lazy(() => import('@/app/ProductionApp'));

export default function App() {
  return (
    <Suspense fallback={<div role="status">Cargando AMS…</div>}>
      <RootApp />
    </Suspense>
  );
}
