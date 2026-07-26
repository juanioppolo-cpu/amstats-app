import { useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { toast } from 'sonner';
import { Palette, Save, Image, Eye } from 'lucide-react';

export const DEFAULT_BG_IMAGE = 'https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=1600&q=80'; // Beautiful sports stadium/field pitch

export function BrandingManager() {
  const [bgUrl, setBgUrl] = useState(DEFAULT_BG_IMAGE);
  const [logoUrl, setLogoUrl] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadBranding = async () => {
      if (!isSupabaseConfigured) {
        const stored = localStorage.getItem('mock_organization_branding');
        if (stored) {
          setBgUrl(stored);
        } else {
          localStorage.setItem('mock_organization_branding', DEFAULT_BG_IMAGE);
          setBgUrl(DEFAULT_BG_IMAGE);
        }

        const storedLogo = localStorage.getItem('mock_organization_logo');
        if (storedLogo) {
          setLogoUrl(storedLogo);
        }
      } else {
        try {
          const { data } = await supabase
            .from('organizations')
            .select('background_image_url, logo_url')
            .single() as any;
          if (data?.background_image_url) {
            setBgUrl(data.background_image_url);
          }
          if (data?.logo_url) {
            setLogoUrl(data.logo_url);
          }
        } catch (e) {
          console.error(e);
        }
      }
    };
    loadBranding();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    if (!isSupabaseConfigured) {
      localStorage.setItem('mock_organization_branding', bgUrl.trim());
      localStorage.setItem('mock_organization_logo', logoUrl.trim());
      // Trigger a storage event to alert other components
      window.dispatchEvent(new Event('storage'));
      toast.success('Identidad visual del club guardada correctamente');
      setSaving(false);
    } else {
      try {
        const { error } = await supabase
          .from('organizations')
          .update({ 
            background_image_url: bgUrl.trim(),
            logo_url: logoUrl.trim()
          } as any)
          .eq('id', '11111111-1111-1111-1111-111111111111'); // standard organization id

        if (error) throw error;
        toast.success('Identidad visual guardada en Supabase');
      } catch (err: any) {
        toast.error('Error al guardar: ' + err.message);
      } finally {
        setSaving(false);
      }
    }
  };

  return (
    <div className="card" style={{ padding: '2.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Palette size={20} color="#f59e0b" /> Identidad Visual del Club
        </h3>
        <p style={{ margin: '0.25rem 0 0', color: '#64748b', fontSize: '0.82rem' }}>
          Personalizá el branding, escudo y fondo del club en AMStats.
        </p>
      </div>

      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        
        {/* Cancha Background field */}
        <div className="field">
          <label style={{ fontWeight: 700, fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '0.5rem', display: 'block' }}>
            Imagen de Fondo de Cancha (URL)
          </label>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <input
              type="url"
              placeholder="Ingresá URL pública de imagen de fondo (ej: Unsplash)..."
              value={bgUrl}
              onChange={e => setBgUrl(e.target.value)}
              required
              style={{ flex: 1 }}
            />
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setBgUrl(DEFAULT_BG_IMAGE)}
              style={{ fontSize: '0.75rem', padding: '0.5rem 1rem' }}
            >
              Restablecer
            </button>
          </div>
          <span style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.35rem', display: 'block' }}>
            Esta imagen se mostrará con un desenfoque (backdrop-blur) y overlay oscuro en el fondo de la pantalla Inicio.
          </span>
        </div>

        {/* Club Logo / Escudo field */}
        <div className="field">
          <label style={{ fontWeight: 700, fontSize: '0.85rem', color: '#cbd5e1', marginBottom: '0.5rem', display: 'block' }}>
            Escudo / Logo del Club (URL de Imagen)
          </label>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <input
              type="url"
              placeholder="Ingresá URL de la imagen del escudo del club (ej: PNG transparente)..."
              value={logoUrl}
              onChange={e => setLogoUrl(e.target.value)}
              style={{ flex: 1 }}
            />
            {logoUrl && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setLogoUrl('')}
                style={{ fontSize: '0.75rem', padding: '0.5rem 1rem', color: '#f87171' }}
              >
                Remover
              </button>
            )}
          </div>
          <span style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.35rem', display: 'block' }}>
            Se mostrará en la esquina superior izquierda del encabezado de la aplicación en reemplazo del logo estándar.
          </span>
        </div>

        {/* Live Preview of background */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <Eye size={14} /> Vista Previa del Header
          </span>
          <div style={{
            height: '100px',
            borderRadius: '12px',
            position: 'relative',
            overflow: 'hidden',
            border: '1px solid rgba(255,255,255,0.06)',
            backgroundImage: `url(${bgUrl})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 2rem'
          }}>
            {/* semitransparent overlay */}
            <div style={{
              position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
              backgroundColor: 'rgba(15,23,42,0.65)', backdropFilter: 'blur(2px)'
            }} />
            
            <div style={{ zIndex: 1, display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#fff' }}>
              {logoUrl ? (
                <img src={logoUrl} style={{ width: '32px', height: '32px', borderRadius: '6px', objectFit: 'cover' }} alt="Club Shield Preview" />
              ) : (
                <svg width="32" height="32" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M50 5L15 20V50C15 72.5 50 95 50 95C50 95 85 72.5 85 50V20L50 5Z" fill="#f59e0b" fillOpacity="0.15" stroke="#f59e0b" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M50 25L70 40H30L50 25Z" fill="#f59e0b" />
                  <rect x="44" y="45" width="12" height="28" rx="2" fill="#f59e0b" />
                </svg>
              )}
              <span style={{ fontWeight: 900, fontSize: '1.15rem' }}>AMStats</span>
            </div>
            
            <div style={{ zIndex: 1, color: '#64748b', fontSize: '0.75rem', fontWeight: 700 }}>Header Preview</div>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '1.25rem' }}>
          <button
            type="submit"
            className="btn-primary"
            disabled={saving}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.55rem 1.5rem' }}
          >
            <Save size={16} />
            {saving ? 'Guardando...' : 'Guardar Configuración'}
          </button>
        </div>

      </form>
    </div>
  );
}
export default BrandingManager;
