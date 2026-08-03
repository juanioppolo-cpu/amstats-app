import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import { Suspense, lazy, useEffect } from 'react';
import { authStore } from '@/legacy/store/authStore';

import { AppShell } from '@/components/layout/AppShell';
import { Login } from '@/pages/Login';

import { DynamicFormRenderer } from '@/components/forms/DynamicFormRenderer';
import { PhysicalFieldForm } from '@/components/forms/PhysicalFieldForm';
import { AttendanceForm } from '@/components/forms/AttendanceForm';
import { AnthropometryForm } from '@/components/forms/AnthropometryForm';

import { WellnessDashboard } from '@/components/dashboards/WellnessDashboard';
import { NutritionDashboard } from '@/components/dashboards/NutritionDashboard';
import { MedicalDashboard } from '@/components/dashboards/MedicalDashboard';
import { PhysicalDashboard } from '@/components/dashboards/PhysicalDashboard';
import { ManagerDashboard } from '@/components/dashboards/ManagerDashboard';
import { PlayerDashboard } from '@/components/dashboards/PlayerDashboard';

const AdminPanel = lazy(() => import('@/pages/Admin'));
const Reports = lazy(() => import('@/pages/Reports'));
const VideoTagging = lazy(() => import('@/pages/VideoTagging'));
const CalendarPage = lazy(() => import('@/pages/Calendar'));
const DataEntry = lazy(() => import('@/pages/DataEntry'));
const DashboardsHub = lazy(() => import('@/pages/DashboardsHub'));
const CustomDashboardView = lazy(
  () => import('@/pages/CustomDashboardView'),
);
const Home = lazy(() => import('@/pages/Home'));
const GameSequencesDashboard = lazy(
  () => import('@/pages/GameSequencesDashboard'),
);

import { seedMockForms } from '@/components/forms/mockTemplates';
import { seedMockDashboards } from '@/components/dashboards/mockDashboards';

const queryClient = new QueryClient();

export default function DemoApp() {
  useEffect(() => {
    authStore.getState().initializeSession();
    seedMockForms();
    seedMockDashboards();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <div
        role="status"
        style={{
          background: '#f59e0b',
          color: '#111827',
          fontWeight: 800,
          padding: '0.5rem 1rem',
          position: 'sticky',
          textAlign: 'center',
          top: 0,
          zIndex: 100,
        }}
      >
        Modo demo — datos ficticios
      </div>
      <BrowserRouter>
        <Suspense
          fallback={
            <div style={{ padding: '2rem', color: '#fff' }}>
              HMR Loading Module...
            </div>
          }
        >
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<AppShell />}>
              <Route index element={<Home />} />

              <Route path="dashboards/wellness" element={<WellnessDashboard />} />
              <Route
                path="dashboards/nutrition"
                element={<NutritionDashboard />}
              />
              <Route path="dashboards/medical" element={<MedicalDashboard />} />
              <Route
                path="dashboards/physical"
                element={<PhysicalDashboard />}
              />
              <Route path="dashboards/manager" element={<ManagerDashboard />} />
              <Route path="dashboards/player" element={<PlayerDashboard />} />
              <Route
                path="dashboards/secuencias"
                element={<GameSequencesDashboard />}
              />
              <Route
                path="dashboards/custom/:dashboardId"
                element={<CustomDashboardView />}
              />

              <Route
                path="secuencias"
                element={<Navigate to="/dashboards/secuencias" replace />}
              />
              <Route
                path="secuencias/importar"
                element={<Navigate to="/data-entry?tab=secuencias" replace />}
              />

              <Route path="forms/field" element={<PhysicalFieldForm />} />
              <Route path="forms/campo-template-id" element={<PhysicalFieldForm />} />
              <Route path="forms/attendance" element={<AttendanceForm />} />
              <Route path="forms/asistencia-template-id" element={<AttendanceForm />} />
              <Route
                path="forms/nutrition-template-id"
                element={<AnthropometryForm />}
              />
              <Route
                path="forms/antropometria-template-id"
                element={<AnthropometryForm />}
              />
              <Route
                path="forms/:templateId"
                element={<DynamicFormRenderer />}
              />

              <Route path="data-entry" element={<DataEntry />} />
              <Route path="dashboards" element={<DashboardsHub />} />

              <Route path="calendar" element={<CalendarPage />} />
              <Route path="admin" element={<AdminPanel />} />
              <Route path="reports" element={<Reports />} />
              <Route path="video-tagging" element={<VideoTagging />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </QueryClientProvider>
  );
}
