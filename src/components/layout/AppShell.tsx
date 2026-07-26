import { useState, useEffect, useMemo } from 'react';
import { Outlet, Navigate, useNavigate, useLocation } from 'react-router';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { DEFAULT_MOCK_TEMPLATES } from '@/components/forms/mockTemplates';
import type { FormTemplate, FormResponse } from '@/components/forms/types';
import { DEFAULT_BG_IMAGE } from '@/components/admin/BrandingManager';
import { authStore } from '@/legacy/store/authStore';
import { toast } from 'sonner';
import {
  Search,
  Star,
  User,
  FileText,
  ChevronRight,
  ChevronDown,
  Plus,
  Layers,
  Shield,
  Menu,
  ChevronLeft,
  ChevronRight as ChevronRightIcon,
  X
} from 'lucide-react';

export function AppShell() {
  const { isAuthenticated, logout, user } = authStore();
  const navigate = useNavigate();
  const location = useLocation();

  // Organization branding & Active Division
  const [bgImage, setBgImage] = useState(DEFAULT_BG_IMAGE);
  const [logoImage, setLogoImage] = useState<string | null>(null);
  const [activeDivision, setActiveDivision] = useState('Plantel Superior');

  // Datasets
  const [templates, setTemplates] = useState<FormTemplate[]>([]);
  const [athletes, setAthletes] = useState<any[]>([]);
  const [responses, setResponses] = useState<FormResponse[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);

  // Search & Selection (initialized to empty string: no athlete pre-selected by default)
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');
  
  // Sidebar Collapse state
  const [leftSidebarCollapsed, setLeftSidebarCollapsed] = useState(false);
  
  // UI states
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!isAuthenticated) return;

    // 1. Load background branding
    const loadBranding = () => {
      let storedBranding = localStorage.getItem('mock_organization_branding');
      
      // Auto-heal old deleted Unsplash background URL
      if (storedBranding && storedBranding.includes('photo-1508098682722-e99c43a406b2')) {
        localStorage.setItem('mock_organization_branding', DEFAULT_BG_IMAGE);
        storedBranding = DEFAULT_BG_IMAGE;
      }

      const isValidBg = storedBranding && 
                        storedBranding !== 'null' && 
                        storedBranding !== 'undefined' && 
                        storedBranding !== 'none' && 
                        storedBranding.trim() !== '';
      setBgImage(isValidBg ? (storedBranding as string) : DEFAULT_BG_IMAGE);
      const storedLogo = localStorage.getItem('mock_organization_logo');
      setLogoImage(storedLogo && storedLogo !== 'null' && storedLogo !== 'undefined' && storedLogo.trim() !== '' ? storedLogo : null);
    };
    loadBranding();

    window.addEventListener('storage', loadBranding);

    // 2. Load templates
    const storedTpls = localStorage.getItem('mock_form_templates');
    const tpls: FormTemplate[] = storedTpls ? JSON.parse(storedTpls) : DEFAULT_MOCK_TEMPLATES;
    setTemplates(tpls);

    // 3. Load favorites
    const storedFavs = localStorage.getItem('mock_favorite_templates');
    if (storedFavs) {
      setFavorites(JSON.parse(storedFavs));
    } else {
      const defaults = ['wellness-template-id', 'rpe-template-id'];
      localStorage.setItem('mock_favorite_templates', JSON.stringify(defaults));
      setFavorites(defaults);
    }

    // 4. Load athletes
    const loadAthletes = async () => {
      if (!isSupabaseConfigured) {
        const mockPlayers = [
          { id: '55555555-1111-1111-1111-111111111111', full_name: 'John Doe', sport: 'rugby', position: 'Apertura', birth_date: '1995-04-12', weight: 88, height: 182 },
          { id: '66666666-1111-1111-1111-111111111111', full_name: 'Jane Smith', sport: 'hockey', position: 'Delantera', birth_date: '1998-09-24', weight: 64, height: 168 },
          { id: '77777777-1111-1111-1111-111111111111', full_name: 'Santiago Gomez', sport: 'rugby', position: 'Pilar', birth_date: '1992-11-03', weight: 110, height: 185 },
          { id: '88888888-1111-1111-1111-111111111111', full_name: 'Delfina Ortiz', sport: 'hockey', position: 'Volante', birth_date: '2001-02-14', weight: 58, height: 165 }
        ];
        setAthletes(mockPlayers);
      } else {
        const { data } = await supabase.from('players').select('*');
        if (data && data.length > 0) {
          setAthletes(data);
        }
      }
    };
    loadAthletes();

    // 5. Load Responses
    const loadResponses = () => {
      const storedResps = localStorage.getItem('mock_form_responses');
      if (storedResps) {
        setResponses(JSON.parse(storedResps));
      }
    };
    loadResponses();

    window.addEventListener('storage', loadResponses);

    return () => {
      window.removeEventListener('storage', loadBranding);
      window.removeEventListener('storage', loadResponses);
    };
  }, [isAuthenticated]);

  // Filter athletes by search query
  const filteredAthletes = useMemo(() => {
    return athletes.filter(a => a.full_name.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [athletes, searchQuery]);

  const selectedAthlete = useMemo(() => {
    return athletes.find(a => a.id === selectedPlayerId);
  }, [athletes, selectedPlayerId]);

  // Compute athlete's responses count per template
  const playerResponsesGrouped = useMemo(() => {
    if (!selectedPlayerId) return {};
    const group: Record<string, FormResponse[]> = {};
    responses
      .filter(r => r.player_id === selectedPlayerId)
      .forEach(r => {
        if (!group[r.template_id]) group[r.template_id] = [];
        group[r.template_id].push(r);
      });
    return group;
  }, [responses, selectedPlayerId]);

  // Toggle favorite
  const toggleFavorite = (tid: string) => {
    setFavorites(prev => {
      const updated = prev.includes(tid) ? prev.filter(id => id !== tid) : [...prev, tid];
      localStorage.setItem('mock_favorite_templates', JSON.stringify(updated));
      toast.success(prev.includes(tid) ? 'Quitado de favoritos' : 'Añadido a favoritos');
      return updated;
    });
  };

  const getAge = (dobString?: string) => {
    if (!dobString) return 'N/A';
    const dob = new Date(dobString);
    const diff = Date.now() - dob.getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24 * 365.25));
  };

  const toggleCategoryExpand = (tid: string) => {
    setExpandedCategories(prev => ({ ...prev, [tid]: !prev[tid] }));
  };

  const handleRoleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (user) {
      authStore.setState({
        user: { ...user, role: e.target.value as any }
      });
      window.dispatchEvent(new Event('storage'));
    }
  };

  const handleSelectAthlete = (id: string) => {
    // Toggles selection (if clicked again, deselects and hides right bar)
    setSelectedPlayerId(prev => (prev === id ? '' : id));
  };

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const contextValue = {
    selectedPlayerId,
    setSelectedPlayerId,
    activeDivision,
    setActiveDivision,
    athletes,
    templates,
    responses,
    favorites,
    toggleFavorite,
    bgImage
  };

  // Determine grid template columns based on left & right visibility
  const hasSelectedAthlete = !!selectedAthlete;
  const gridTemplateColumns = useMemo(() => {
    if (leftSidebarCollapsed) {
      return hasSelectedAthlete ? '1fr 300px' : '1fr';
    }
    return hasSelectedAthlete ? '320px 1fr 300px' : '320px 1fr';
  }, [leftSidebarCollapsed, hasSelectedAthlete]);

  return (
    <div style={{ position: 'relative', minHeight: '100vh', boxSizing: 'border-box' }}>
      
      {/* FULL-SCREEN BACKGROUND IMAGE (behind everything except top bar) */}
      <div style={{
        position: 'fixed',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundImage: `url(${bgImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        zIndex: 0,
      }} />
      {/* Dark overlay on top of background image */}
      <div style={{
        position: 'fixed',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(3, 7, 18, 0.72)',
        backdropFilter: 'blur(2px)',
        zIndex: 1,
      }} />

      {/* APP CONTENT (floats above background) */}
      <div style={{ position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '1rem', minHeight: '100vh', boxSizing: 'border-box' }}>
      
      {/* 1. Main Header: Branding & Controls */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '0.65rem 1.5rem', backgroundColor: 'rgba(30,41,59,0.3)',
        border: '1px solid rgba(255,255,255,0.05)', borderRadius: '12px', backdropFilter: 'blur(10px)',
        zIndex: 2
      }}>
        
        {/* Left: Menu trigger & Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          
          {/* Menu Drawer Toggle Button */}
          <button
            onClick={() => setLeftSidebarCollapsed(prev => !prev)}
            className="btn-secondary"
            style={{
              padding: '0.4rem 0.6rem', display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: '1px solid rgba(255,255,255,0.08)', backgroundColor: 'rgba(255,255,255,0.02)'
            }}
            title={leftSidebarCollapsed ? "Mostrar Roster/Historial" : "Ocultar Roster/Historial"}
          >
            <Menu size={16} color={leftSidebarCollapsed ? '#64748b' : '#f59e0b'} />
          </button>

          {/* Logo Brand area */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', cursor: 'pointer' }} onClick={() => navigate('/')}>
            {logoImage ? (
              <img 
                src={logoImage} 
                style={{ width: '32px', height: '32px', borderRadius: '6px', objectFit: 'cover', border: '1px solid rgba(255,255,255,0.1)' }} 
                alt="Club Shield" 
              />
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px' }}>
                <svg width="32" height="32" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M50 5L15 20V50C15 72.5 50 95 50 95C50 95 85 72.5 85 50V20L50 5Z" fill="#f59e0b" fillOpacity="0.15" stroke="#f59e0b" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M50 25L70 40H30L50 25Z" fill="#f59e0b" />
                  <rect x="44" y="45" width="12" height="28" rx="2" fill="#f59e0b" />
                </svg>
              </div>
            )}
            <span style={{ fontWeight: 900, fontSize: '1.25rem', letterSpacing: '0.5px', background: 'linear-gradient(to right, #ffffff, #cbd5e1)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>AMStats</span>
          </div>
        </div>

        {/* Right: Active division selector & role switches & Logout */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          
          {/* Dev role switch */}
          {!isSupabaseConfigured && user && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: 'rgba(255,255,255,0.03)', padding: '0.25rem 0.5rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.08)' }}>
              <Shield size={12} color="#f59e0b" />
              <select 
                value={user.role} 
                onChange={handleRoleChange}
                style={{ background: 'transparent', border: 'none', color: '#fff', fontSize: '0.75rem', padding: '0.1rem 0.4rem', cursor: 'pointer', outline: 'none', fontWeight: 700 }}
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

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>División Activa:</span>
            <select
              value={activeDivision}
              onChange={e => {
                setActiveDivision(e.target.value);
                toast.info(`Cambiado a división: ${e.target.value}`);
              }}
              style={{
                padding: '0.35rem 1rem', fontSize: '0.8rem', fontWeight: 700,
                backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
                color: '#f59e0b', cursor: 'pointer', borderRadius: '8px'
              }}
            >
              <option value="Plantel Superior">Plantel Superior</option>
              <option value="Pre-Intermedia">Pre-Intermedia</option>
              <option value="Juveniles M19">Juveniles M19</option>
              <option value="M17 Hockey">M17 Hockey</option>
            </select>
          </div>

          <button onClick={logout} className="btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', fontWeight: 700 }}>Salir</button>
        </div>

      </div>

      {/* 2. Segmented, Professional Sub-navigation Bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.25rem',
        padding: '0.3rem',
        backgroundColor: 'rgba(3, 7, 18, 0.65)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(255,255,255,0.06)',
        borderRadius: '8px',
        zIndex: 1,
        overflowX: 'auto',
        whiteSpace: 'nowrap',
        marginBottom: '0.5rem'
      }}>
        {(() => {
          const navItems = [
            { label: 'Inicio', path: '/', match: (p: string) => p === '/' },
            { label: 'Calendario', path: '/calendar', match: (p: string) => p === '/calendar' },
            { label: 'Carga de Datos', path: '/data-entry', match: (p: string) => p.startsWith('/data-entry') },
            { label: 'Dashboards', path: '/dashboards', match: (p: string) => p.startsWith('/dashboards') },
            { label: 'Análisis de Video', path: '/video-tagging', match: (p: string) => p === '/video-tagging' },
            { label: 'Informes', path: '/reports', match: (p: string) => p === '/reports' },
            { label: 'Ajustes Club', path: '/admin', match: (p: string) => p === '/admin' }
          ];

          return navItems.map(item => {
            const isActive = item.match(location.pathname);
            return (
              <button
                key={item.label}
                onClick={() => navigate(item.path)}
                style={{
                  flex: 1,
                  border: 'none',
                  borderRadius: '6px',
                  padding: '0.45rem 1rem',
                  fontSize: '0.78rem',
                  fontWeight: isActive ? 800 : 600,
                  backgroundColor: isActive ? '#f59e0b' : 'transparent',
                  color: isActive ? '#000000' : '#94a3b8',
                  boxShadow: isActive ? '0 2px 8px rgba(245,158,11,0.25)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.18s cubic-bezier(0.4, 0, 0.2, 1)',
                  textAlign: 'center' as const
                }}
                onMouseEnter={e => {
                  if (!isActive) {
                    e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.04)';
                    e.currentTarget.style.color = '#ffffff';
                  }
                }}
                onMouseLeave={e => {
                  if (!isActive) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                    e.currentTarget.style.color = '#94a3b8';
                  }
                }}
              >
                {item.label}
              </button>
            );
          });
        })()}
      </div>

      {/* 3-Column main layout grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: gridTemplateColumns,
        gap: '1.5rem',
        flex: 1,
        position: 'relative',
        zIndex: 10,
        transition: 'grid-template-columns 0.25s cubic-bezier(0.4, 0, 0.2, 1)'
      }}>
        
        {/* Column 1: Sidebar (Players listing & History collapsed logs) */}
        {!leftSidebarCollapsed && (
          <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', height: '78vh', overflowY: 'auto', position: 'relative' }}>
            
            {/* Collapse Icon */}
            <button
              onClick={() => setLeftSidebarCollapsed(true)}
              style={{
                position: 'absolute', top: '1.1rem', right: '1rem', background: 'none', border: 'none',
                color: '#64748b', cursor: 'pointer', display: 'flex', alignItems: 'center'
              }}
              title="Colapsar"
            >
              <ChevronLeft size={16} />
            </button>

            {/* Search Athlete */}
            <div className="field" style={{ position: 'relative', marginRight: '1rem' }}>
              <label style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.35rem', display: 'block' }}>
                🔍 Buscar Jugador
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Search size={14} style={{ position: 'absolute', left: '0.75rem', color: '#64748b' }} />
                <input
                  type="text"
                  placeholder="Nombre de atleta..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  style={{ paddingLeft: '2.2rem', width: '100%', fontSize: '0.82rem' }}
                />
              </div>
            </div>

            {/* Athletes List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Roster ({filteredAthletes.length})</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', maxHeight: '180px', overflowY: 'auto', paddingRight: '0.2rem' }}>
                {filteredAthletes.map(a => {
                  const isSel = a.id === selectedPlayerId;
                  return (
                    <div
                      key={a.id}
                      onClick={() => handleSelectAthlete(a.id)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '0.5rem',
                        padding: '0.5rem 0.75rem', borderRadius: '8px',
                        backgroundColor: isSel ? 'rgba(245,158,11,0.08)' : 'rgba(255,255,255,0.01)',
                        border: isSel ? '1px solid rgba(245,158,11,0.2)' : '1px solid rgba(255,255,255,0.03)',
                        cursor: 'pointer', transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{
                        width: '28px', height: '28px', borderRadius: '50%',
                        backgroundColor: 'rgba(255,255,255,0.04)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: isSel ? '#f59e0b' : '#64748b'
                      }}>
                        <User size={13} />
                      </div>
                      <span style={{ fontSize: '0.8rem', fontWeight: isSel ? 700 : 500, color: isSel ? '#f59e0b' : '#cbd5e1' }}>
                        {a.full_name}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Collapsible logs per template */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '1rem' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Historial del Jugador</span>
              
              {selectedAthlete ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {templates.map(t => {
                    const items = playerResponsesGrouped[t.id] || [];
                    const isExp = !!expandedCategories[t.id];

                    return (
                      <div key={t.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <div
                          onClick={() => toggleCategoryExpand(t.id)}
                          style={{
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            padding: '0.45rem 0.6rem', borderRadius: '6px',
                            backgroundColor: 'rgba(255,255,255,0.02)', cursor: 'pointer', fontSize: '0.75rem'
                          }}
                        >
                          <span style={{ fontWeight: 700, color: '#e2e8f0' }}>{t.name} ({items.length})</span>
                          {isExp ? <ChevronDown size={12} color="#64748b" /> : <ChevronRight size={12} color="#64748b" />}
                        </div>

                        {isExp && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', paddingLeft: '0.5rem', borderLeft: '1px solid rgba(255,255,255,0.05)' }}>
                            {items.map(resp => (
                              <div
                                key={resp.id}
                                style={{
                                  padding: '0.35rem', borderRadius: '4px',
                                  backgroundColor: 'rgba(0,0,0,0.15)', fontSize: '0.7rem'
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', marginBottom: '0.15rem' }}>
                                  <span>{new Date(resp.timestamp).toLocaleDateString()}</span>
                                  <span style={{ color: '#818cf8', fontWeight: 600 }}>v{resp.template_version}</span>
                                </div>
                                <span style={{ color: '#cbd5e1', wordBreak: 'break-all' }}>
                                  {Object.keys(resp.values)
                                    .slice(0, 3)
                                    .map(k => `${k}: ${resp.values[k]}`)
                                    .join(' | ')}
                                </span>
                              </div>
                            ))}
                            {items.length === 0 && (
                              <span style={{ fontSize: '0.7rem', color: '#64748b', fontStyle: 'italic', padding: '0.25rem' }}>
                                Sin registros cargados.
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <span style={{ fontSize: '0.75rem', color: '#64748b', fontStyle: 'italic' }}>Elegí un jugador arriba</span>
              )}
            </div>

          </div>
        )}

        {/* Column 2: Central Content Canvas (transparent — background image is now fullscreen behind) */}
        <div style={{
          position: 'relative',
          borderRadius: '16px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          border: '1px solid rgba(255,255,255,0.06)',
          height: '78vh',
          backgroundColor: 'rgba(3, 7, 18, 0.25)',
          backdropFilter: 'blur(8px)',
        }}>

          {/* Inner Content Outlet */}
          <div style={{ zIndex: 5, padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', height: '100%', overflowY: 'auto' }}>
            <Outlet context={contextValue} />
          </div>

        </div>

        {/* Column 3: Active Player Details passport card (Conditional: only shows if selectedAthlete exists) */}
        {selectedAthlete && (
          <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', height: '78vh', overflowY: 'auto', position: 'relative' }}>
            
            {/* Close Button to deselect athlete and collapse panel */}
            <button
              onClick={() => setSelectedPlayerId('')}
              style={{
                position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none',
                color: '#fca5a5', cursor: 'pointer', display: 'flex', alignItems: 'center'
              }}
              title="Cerrar Ficha"
            >
              <X size={15} />
            </button>

            {/* Profile card */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '1.25rem' }}>
              <div style={{
                width: '64px', height: '64px', borderRadius: '50%',
                backgroundColor: 'rgba(245,158,11,0.06)', border: '2px solid rgba(245,158,11,0.15)',
                display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center',
                color: '#f59e0b'
              }}>
                <User size={30} />
              </div>
              <div style={{ textAlign: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>{selectedAthlete.full_name}</h3>
                <span style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'capitalize', fontWeight: 600 }}>
                  {selectedAthlete.sport} / {selectedAthlete.position}
                </span>
              </div>

              <button
                onClick={() => navigate('/dashboards/player')}
                className="btn-secondary"
                style={{ width: '100%', fontSize: '0.78rem', fontWeight: 700, padding: '0.45rem', marginTop: '0.25rem' }}
              >
                Ver Historial Completo
              </button>
            </div>

            {/* Basic metadata */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Datos Antropométricos</span>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div style={{ backgroundColor: 'rgba(255,255,255,0.02)', padding: '0.6rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.03)' }}>
                  <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block' }}>Edad</span>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>{getAge(selectedAthlete.birth_date)} años</span>
                </div>

                <div style={{ backgroundColor: 'rgba(255,255,255,0.02)', padding: '0.6rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.03)' }}>
                  <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block' }}>Nacimiento</span>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>{selectedAthlete.birth_date || 'N/A'}</span>
                </div>

                <div style={{ backgroundColor: 'rgba(255,255,255,0.02)', padding: '0.6rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.03)' }}>
                  <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block' }}>Peso</span>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>{selectedAthlete.weight || 'N/A'} kg</span>
                </div>

                <div style={{ backgroundColor: 'rgba(255,255,255,0.02)', padding: '0.6rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.03)' }}>
                  <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block' }}>Altura</span>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>{selectedAthlete.height || 'N/A'} cm</span>
                </div>
              </div>
            </div>

            {/* Quick links to favorite templates */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '1rem' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Crear Registro</span>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {templates.filter((t: any) => favorites.includes(t.id)).map((t: any) => (
                  <button
                    key={t.id}
                    onClick={() => navigate(`/forms/${t.id}`)}
                    className="btn-secondary"
                    style={{
                      textAlign: 'left', fontSize: '0.78rem', padding: '0.45rem 0.65rem',
                      display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'space-between'
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{t.name}</span>
                    <Plus size={12} color="#f59e0b" />
                  </button>
                ))}
                {favorites.length === 0 && (
                  <span style={{ fontSize: '0.72rem', color: '#64748b', fontStyle: 'italic' }}>Marcá como favorito algún formulario en el panel central.</span>
                )}
              </div>
            </div>
          </div>
        )}

      </div>

      </div>{/* end APP CONTENT wrapper */}

    </div>
  );
}
export default AppShell;
