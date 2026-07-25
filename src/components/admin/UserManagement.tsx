import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { User, Mail, Shield, Users, Edit2, Check, X, ToggleLeft, ToggleRight, FileSpreadsheet, Calendar, CreditCard } from 'lucide-react';
import { CSVImporterModal } from '@/components/shared/CSVImporterModal';

interface UserProfile {
  id: string;
  name: string;
  lastName: string;
  email: string;
  dob: string;
  dni: string;
  group: 'Grupo 1' | 'Grupo 2' | 'Grupo 3';
  division: string;
  role: 'owner' | 'coach' | 'medical' | 'nutritionist' | 'analyst' | 'player';
  active: boolean;
}

const INITIAL_USERS: UserProfile[] = [
  { id: '1', name: 'Martín', lastName: 'Owner', email: 'owner@champa.com', role: 'owner', division: 'All Divisions', active: true, dob: '1985-04-12', dni: '31444555', group: 'Grupo 1' },
  { id: '2', name: 'Bautista', lastName: 'Coach', email: 'coach@champa.com', role: 'coach', division: 'Rugby Plantel Superior', active: true, dob: '1990-08-20', dni: '35666777', group: 'Grupo 1' },
  { id: '3', name: 'Dr. Juan', lastName: 'Medical', email: 'medical@champa.com', role: 'medical', division: 'All Divisions', active: true, dob: '1980-12-05', dni: '28999888', group: 'Grupo 2' },
  { id: '4', name: 'Tomás', lastName: 'Player', email: 'player@champa.com', role: 'player', division: 'Rugby M19', active: true, dob: '2005-02-15', dni: '45666111', group: 'Grupo 3' },
];

const ROLES = [
  { value: 'owner', label: 'Club Owner (Admin)' },
  { value: 'coach', label: 'Coach / Prepared Trainer' },
  { value: 'medical', label: 'Medical Staff (Kinesiology)' },
  { value: 'nutritionist', label: 'Nutritionist' },
  { value: 'analyst', label: 'Video Analyst' },
  { value: 'player', label: 'Player (Athlete)' },
];

const DIVISIONS = [
  'All Divisions',
  'Rugby Plantel Superior',
  'Rugby M19',
  'Rugby M17',
  'Rugby M15',
  'Hockey Primera',
  'Hockey Quinta',
  'Hockey Sexta',
];

const GROUPS = ['Grupo 1', 'Grupo 2', 'Grupo 3'];

const USER_CSV_FIELDS = [
  { key: 'name', label: 'First Name (Nombre)', type: 'text' as const, required: true },
  { key: 'lastName', label: 'Last Name (Apellido)', type: 'text' as const, required: true },
  { key: 'email', label: 'Email Address', type: 'text' as const, required: true },
  { key: 'dob', label: 'Date of Birth (YYYY-MM-DD)', type: 'date' as const },
  { key: 'dni', label: 'DNI / ID', type: 'text' as const },
  { key: 'group', label: 'Group (Grupo 1/2/3)', type: 'text' as const },
  { key: 'role', label: 'Role (owner/coach/medical/nutritionist/analyst/player)', type: 'text' as const },
  { key: 'division', label: 'Division Scope', type: 'text' as const }
];

export function UserManagement() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);

  // Form State for Add User
  const [newName, setNewName] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDob, setNewDob] = useState('');
  const [newDni, setNewDni] = useState('');
  const [newGroup, setNewGroup] = useState<'Grupo 1' | 'Grupo 2' | 'Grupo 3'>('Grupo 1');
  const [newRole, setNewRole] = useState<'owner' | 'coach' | 'medical' | 'nutritionist' | 'analyst' | 'player'>('coach');
  const [newDivision, setNewDivision] = useState('All Divisions');

  // Edit State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editDob, setEditDob] = useState('');
  const [editDni, setEditDni] = useState('');
  const [editGroup, setEditGroup] = useState<'Grupo 1' | 'Grupo 2' | 'Grupo 3'>('Grupo 1');
  const [editRole, setEditRole] = useState<'owner' | 'coach' | 'medical' | 'nutritionist' | 'analyst' | 'player'>('coach');
  const [editDivision, setEditDivision] = useState('All Divisions');

  // Load from local storage
  useEffect(() => {
    const stored = localStorage.getItem('mock_users_profiles');
    if (stored) {
      setUsers(JSON.parse(stored));
    } else {
      setUsers(INITIAL_USERS);
      localStorage.setItem('mock_users_profiles', JSON.stringify(INITIAL_USERS));
    }
  }, []);

  const saveUsers = (newUsersList: UserProfile[]) => {
    setUsers(newUsersList);
    localStorage.setItem('mock_users_profiles', JSON.stringify(newUsersList));
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newLastName || !newEmail) {
      toast.error('First Name, Last Name, and Email are required');
      return;
    }

    const emailLower = newEmail.toLowerCase().trim();
    if (users.some(u => u.email === emailLower)) {
      toast.error('A user with this email already exists');
      return;
    }

    const newUser: UserProfile = {
      id: `usr-${Date.now()}`,
      name: newName.trim(),
      lastName: newLastName.trim(),
      email: emailLower,
      dob: newDob || '2000-01-01',
      dni: newDni.trim() || 'N/A',
      group: newGroup,
      role: newRole,
      division: newDivision,
      active: true
    };

    const updated = [...users, newUser];
    saveUsers(updated);
    
    // Reset Form
    setNewName('');
    setNewLastName('');
    setNewEmail('');
    setNewDob('');
    setNewDni('');
    setNewGroup('Grupo 1');
    setNewRole('coach');
    setNewDivision('All Divisions');
    setIsAdding(false);
    
    toast.success('User created successfully!');
  };

  const handleEditStart = (userObj: UserProfile) => {
    setEditingId(userObj.id);
    setEditName(userObj.name);
    setEditLastName(userObj.lastName);
    setEditDob(userObj.dob);
    setEditDni(userObj.dni);
    setEditGroup(userObj.group);
    setEditRole(userObj.role);
    setEditDivision(userObj.division);
  };

  const handleEditSave = (id: string) => {
    if (!editName.trim() || !editLastName.trim()) {
      toast.error('First Name and Last Name cannot be empty');
      return;
    }

    const updated = users.map(u => {
      if (u.id === id) {
        return {
          ...u,
          name: editName.trim(),
          lastName: editLastName.trim(),
          dob: editDob,
          dni: editDni,
          group: editGroup,
          role: editRole,
          division: editDivision
        };
      }
      return u;
    });

    saveUsers(updated);
    setEditingId(null);
    toast.success('User profile updated');
  };

  const handleToggleActive = (id: string) => {
    const updated = users.map(u => {
      if (u.id === id) {
        const nextState = !u.active;
        toast.info(nextState ? `User activated` : `User deactivated`);
        return { ...u, active: nextState };
      }
      return u;
    });
    saveUsers(updated);
  };

  const handleCSVImport = async (rows: any[]) => {
    const newUsers = rows.map((row, idx) => {
      // Validate role
      let role = row.role?.toLowerCase().trim() || 'player';
      if (!['owner', 'coach', 'medical', 'nutritionist', 'analyst', 'player'].includes(role)) {
        role = 'player';
      }
      // Validate group
      let group: 'Grupo 1' | 'Grupo 2' | 'Grupo 3' = 'Grupo 1';
      if (['grupo 1', 'grupo 2', 'grupo 3', 'group 1', 'group 2', 'group 3', '1', '2', '3'].includes(row.group?.toLowerCase().trim())) {
        const gVal = row.group.trim().slice(-1);
        if (gVal === '1') group = 'Grupo 1';
        else if (gVal === '2') group = 'Grupo 2';
        else if (gVal === '3') group = 'Grupo 3';
      }

      return {
        id: `usr-csv-${Date.now()}-${idx}`,
        name: row.name || 'Unknown',
        lastName: row.lastName || '',
        email: row.email?.toLowerCase().trim() || `user-${idx}@example.com`,
        dob: row.dob || '2000-01-01',
        dni: row.dni || 'N/A',
        group: group,
        role: role as any,
        division: row.division || 'All Divisions',
        active: true
      };
    });

    const updated = [...users, ...newUsers];
    saveUsers(updated);
  };

  const filteredUsers = users.filter(u => {
    const term = search.toLowerCase();
    const fullName = `${u.name} ${u.lastName}`.toLowerCase();
    return (
      fullName.includes(term) ||
      u.email.toLowerCase().includes(term) ||
      u.dni.includes(term) ||
      u.role.toLowerCase().includes(term) ||
      u.division.toLowerCase().includes(term)
    );
  });

  return (
    <div className="user-management card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {/* Header and Add Button */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.75rem' }}>
        <h3 style={{ margin: 0, display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          <Users size={20} color="#60a5fa" /> Club Directory & Staff ({filteredUsers.length})
        </h3>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button 
            type="button" 
            onClick={() => setIsImportOpen(true)} 
            className="btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.85rem', padding: '0.4rem 0.8rem' }}
          >
            <FileSpreadsheet size={16} color="#10b981" /> Import CSV
          </button>
          <button className="btn-primary" onClick={() => setIsAdding(!isAdding)}>
            {isAdding ? 'Cancel' : '+ Add User'}
          </button>
        </div>
      </div>

      {/* Invite User Form Panel */}
      {isAdding && (
        <form onSubmit={handleCreateUser} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '8px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h4 style={{ margin: 0, fontSize: '0.9rem', color: '#60a5fa' }}>Register New User Profile</h4>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div className="field">
              <label>First Name (Nombre) *</label>
              <input 
                type="text" 
                placeholder="e.g. Santiago" 
                value={newName} 
                onChange={e => setNewName(e.target.value)} 
                required 
              />
            </div>
            <div className="field">
              <label>Last Name (Apellido) *</label>
              <input 
                type="text" 
                placeholder="e.g. Ortiz" 
                value={newLastName} 
                onChange={e => setNewLastName(e.target.value)} 
                required 
              />
            </div>
            <div className="field">
              <label>Email Address *</label>
              <input 
                type="email" 
                placeholder="e.g. santiago@club.com" 
                value={newEmail} 
                onChange={e => setNewEmail(e.target.value)} 
                required 
              />
            </div>
            <div className="field">
              <label>Date of Birth (Nacimiento)</label>
              <input 
                type="date" 
                value={newDob} 
                onChange={e => setNewDob(e.target.value)} 
              />
            </div>
            <div className="field">
              <label>DNI / ID Card</label>
              <input 
                type="text" 
                placeholder="e.g. 42333444" 
                value={newDni} 
                onChange={e => setNewDni(e.target.value)} 
              />
            </div>
            <div className="field">
              <label>Group Designation</label>
              <select value={newGroup} onChange={e => setNewGroup(e.target.value as any)}>
                {GROUPS.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>System Role / Permissions</label>
              <select value={newRole} onChange={e => setNewRole(e.target.value as any)}>
                {ROLES.map(r => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Division Assignment</label>
              <select value={newDivision} onChange={e => setNewDivision(e.target.value)}>
                {DIVISIONS.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
            <button type="submit" className="btn-primary" style={{ backgroundColor: '#3b82f6' }}>Save Profile</button>
          </div>
        </form>
      )}

      {/* Search Input Filter */}
      <div className="field" style={{ margin: 0 }}>
        <input 
          type="text" 
          placeholder="Search by name, email, DNI, role, or division..." 
          value={search} 
          onChange={e => setSearch(e.target.value)} 
          style={{ width: '100%', boxSizing: 'border-box' }}
        />
      </div>

      {/* Directory Table Grid */}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
          <thead>
            <tr style={{ color: '#94a3b8', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
              <th style={{ padding: '0.75rem 0.5rem' }}>Name (First & Last)</th>
              <th style={{ padding: '0.75rem 0.5rem' }}>Email</th>
              <th style={{ padding: '0.75rem 0.5rem' }}>Nacimiento</th>
              <th style={{ padding: '0.75rem 0.5rem' }}>DNI</th>
              <th style={{ padding: '0.75rem 0.5rem' }}>Group</th>
              <th style={{ padding: '0.75rem 0.5rem' }}>Role</th>
              <th style={{ padding: '0.75rem 0.5rem' }}>Division</th>
              <th style={{ padding: '0.75rem 0.5rem', textAlign: 'center' }}>Status</th>
              <th style={{ padding: '0.75rem 0.5rem', textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map(u => {
              const isEditing = editingId === u.id;
              return (
                <tr key={u.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', opacity: u.active ? 1 : 0.45 }}>
                  
                  {/* Name cell */}
                  <td style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}>
                    {isEditing ? (
                      <div style={{ display: 'flex', gap: '0.25rem' }}>
                        <input 
                          type="text" 
                          value={editName} 
                          onChange={e => setEditName(e.target.value)} 
                          style={{ padding: '0.25rem 0.4rem', fontSize: '0.8rem', width: '90px' }} 
                        />
                        <input 
                          type="text" 
                          value={editLastName} 
                          onChange={e => setEditLastName(e.target.value)} 
                          style={{ padding: '0.25rem 0.4rem', fontSize: '0.8rem', width: '90px' }} 
                        />
                      </div>
                    ) : (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <User size={14} style={{ opacity: 0.5 }} /> {u.name} {u.lastName}
                      </span>
                    )}
                  </td>

                  {/* Email cell */}
                  <td style={{ padding: '0.75rem 0.5rem', color: '#94a3b8' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <Mail size={14} style={{ opacity: 0.4 }} /> {u.email}
                    </span>
                  </td>

                  {/* DOB cell */}
                  <td style={{ padding: '0.75rem 0.5rem' }}>
                    {isEditing ? (
                      <input 
                        type="date" 
                        value={editDob} 
                        onChange={e => setEditDob(e.target.value)} 
                        style={{ padding: '0.25rem 0.4rem', fontSize: '0.8rem' }}
                      />
                    ) : (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#cbd5e1' }}>
                        <Calendar size={13} style={{ opacity: 0.5 }} /> {u.dob || 'N/A'}
                      </span>
                    )}
                  </td>

                  {/* DNI cell */}
                  <td style={{ padding: '0.75rem 0.5rem' }}>
                    {isEditing ? (
                      <input 
                        type="text" 
                        value={editDni} 
                        onChange={e => setEditDni(e.target.value)} 
                        style={{ padding: '0.25rem 0.4rem', fontSize: '0.8rem', width: '80px' }}
                      />
                    ) : (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#cbd5e1' }}>
                        <CreditCard size={13} style={{ opacity: 0.5 }} /> {u.dni || 'N/A'}
                      </span>
                    )}
                  </td>

                  {/* Group cell */}
                  <td style={{ padding: '0.75rem 0.5rem' }}>
                    {isEditing ? (
                      <select 
                        value={editGroup} 
                        onChange={e => setEditGroup(e.target.value as any)}
                        style={{ padding: '0.25rem 0.4rem', fontSize: '0.8rem' }}
                      >
                        {GROUPS.map(g => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="badge" style={{ backgroundColor: 'rgba(255,255,255,0.05)', padding: '0.2rem 0.4rem', borderRadius: '4px' }}>
                        {u.group}
                      </span>
                    )}
                  </td>

                  {/* Role cell */}
                  <td style={{ padding: '0.75rem 0.5rem' }}>
                    {isEditing ? (
                      <select 
                        value={editRole} 
                        onChange={e => setEditRole(e.target.value as any)}
                        style={{ padding: '0.25rem 0.4rem', fontSize: '0.8rem' }}
                      >
                        {ROLES.map(r => (
                          <option key={r.value} value={r.value}>{r.value.toUpperCase()}</option>
                        ))}
                      </select>
                    ) : (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', fontWeight: 600, color: u.role === 'owner' ? '#f87171' : '#60a5fa' }}>
                        <Shield size={12} style={{ opacity: 0.7 }} /> {u.role.toUpperCase()}
                      </span>
                    )}
                  </td>

                  {/* Division cell */}
                  <td style={{ padding: '0.75rem 0.5rem', color: '#cbd5e1' }}>
                    {isEditing ? (
                      <select 
                        value={editDivision} 
                        onChange={e => setEditDivision(e.target.value)}
                        style={{ padding: '0.25rem 0.4rem', fontSize: '0.8rem' }}
                      >
                        {DIVISIONS.map(d => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    ) : (
                      <span>{u.division}</span>
                    )}
                  </td>

                  {/* Active Toggle cell */}
                  <td style={{ padding: '0.75rem 0.5rem', textAlign: 'center' }}>
                    <button 
                      onClick={() => handleToggleActive(u.id)}
                      style={{ background: 'transparent', border: 'none', cursor: 'pointer', display: 'inline-flex', alignSelf: 'center' }}
                    >
                      {u.active ? (
                        <ToggleRight size={26} color="#10b981" />
                      ) : (
                        <ToggleLeft size={26} color="#64748b" />
                      )}
                    </button>
                  </td>

                  {/* Edit/Save Actions cell */}
                  <td style={{ padding: '0.75rem 0.5rem', textAlign: 'right' }}>
                    {isEditing ? (
                      <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                        <button 
                          onClick={() => handleEditSave(u.id)} 
                          className="btn-primary" 
                          style={{ padding: '0.25rem 0.5rem', backgroundColor: '#10b981', display: 'flex', alignItems: 'center' }}
                        >
                          <Check size={14} />
                        </button>
                        <button 
                          onClick={() => setEditingId(null)} 
                          className="btn-secondary" 
                          style={{ padding: '0.25rem 0.5rem', display: 'flex', alignItems: 'center' }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <button 
                        onClick={() => handleEditStart(u)} 
                        className="btn-secondary" 
                        style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                      >
                        <Edit2 size={12} /> Edit
                      </button>
                    )}
                  </td>

                </tr>
              );
            })}
            {filteredUsers.length === 0 && (
              <tr>
                <td colSpan={9} style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontStyle: 'italic' }}>
                  No matches found for "{search}"
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <CSVImporterModal 
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        fields={USER_CSV_FIELDS}
        title="Club Users Roster"
        onImport={handleCSVImport}
        skipAthleteMapping={true}
      />

    </div>
  );
}
