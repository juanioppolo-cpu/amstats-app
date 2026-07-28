import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import {
  BrowserRouter,
  Link,
  NavLink,
  Outlet,
  Route,
  Routes,
} from 'react-router';
import { Toaster } from 'sonner';
import { RequireAuth } from '@/app/router/RequireAuth';
import { RequireCapability } from '@/app/router/RequireCapability';
import { RequireMembership } from '@/app/router/RequireMembership';
import { RequireSignedOut } from '@/app/router/RequireSignedOut';
import { NotFoundPage } from '@/app/router/NotFoundPage';
import { routePolicy } from '@/app/router/routePolicy';
import { AccountSetupPage } from '@/modules/auth/AccountSetupPage';
import { AuthCallbackPage } from '@/modules/auth/AuthCallbackPage';
import { AuthProvider } from '@/modules/auth/AuthProvider';
import { LoginPage } from '@/modules/auth/LoginPage';
import { MembershipPendingPage } from '@/modules/auth/MembershipPendingPage';
import { useAuth } from '@/modules/auth/useAuth';
import { can } from '@/modules/authorization/capabilities';
import { AttendanceEntryPage } from '@/modules/dataEntry/AttendanceEntryPage';
import { DataEntryHubPage } from '@/modules/dataEntry/DataEntryHubPage';
import { FormEntryPage } from '@/modules/dataEntry/FormEntryPage';
import { FormsAdminPage } from '@/modules/forms/FormsAdminPage';
import { MembersPage } from '@/modules/organizations/MembersPage';
import { OrganizationSettingsPage } from '@/modules/organizations/OrganizationSettingsPage';
import { RosterAdminPage } from '@/modules/roster/RosterAdminPage';
import { RosterPage } from '@/modules/roster/RosterPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
    },
  },
});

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
        <Link className="production-brand" to="/" aria-label="AMS — Inicio">
          <span className="production-brand__mark" aria-hidden="true">
            AM
          </span>
          <span className="production-brand__copy">
            <strong>AMS</strong>
            <small>Gestión deportiva</small>
          </span>
        </Link>
        <nav className="production-nav" aria-label="Navegación principal">
          <NavLink to="/" end>
            Inicio
          </NavLink>
          <NavLink to="/roster">Plantel</NavLink>
          {can(roles, routePolicy['/data-entry']) && (
            <NavLink to="/data-entry">Carga de datos</NavLink>
          )}
          {can(roles, routePolicy['/admin/roster']) && (
            <NavLink to="/admin/roster">Administrar plantel</NavLink>
          )}
          {can(roles, routePolicy['/admin/forms']) && (
            <NavLink to="/admin/forms">Formularios</NavLink>
          )}
          {can(roles, routePolicy['/admin/members']) && (
            <NavLink to="/admin/members">Miembros</NavLink>
          )}
          {can(roles, routePolicy['/admin/organization']) && (
            <NavLink to="/admin/organization">Organización</NavLink>
          )}
          {can(roles, routePolicy['/audit']) && (
            <NavLink to="/audit">Auditoría</NavLink>
          )}
        </nav>
        <button
          type="button"
          disabled={isSigningOut}
          onClick={() => void handleSignOut()}
          className="production-sign-out"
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
    <section
      className="production-home"
      aria-labelledby="production-home-title"
    >
      <div className="production-hero">
        <div className="production-hero__content">
          <span className="production-eyebrow">Centro de operaciones</span>
          <h1 id="production-home-title">
            El plantel, organizado en un entorno seguro.
          </h1>
          <p>
            Administrá jugadores, miembros y configuración del club desde una
            plataforma diseñada para crecer junto a tu organización.
          </p>
        </div>
        <div className="production-status" aria-label="Estado del sistema">
          <span aria-hidden="true" />
          Base productiva activa
        </div>
      </div>

      <div className="production-feature-grid">
        <Link
          className="production-feature-card production-feature-card--primary"
          to="/roster"
        >
          <span className="production-feature-card__icon" aria-hidden="true">
            01
          </span>
          <div>
            <span className="production-eyebrow">Función disponible</span>
            <h2>Gestión del plantel</h2>
            <p>
              Consultá la nómina activa y accedé a la información operativa de
              cada integrante.
            </p>
          </div>
          <span className="production-feature-card__action">
            Consultar el plantel <span aria-hidden="true">→</span>
          </span>
        </Link>

        <Link
          className="production-feature-card"
          to="/data-entry"
        >
          <span className="production-feature-card__icon" aria-hidden="true">
            02
          </span>
          <div>
            <span className="production-eyebrow">Función disponible</span>
            <h2>Carga de datos</h2>
            <p>
              Registrá la asistencia del plantel y completá los formularios
              habilitados para tu rol.
            </p>
          </div>
          <span className="production-feature-card__action">
            Cargar datos <span aria-hidden="true">→</span>
          </span>
        </Link>

        <div className="production-roadmap">
          <span className="production-eyebrow">Próximamente</span>
          <h2>Más herramientas en camino</h2>
          <p>
            Estos módulos todavía no están disponibles en producción y se
            habilitarán de forma progresiva.
          </p>
          <ul aria-label="Módulos próximos">
            <li>Calendario</li>
            <li>Dashboards</li>
            <li>Informes</li>
            <li>Secuencias de juego</li>
            <li>Análisis de video</li>
          </ul>
        </div>
      </div>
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
      <Route element={<RequireSignedOut />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>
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
                <RequireCapability capability={routePolicy['/data-entry']} />
              }
            >
              <Route path="/data-entry" element={<DataEntryHubPage />} />
              <Route
                path="/data-entry/form/:definitionKey"
                element={<FormEntryPage />}
              />
            </Route>
            <Route
              element={
                <RequireCapability
                  capability={routePolicy['/data-entry/attendance']}
                />
              }
            >
              <Route
                path="/data-entry/attendance"
                element={<AttendanceEntryPage />}
              />
            </Route>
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
                <RequireCapability capability={routePolicy['/admin/forms']} />
              }
            >
              <Route path="/admin/forms" element={<FormsAdminPage />} />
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
