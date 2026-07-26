import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { usePermissions } from '@/hooks/usePermissions';
import { isSupabaseConfigured } from '@/lib/supabaseClient';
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

export function Sidebar({ modules }: { modules: string[] }) {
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
    accentColor,
    end,
  }: {
    to: string;
    icon: React.ElementType;
    label: string;
    accentColor?: string;
    end?: boolean;
  }) => (
    <li>
      <NavLink
        to={to}
        end={end}
        data-tooltip={label}
        style={({ isActive }) => ({
          background: isActive
            ? accentColor
                ? `linear-gradient(135deg, ${accentColor}20, ${accentColor}08)`
                : 'rgba(59,130,246,0.15)'
            : undefined,
          borderLeft: isActive
            ? `3px solid ${accentColor ?? '#60a5fa'}`
            : '3px solid transparent',
          color: isActive ? (accentColor ?? '#60a5fa') : undefined,
          borderRadius: isActive ? '0 8px 8px 0' : '8px',
          fontWeight: isActive ? 500 : 400,
          fontSize: '14px'
        })}
      >
        <span className="sidebar-link-icon">
          <Icon size={16} strokeWidth={1.8} />
        </span>
        <span className="sidebar-link-label">{label}</span>
      </NavLink>
    </li>
  );

  const SectionHeading = ({ label }: { label: string }) => (
    <h4>{label}</h4>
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
        <ChevronLeft size={14} strokeWidth={2.5} />
      </button>

      {/* === Main Navigation === */}
      <div className="nav-group" style={{ marginTop: '0.5rem' }}>
        <SectionHeading label="Navegación" />
        <ul>
          <SidebarLink
            to="/"
            icon={Home}
            label="Inicio"
            accentColor="#fb7185"
            end
          />
          <SidebarLink
            to="/data-entry"
            icon={DatabaseZap}
            label="Carga de Datos"
            accentColor="#38bdf8"
          />
          <SidebarLink
            to="/calendar"
            icon={Calendar}
            label="Calendario"
            accentColor="#f59e0b"
          />
          <SidebarLink
            to="/dashboards"
            icon={LayoutDashboard}
            label="Dashboards"
            accentColor="#a78bfa"
          />
        </ul>
      </div>

      {/* === Settings & Admin === */}
      <div className="nav-group">
        <SectionHeading label="Configuración" />
        <ul>
          <SidebarLink
            to="/reports"
            icon={FileText}
            label="Reportes & CSV"
            accentColor="#10b981"
          />
          {(isAdmin || !isSupabaseConfigured) && (
            <SidebarLink
              to="/admin"
              icon={Settings}
              label="Admin Portal"
              accentColor="#f59e0b"
            />
          )}
        </ul>
      </div>

    </aside>
  );
}

export default Sidebar;
