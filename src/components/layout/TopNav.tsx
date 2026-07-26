import React from 'react';
import { authStore } from '@/legacy/store/authStore';
import { isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { Shield } from 'lucide-react';

export function TopNav() {
  const { logout, user } = authStore();

  const handleRoleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (user) {
      authStore.setState({
        user: {
          ...user,
          role: e.target.value as any
        }
      });
      // Broadcast update so all hooks refresh
      window.dispatchEvent(new Event('storage'));
    }
  };

  return (
    <header className="top-nav" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 1.5rem', background: '#111', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
      <div className="logo" style={{ fontWeight: 700, letterSpacing: '0.5px' }}>AMS Platform</div>
      
      <div className="user-controls" style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.85rem' }}>
        
        {/* Development Role Switcher Dropdown (Offline Mode only) */}
        {!isSupabaseConfigured && user && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: 'rgba(255,255,255,0.03)', padding: '0.25rem 0.5rem', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.08)' }}>
            <Shield size={12} color="#60a5fa" />
            <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>Dev Role:</span>
            <select 
              value={user.role} 
              onChange={handleRoleChange}
              style={{ background: 'transparent', border: 'none', color: '#fff', fontSize: '0.8rem', padding: '0.1rem 0.4rem', cursor: 'pointer', outline: 'none' }}
            >
              <option value="owner" style={{ background: '#111' }}>Owner (Admin)</option>
              <option value="coach" style={{ background: '#111' }}>Coach / Staff</option>
              <option value="medical" style={{ background: '#111' }}>Medical</option>
              <option value="nutritionist" style={{ background: '#111' }}>Nutritionist</option>
              <option value="analyst" style={{ background: '#111' }}>Analyst</option>
              <option value="player" style={{ background: '#111' }}>Player</option>
            </select>
          </div>
        )}

        <span style={{ color: '#cbd5e1' }}>{user?.email || 'Guest'}</span>
        {user && <button onClick={logout} className="btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>Logout</button>}
      </div>
    </header>
  );
}
export default TopNav;
