import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import {
  BrowserRouter,
  Link,
  NavLink,
  Outlet,
  Route,
  Routes,
} from 'react-router-dom';
import { Toaster } from 'sonner';
import { RequireAuth } from '@/app/router/RequireAuth';
import { RequireCapability } from '@/app/router/RequireCapability';
import { RequireMembership } from '@/app/router/RequireMembership';
import { NotFoundPage } from '@/app/router/NotFoundPage';
import { routePolicy } from '@/app/router/routePolicy';
import { AccountSetupPage } from '@/modules/auth/AccountSetupPage';
import { AuthCallbackPage } from '@/modules/auth/AuthCallbackPage';
import { AuthProvider } from '@/modules/auth/AuthProvider';
import { LoginPage } from '@/modules/auth/LoginPage';
import { MembershipPendingPage } from '@/modules/auth/MembershipPendingPage';
import { useAuth } from '@/modules/auth/useAuth';
import { can } from '@/modules/authorization/capabilities';
import { MembersPage } from '@/modules/organizations/MembersPage';
import { OrganizationSettingsPage } from '@/modules/organizations/OrganizationSettingsPage';
import { RosterAdminPage } from '@/modules/roster/RosterAdminPage';
import { RosterPage } from '@/modules/roster/RosterPage';

const queryClient = new QueryClient();

function ProductionShell() {
  const { error, session, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const roles = session.status === 'active' ? session.roles : [];

  async function handleSignOut(): Promise<void> {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await signOut();
    } catch {
      // AuthProvider exposes the safe error below.
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="top-nav">
        <Link className="logo" to="/">
          AMS
        </Link>
        <nav aria-label="Navegación principal">
          <NavLink to="/">Inicio</NavLink>{' '}
          <NavLink to="/roster">Plantel</NavLink>{' '}
          {can(roles, routePolicy['/admin/roster']) && (
            <NavLink to="/admin/roster">Administrar plantel</NavLink>
          )}{' '}
          {can(roles, routePolicy['/admin/members']) && (
            <NavLink to="/admin/members">Miembros</NavLink>
          )}{' '}
          {can(roles, routePolicy['/admin/organization']) && (
            <NavLink to="/admin/organization">Organización</NavLink>
          )}{' '}
          {can(roles, routePolicy['/audit']) && (
            <NavLink to="/audit">Auditoría</NavLink>
          )}
        </nav>
        <button
          type="button"
          disabled={isSigningOut}
          onClick={() => void handleSignOut()}
        >
          {isSigningOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </button>
      </header>
      {error && <p role="alert">No pudimos completar la operación.</p>}
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}

export function ProductionHome() {
  return (
    <section aria-labelledby="production-home-title">
      <h1 id="production-home-title">AMS</h1>
      <p>Administrá el plantel y la organización desde un entorno seguro.</p>
      <h2>Funciones disponibles</h2>
      <ul>
        <li>
          <Link to="/roster">Consultar el plantel</Link>
        </li>
      </ul>
      <h2>Próximamente</h2>
      <p>
        Calendario, carga de datos, dashboards, informes, secuencias de juego
        y análisis de video todavía no están disponibles en producción.
      </p>
    </section>
  );
}

function AuditUnavailablePage() {
  return (
    <section aria-labelledby="audit-title">
      <h1 id="audit-title">Auditoría</h1>
      <p>La consulta del registro de auditoría todavía no está disponible.</p>
    </section>
  );
}

export function ProductionRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />

      <Route element={<RequireAuth />}>
        <Route path="/account/setup" element={<AccountSetupPage />} />
        <Route
          path="/membership-pending"
          element={<MembershipPendingPage />}
        />

        <Route element={<RequireMembership />}>
          <Route element={<ProductionShell />}>
            <Route index element={<ProductionHome />} />
            <Route path="/roster" element={<RosterPage />} />

            <Route
              element={
                <RequireCapability
                  capability={routePolicy['/admin/roster']}
                />
              }
            >
              <Route path="/admin/roster" element={<RosterAdminPage />} />
            </Route>
            <Route
              element={
                <RequireCapability
                  capability={routePolicy['/admin/members']}
                />
              }
            >
              <Route path="/admin/members" element={<MembersPage />} />
            </Route>
            <Route
              element={
                <RequireCapability
                  capability={routePolicy['/admin/organization']}
                />
              }
            >
              <Route
                path="/admin/organization"
                element={<OrganizationSettingsPage />}
              />
            </Route>
            <Route
              element={
                <RequireCapability capability={routePolicy['/audit']} />
              }
            >
              <Route path="/audit" element={<AuditUnavailablePage />} />
            </Route>
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default function ProductionApp() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <ProductionRoutes />
        </AuthProvider>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </QueryClientProvider>
  );
}
