import { useState } from 'react';
import { UserManagement } from '@/components/admin/UserManagement';
import { DivisionManager } from '@/components/admin/DivisionManager';
import { PermissionMatrix } from '@/components/admin/PermissionMatrix';
import { FormTemplatesManager } from '@/components/admin/FormTemplatesManager';
import { DashboardTemplatesManager } from '@/components/admin/DashboardTemplatesManager';
import { BrandingManager } from '@/components/admin/BrandingManager';
import { Users, Shield, Layers, Wrench, BarChart2, Palette } from 'lucide-react';

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<'users' | 'divisions' | 'permissions' | 'forms' | 'dashboards' | 'branding'>('users');

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Page Header */}
      <div>
        <h1 style={{
          margin: '0 0 0.5rem',
          fontSize: '2rem',
          fontWeight: 800,
          background: 'linear-gradient(to right, #f1f5f9, #94a3b8)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
        }}>
          Portal de Administración
        </h1>
        <p style={{ margin: 0, color: '#64748b', fontSize: '1rem' }}>
          Configurá los rosters, equipos, permisos de rol, cuestionarios y personalización del club.
        </p>
      </div>

      {/* Tabs Navigation Bar */}
      <div style={{
        display: 'flex',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        gap: '1rem',
        paddingBottom: '0.25rem',
        flexWrap: 'wrap'
      }}>
        <button
          onClick={() => setActiveTab('users')}
          style={{
            padding: '0.75rem 1.25rem',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'users' ? '3px solid #f59e0b' : '3px solid transparent',
            color: activeTab === 'users' ? '#f59e0b' : '#64748b',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            transition: 'color 0.15s ease, border-color 0.15s ease'
          }}
        >
          <Users size={16} /> Roster de Jugadores
        </button>

        <button
          onClick={() => setActiveTab('divisions')}
          style={{
            padding: '0.75rem 1.25rem',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'divisions' ? '3px solid #f59e0b' : '3px solid transparent',
            color: activeTab === 'divisions' ? '#f59e0b' : '#64748b',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            transition: 'color 0.15s ease, border-color 0.15s ease'
          }}
        >
          <Layers size={16} /> Equipos / Divisiones
        </button>

        <button
          onClick={() => setActiveTab('permissions')}
          style={{
            padding: '0.75rem 1.25rem',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'permissions' ? '3px solid #f59e0b' : '3px solid transparent',
            color: activeTab === 'permissions' ? '#f59e0b' : '#64748b',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            transition: 'color 0.15s ease, border-color 0.15s ease'
          }}
        >
          <Shield size={16} /> Matriz de Permisos
        </button>

        <button
          onClick={() => setActiveTab('forms')}
          style={{
            padding: '0.75rem 1.25rem',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'forms' ? '3px solid #f59e0b' : '3px solid transparent',
            color: activeTab === 'forms' ? '#f59e0b' : '#64748b',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            transition: 'color 0.15s ease, border-color 0.15s ease'
          }}
        >
          <Wrench size={16} /> Constructor de Formularios
        </button>

        <button
          onClick={() => setActiveTab('dashboards')}
          style={{
            padding: '0.75rem 1.25rem',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'dashboards' ? '3px solid #f59e0b' : '3px solid transparent',
            color: activeTab === 'dashboards' ? '#f59e0b' : '#64748b',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            transition: 'color 0.15s ease, border-color 0.15s ease'
          }}
        >
          <BarChart2 size={16} /> Constructor de Dashboards
        </button>

        <button
          onClick={() => setActiveTab('branding')}
          style={{
            padding: '0.75rem 1.25rem',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'branding' ? '3px solid #f59e0b' : '3px solid transparent',
            color: activeTab === 'branding' ? '#f59e0b' : '#64748b',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            transition: 'color 0.15s ease, border-color 0.15s ease'
          }}
        >
          <Palette size={16} /> Personalización / Branding
        </button>
      </div>

      {/* Active Tab Panel */}
      <div style={{ marginTop: '0.5rem' }}>
        {activeTab === 'users' && <UserManagement />}
        {activeTab === 'divisions' && <DivisionManager />}
        {activeTab === 'permissions' && <PermissionMatrix />}
        {activeTab === 'forms' && <FormTemplatesManager />}
        {activeTab === 'dashboards' && <DashboardTemplatesManager />}
        {activeTab === 'branding' && <BrandingManager />}
      </div>

    </div>
  );
}
