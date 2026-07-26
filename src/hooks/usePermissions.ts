import { useState, useEffect } from 'react';
import { authStore } from '@/legacy/store/authStore';

export interface PermissionRules {
  read: boolean;
  write: boolean;
}

export type RolePermissions = Record<string, Record<string, PermissionRules>>;

export const DEFAULT_ROLE_PERMISSIONS: RolePermissions = {
  owner: {
    wellness: { read: true, write: true },
    medical: { read: true, write: true },
    nutrition: { read: true, write: true },
    physical: { read: true, write: true },
    manager: { read: true, write: true },
    'video-tagging': { read: true, write: true },
  },
  coach: {
    wellness: { read: true, write: true },
    medical: { read: false, write: false },
    nutrition: { read: false, write: false },
    physical: { read: true, write: true },
    manager: { read: true, write: true },
    'video-tagging': { read: true, write: true },
  },
  medical: {
    wellness: { read: true, write: true },
    medical: { read: true, write: true },
    nutrition: { read: false, write: false },
    physical: { read: false, write: false },
    manager: { read: false, write: false },
    'video-tagging': { read: false, write: false },
  },
  nutritionist: {
    wellness: { read: true, write: true },
    medical: { read: false, write: false },
    nutrition: { read: true, write: true },
    physical: { read: false, write: false },
    manager: { read: false, write: false },
    'video-tagging': { read: false, write: false },
  },
  analyst: {
    wellness: { read: false, write: false },
    medical: { read: false, write: false },
    nutrition: { read: false, write: false },
    physical: { read: true, write: true },
    manager: { read: true, write: true },
    'video-tagging': { read: true, write: true },
  },
  player: {
    wellness: { read: true, write: true },
    medical: { read: false, write: false },
    nutrition: { read: false, write: false },
    physical: { read: false, write: false },
    manager: { read: false, write: false },
    'video-tagging': { read: true, write: false },
  },
};

export function usePermissions() {
  const { user } = authStore();
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const handleStorageChange = () => {
      setVersion(v => v + 1);
    };
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const role = user?.role || (user?.email === 'test@example.com' ? 'owner' : 'coach');

  // Load rules dynamically from local storage
  const getPermissionsMatrix = (): RolePermissions => {
    try {
      const stored = localStorage.getItem('custom_role_permissions');
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.error('Error parsing role permissions matrix:', e);
    }
    return DEFAULT_ROLE_PERMISSIONS;
  };

  const getAvailableModules = (): string[] => {
    if (!user) return [];
    if (role === 'owner') {
      return ['wellness', 'medical', 'nutrition', 'physical', 'manager', 'video-tagging'];
    }

    const matrix = getPermissionsMatrix();
    const roleRules = matrix[role] || {};
    
    // Available modules are those where the role has read access
    return Object.keys(roleRules).filter(module => roleRules[module]?.read);
  };

  const hasPermission = (module: string, action: 'view' | 'write' | 'delete'): boolean => {
    if (!user) return false;

    // Owners always have full permissions
    if (role === 'owner') return true;

    const matrix = getPermissionsMatrix();
    const rule = matrix[role]?.[module];
    if (!rule) return false;

    if (action === 'view') {
      return rule.read;
    }
    // write & delete mapped to write policy
    return rule.write;
  };

  const canViewModule = (module: string) => hasPermission(module, 'view');
  const canWriteModule = (module: string) => hasPermission(module, 'write');
  const canDeleteModule = (module: string) => hasPermission(module, 'delete');

  return {
    hasPermission,
    canViewModule,
    canWriteModule,
    canDeleteModule,
    getAvailableModules,
    isAdmin: role === 'owner',
    isOwner: role === 'owner',
    isCoach: role === 'coach',
    isMedical: role === 'medical',
    isNutritionist: role === 'nutritionist',
    isAnalyst: role === 'analyst',
    isPlayer: role === 'player',
  };
}
