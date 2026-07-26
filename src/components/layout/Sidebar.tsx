import { useState } from 'react';
import { NavLink } from 'react-router';
import { usePermissions } from '@/hooks/usePermissions';
import { isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import {
  ChevronLeft,
  DatabaseZap,
  LayoutDashboard,
  Settings,
  FileText,
  Home,
  Calendar,
} from 'lucide-react';

const STORAGE_KEY = 'ams_sidebar_collapsed';

export function Sidebar({ modules }: { modules?: string[] }) {
  const { isAdmin } = usePermissions();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem(STORAGE_KEY) === 'true'; } catch { return false; }
  });

  const toggle = () => {
    setCollapsed(prev => {
      const next = !prev;
      try { localStorage.setItem(STORAGE_KEY, String(next)); } catch {}
      return next;
    });
  };

  // Reusable nav link component
  const SidebarLink = ({
    to,
    icon: Icon,
    label,
    end,
  }: {
    to: string;
    icon: React.ElementType;
    label: string;
    end?: boolean;
  }) => (
    <li>
      <NavLink
        to={to}
        end={end}
        data-tooltip={label}
        style={({ isActive }) => ({
          background: isActive ? 'rgba(245, 158, 11, 0.08)' : undefined,
          borderLeft: isActive ? '3px solid #f59e0b' : '3px solid transparent',
          color: isActive ? '#f59e0b' : '#94a3b8',
          borderRadius: isActive ? '2px 6px 6px 2px' : '6px',
          fontWeight: isActive ? 500 : 400,
          fontSize: '14px',
          padding: '0.55rem 0.75rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.65rem'
        })}
      >
        <span className="sidebar-link-icon" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '20px' }}>
          <Icon size={20} strokeWidth={1.75} />
        </span>
        <span className="sidebar-link-label">{label}</span>
      </NavLink>
    </li>
  );

  const SectionHeading = ({ label }: { label: string }) => (
    <h4 style={{ fontSize: '11px', fontWeight: 500, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 0.6rem 0.65rem' }}>
      {label}
    </h4>
  );

  return (
    <aside className={`sidebar${collapsed ? ' collapsed' : ''}`}>

      {/* Toggle button */}
      <button
        className="sidebar-toggle"
        onClick={toggle}
        title={collapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
        aria-label={collapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
      >
        <ChevronLeft size={14} strokeWidth={2} />
      </button>

      {/* === Main Navigation === */}
      <div className="nav-group" style={{ marginTop: '0.25rem' }}>
        <SectionHeading label="Navegación" />
        <ul>
          <SidebarLink
            to="/"
            icon={Home}
            label="Inicio"
            end
          />
          <SidebarLink
            to="/data-entry"
            icon={DatabaseZap}
            label="Carga de datos"
          />
          <SidebarLink
            to="/calendar"
            icon={Calendar}
            label="Calendario"
          />
          <SidebarLink
            to="/dashboards"
            icon={LayoutDashboard}
            label="Dashboards"
          />
        </ul>
      </div>

      {/* === Settings & Admin === */}
      <div className="nav-group" style={{ marginTop: '1.5rem' }}>
        <SectionHeading label="Configuración" />
        <ul>
          <SidebarLink
            to="/reports"
            icon={FileText}
            label="Reportes & CSV"
          />
          {(isAdmin || !isSupabaseConfigured) && (
            <SidebarLink
              to="/admin"
              icon={Settings}
              label="Admin portal"
            />
          )}
        </ul>
      </div>

    </aside>
  );
}

export default Sidebar;
