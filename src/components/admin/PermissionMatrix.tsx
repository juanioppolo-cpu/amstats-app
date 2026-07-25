import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { ShieldCheck, Save, RefreshCw } from 'lucide-react';
import { DEFAULT_ROLE_PERMISSIONS } from '@/hooks/usePermissions';
import type { RolePermissions } from '@/hooks/usePermissions';

const MODULES = [
  { value: 'wellness', label: 'Wellness' },
  { value: 'medical', label: 'Medical' },
  { value: 'nutrition', label: 'Nutrition' },
  { value: 'physical', label: 'Gym Strength' },
  { value: 'manager', label: 'Field/Attendance' },
  { value: 'video-tagging', label: 'Video Tagging' }
];

const ROLES = [
  { value: 'coach', label: 'Coach / Staff' },
  { value: 'medical', label: 'Medical Staff' },
  { value: 'nutritionist', label: 'Nutritionist' },
  { value: 'analyst', label: 'Video Analyst' },
  { value: 'player', label: 'Player (Athlete)' },
];

export function PermissionMatrix() {
  const [permissions, setPermissions] = useState<RolePermissions>({});

  // Load configuration from local storage on mount
  useEffect(() => {
    const stored = localStorage.getItem('custom_role_permissions');
    if (stored) {
      setPermissions(JSON.parse(stored));
    } else {
      setPermissions(DEFAULT_ROLE_PERMISSIONS);
      localStorage.setItem('custom_role_permissions', JSON.stringify(DEFAULT_ROLE_PERMISSIONS));
    }
  }, []);

  const handleToggle = (role: string, module: string, action: 'read' | 'write') => {
    setPermissions(prev => {
      const rolePerms = prev[role] || {};
      const modPerms = rolePerms[module] || { read: false, write: false };
      
      const updatedModPerms = {
        ...modPerms,
        [action]: !modPerms[action]
      };

      // Guard logic: if write is checked, read must also be checked
      if (action === 'write' && updatedModPerms.write) {
        updatedModPerms.read = true;
      }
      
      // Guard logic: if read is unchecked, write must also be unchecked
      if (action === 'read' && !updatedModPerms.read) {
        updatedModPerms.write = false;
      }

      const updated = {
        ...prev,
        [role]: {
          ...rolePerms,
          [module]: updatedModPerms
        }
      };

      return updated;
    });
  };

  const handleSave = () => {
    localStorage.setItem('custom_role_permissions', JSON.stringify(permissions));
    toast.success('Permissions access matrix saved successfully!');
    
    // Broadcast storage event so other hooks reload rules
    window.dispatchEvent(new Event('storage'));
  };

  const handleReset = () => {
    if (window.confirm('Are you sure you want to reset all permissions to system defaults?')) {
      setPermissions(DEFAULT_ROLE_PERMISSIONS);
      localStorage.setItem('custom_role_permissions', JSON.stringify(DEFAULT_ROLE_PERMISSIONS));
      toast.success('Permissions reset to defaults');
      window.dispatchEvent(new Event('storage'));
    }
  };

  return (
    <div className="permission-matrix card mt-4" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {/* Header and buttons */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.75rem' }}>
        <h3 style={{ margin: 0, display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          <ShieldCheck size={20} color="#10b981" /> Role Based Access Control (RBAC) Matrix
        </h3>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn-secondary" onClick={handleReset} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <RefreshCw size={14} /> Reset Defaults
          </button>
          <button className="btn-primary" onClick={handleSave} style={{ backgroundColor: '#10b981', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <Save size={14} /> Save Access Rules
          </button>
        </div>
      </div>

      <p style={{ color: '#94a3b8', fontSize: '0.85rem', margin: 0 }}>
        Configure read and write scopes for each role. Note: Club Owners (admin role) always retain full system-wide permissions and are not restricted.
      </p>

      {/* Access Grid Table */}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center', fontSize: '0.85rem' }}>
          <thead>
            {/* Top row headers */}
            <tr style={{ color: '#94a3b8', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
              <th style={{ padding: '0.75rem 0.5rem', textAlign: 'left', minWidth: '150px' }}>Role</th>
              {MODULES.map(m => (
                <th key={m.value} colSpan={2} style={{ padding: '0.75rem 0.5rem', borderLeft: '1px solid rgba(255,255,255,0.05)' }}>
                  {m.label}
                </th>
              ))}
            </tr>
            {/* Action columns subheaders */}
            <tr style={{ color: '#64748b', fontSize: '0.75rem', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
              <th style={{ padding: '0.25rem 0.5rem' }}></th>
              {MODULES.map(m => (
                <React.Fragment key={`${m.value}-sub`}>
                  <th style={{ padding: '0.25rem 0.25rem', borderLeft: '1px solid rgba(255,255,255,0.05)', fontWeight: 500 }}>Read</th>
                  <th style={{ padding: '0.25rem 0.25rem', fontWeight: 500 }}>Write</th>
                </React.Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROLES.map(role => {
              const roleRules = permissions[role.value] || {};
              return (
                <tr key={role.value} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                  {/* Role Name */}
                  <td style={{ padding: '0.75rem 0.5rem', fontWeight: 600, textAlign: 'left' }}>
                    {role.label}
                  </td>
                  
                  {/* Module Checkbox columns */}
                  {MODULES.map(m => {
                    const rule = roleRules[m.value] || { read: false, write: false };
                    return (
                      <React.Fragment key={`${role.value}-${m.value}`}>
                        {/* Read Checkbox */}
                        <td style={{ padding: '0.75rem 0.25rem', borderLeft: '1px solid rgba(255,255,255,0.05)' }}>
                          <input 
                            type="checkbox"
                            checked={rule.read}
                            onChange={() => handleToggle(role.value, m.value, 'read')}
                            style={{ cursor: 'pointer', transform: 'scale(1.1)' }}
                          />
                        </td>
                        {/* Write Checkbox */}
                        <td style={{ padding: '0.75rem 0.25rem' }}>
                          <input 
                            type="checkbox"
                            checked={rule.write}
                            onChange={() => handleToggle(role.value, m.value, 'write')}
                            style={{ cursor: 'pointer', transform: 'scale(1.1)' }}
                          />
                        </td>
                      </React.Fragment>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

    </div>
  );
}
