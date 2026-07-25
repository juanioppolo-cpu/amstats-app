import { useState } from 'react';
import { Play, Pause, FastForward, Clock, ChevronRight, Zap } from 'lucide-react';
import type { Match } from './types';

interface VideoPlayerProps {
  isPlaying: boolean;
  currentTime: number;
  playbackRate: number;
  videoDuration: number;
  effectiveDuration: number;
  activeSport: 'rugby' | 'hockey';
  activeMatch: Match | undefined;
  onPlayPause: () => void;
  onSeek: (seconds: number) => void;
  onSpeedChange: (speed: number) => void;
  onSyncKickoff?: (seconds: number) => void;
  onSyncPeriodMarker?: (periodKey: 'start1T' | 'end1T' | 'start2T' | 'end2T', seconds: number) => void;
}

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export function VideoPlayer({
  isPlaying,
  currentTime,
  playbackRate,
  videoDuration,
  effectiveDuration,
  activeSport,
  activeMatch,
  onPlayPause,
  onSeek,
  onSpeedChange,
  onSyncKickoff,
  onSyncPeriodMarker
}: VideoPlayerProps) {
  const [showSyncPanel, setShowSyncPanel] = useState(false);

  const start1T = activeMatch?.video_start_offset || 0;
  const end1T = activeMatch?.first_half_end_offset || 0;
  const start2T = activeMatch?.second_half_start_offset || 0;
  const end2T = activeMatch?.second_half_end_offset || 0;

  // Compute accurate period and game clock
  let activePeriodLabel = '1T';
  let matchClockSeconds = 0;
  let periodColor = '#a78bfa';

  if (start1T > 0 && currentTime < start1T) {
    activePeriodLabel = 'Pre-Partido';
    matchClockSeconds = 0;
    periodColor = '#64748b';
  } else if (end1T > 0 && start2T > 0 && currentTime >= end1T && currentTime < start2T) {
    activePeriodLabel = 'Entretiempo';
    matchClockSeconds = Math.max(0, currentTime - end1T);
    periodColor = '#f59e0b';
  } else if (start2T > 0 && currentTime >= start2T) {
    if (end2T > 0 && currentTime >= end2T) {
      activePeriodLabel = 'Fin de Partido';
      matchClockSeconds = (40 * 60) + Math.max(0, end2T - start2T);
      periodColor = '#10b981';
    } else {
      activePeriodLabel = '2T';
      matchClockSeconds = (40 * 60) + Math.max(0, currentTime - start2T);
      periodColor = '#3b82f6';
    }
  } else {
    activePeriodLabel = '1T';
    matchClockSeconds = Math.max(0, currentTime - start1T);
    periodColor = '#a78bfa';
  }

  return (
    <div className="card" style={{ padding: '0.75rem', overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      
      {/* Video Container */}
      <div style={{ position: 'relative', width: '100%', aspectRatio: '16/9', backgroundColor: '#000', borderRadius: '8px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.05)' }}>
        <div id="tagger-youtube-iframe"></div>

        {/* Speed Shuttle Badge when playback is accelerated with arrow keys */}
        {playbackRate > 1 && (
          <div style={{
            position: 'absolute', top: '12px', right: '12px', zIndex: 10,
            backgroundColor: 'rgba(245, 158, 11, 0.9)', color: '#000000',
            padding: '0.3rem 0.75rem', borderRadius: '20px', fontWeight: 900,
            fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.35rem',
            boxShadow: '0 4px 12px rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)'
          }}>
            <Zap size={14} /> {playbackRate}x ACELERADO (Flechas ← → ↑ ↓)
          </div>
        )}
      </div>
      
      {/* Player Custom Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button onClick={onPlayPause} className="btn-secondary" style={{ padding: '0.4rem 0.8rem', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.85rem' }}>
            {isPlaying ? <Pause size={14} /> : <Play size={14} />} {isPlaying ? 'Pausa' : 'Reproducir'}
          </button>
          <button onClick={() => onSeek(-5)} className="btn-secondary" style={{ padding: '0.4rem 0.5rem', fontSize: '0.8rem' }} title="Retroceder 5 segundos">-5s</button>
          <button onClick={() => onSeek(5)} className="btn-secondary" style={{ padding: '0.4rem 0.5rem', fontSize: '0.8rem' }} title="Avanzar 5 segundos">+5s</button>
          
          <button 
            onClick={() => setShowSyncPanel(!showSyncPanel)} 
            className="btn-secondary" 
            style={{ 
              padding: '0.4rem 0.75rem', 
              display: 'flex', 
              alignItems: 'center', 
              gap: '0.35rem', 
              fontSize: '0.8rem',
              color: start1T > 0 || start2T > 0 ? '#10b981' : '#a78bfa',
              borderColor: start1T > 0 || start2T > 0 ? 'rgba(16,185,129,0.3)' : 'rgba(167,139,250,0.3)'
            }}
            title="Sincronizar inicio y fin de 1T y 2T para medición exacta del reloj de juego"
          >
            ⏱️ Sincro Tiempos {showSyncPanel ? '▲' : '▼'}
          </button>
        </div>

        {/* Speed Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <span style={{ fontSize: '0.72rem', color: '#94a3b8', marginRight: '0.15rem' }}>Velocidad:</span>
          {[0.5, 1, 1.25, 1.5, 2, 3, 5].map(s => (
            <button 
              key={s} 
              onClick={() => onSpeedChange(s)} 
              className={`btn-secondary ${playbackRate === s ? 'active' : ''}`}
              style={{ 
                padding: '0.2rem 0.4rem', fontSize: '0.72rem', borderRadius: '4px',
                borderColor: playbackRate === s ? '#f59e0b' : 'transparent',
                backgroundColor: playbackRate === s ? 'rgba(245,158,11,0.15)' : 'transparent',
                color: playbackRate === s ? '#f59e0b' : '#cbd5e1',
                fontWeight: playbackRate === s ? 800 : 500
              }}
            >
              {s}x
            </button>
          ))}
        </div>

        {/* Period & Match Clock Display */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ 
            fontSize: '0.75rem', color: periodColor, background: `${periodColor}15`, 
            border: `1px solid ${periodColor}30`, padding: '0.15rem 0.55rem', 
            borderRadius: '4px', fontWeight: 800 
          }} title="Período del Partido">
            {activePeriodLabel}
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.05rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              {start1T > 0 && (
                <span style={{ fontSize: '0.9rem', color: '#10b981', fontWeight: 800 }} title="Reloj Relativo de Partido">
                  ⏱️ {formatTime(matchClockSeconds)}
                </span>
              )}
              <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '1.05rem', color: '#60a5fa' }} title="Tiempo Absoluto del Video">
                {formatTime(currentTime)}
              </div>
            </div>
            {start1T > 0 && (
              <span style={{ fontSize: '0.62rem', color: '#64748b' }}>
                Kickoff: {formatTime(start1T)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ⏱️ EXTENDED TIME SYNC PANEL (1T Inicio/Fin & 2T Inicio/Fin) */}
      {showSyncPanel && (
        <div style={{
          marginTop: '0.5rem', padding: '0.85rem 1rem', borderRadius: '8px',
          backgroundColor: 'rgba(15, 23, 42, 0.75)', border: '1px solid rgba(245, 158, 11, 0.2)',
          display: 'flex', flexDirection: 'column', gap: '0.75rem'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              ⏱️ Sincronización de Períodos del Partido
            </span>
            <span style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
              Ubícate en el video y marcá el segundo exacto de cada hito
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.65rem' }}>
            {/* Inicio 1T */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', backgroundColor: 'rgba(255,255,255,0.02)', padding: '0.5rem', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.04)' }}>
              <span style={{ fontSize: '0.68rem', color: '#a78bfa', fontWeight: 700 }}>1º Tiempo — Inicio</span>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 800, color: start1T > 0 ? '#10b981' : '#64748b' }}>
                  {start1T > 0 ? formatTime(start1T) : '--:--'}
                </span>
                <button
                  onClick={() => {
                    if (onSyncPeriodMarker) onSyncPeriodMarker('start1T', currentTime);
                    else if (onSyncKickoff) onSyncKickoff(currentTime);
                  }}
                  className="btn-secondary"
                  style={{ padding: '0.2rem 0.45rem', fontSize: '0.68rem', color: '#a78bfa' }}
                >
                  Marcar
                </button>
              </div>
            </div>

            {/* Fin 1T */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', backgroundColor: 'rgba(255,255,255,0.02)', padding: '0.5rem', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.04)' }}>
              <span style={{ fontSize: '0.68rem', color: '#f59e0b', fontWeight: 700 }}>1º Tiempo — Fin</span>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 800, color: end1T > 0 ? '#10b981' : '#64748b' }}>
                  {end1T > 0 ? formatTime(end1T) : '--:--'}
                </span>
                <button
                  onClick={() => onSyncPeriodMarker && onSyncPeriodMarker('end1T', currentTime)}
                  className="btn-secondary"
                  style={{ padding: '0.2rem 0.45rem', fontSize: '0.68rem', color: '#f59e0b' }}
                >
                  Marcar
                </button>
              </div>
            </div>

            {/* Inicio 2T */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', backgroundColor: 'rgba(255,255,255,0.02)', padding: '0.5rem', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.04)' }}>
              <span style={{ fontSize: '0.68rem', color: '#3b82f6', fontWeight: 700 }}>2º Tiempo — Inicio</span>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 800, color: start2T > 0 ? '#10b981' : '#64748b' }}>
                  {start2T > 0 ? formatTime(start2T) : '--:--'}
                </span>
                <button
                  onClick={() => onSyncPeriodMarker && onSyncPeriodMarker('start2T', currentTime)}
                  className="btn-secondary"
                  style={{ padding: '0.2rem 0.45rem', fontSize: '0.68rem', color: '#3b82f6' }}
                >
                  Marcar
                </button>
              </div>
            </div>

            {/* Fin 2T */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', backgroundColor: 'rgba(255,255,255,0.02)', padding: '0.5rem', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.04)' }}>
              <span style={{ fontSize: '0.68rem', color: '#ef4444', fontWeight: 700 }}>2º Tiempo — Fin</span>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 800, color: end2T > 0 ? '#10b981' : '#64748b' }}>
                  {end2T > 0 ? formatTime(end2T) : '--:--'}
                </span>
                <button
                  onClick={() => onSyncPeriodMarker && onSyncPeriodMarker('end2T', currentTime)}
                  className="btn-secondary"
                  style={{ padding: '0.2rem 0.45rem', fontSize: '0.68rem', color: '#ef4444' }}
                >
                  Marcar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default VideoPlayer;
