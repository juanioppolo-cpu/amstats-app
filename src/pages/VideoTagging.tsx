import { useState, useEffect, useRef, useMemo } from 'react';
import { authStore } from '@/legacy/store/authStore';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { useDivisionScope } from '@/hooks/useDivisionScope';
import { usePermissions } from '@/hooks/usePermissions';
import { 
  Play, Pause, RotateCcw, Plus, Trash2, Download, Video, 
  CheckCircle, AlertTriangle, Edit3, Settings, Save, X, 
  ChevronRight, Calendar, User, Users, Info, BarChart2, PieChart as PieIcon, LineChart as LineIcon,
  MapPin, Tag, Sparkles
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid
} from 'recharts';
import ReportesIA from '@/components/video-tagging/ReportesIA';
import { InspectorEvento } from '@/components/video-tagging/InspectorEvento';

import type { Match, TaggingTemplate, TagButtonGroup, TagButton, VideoEvent, Player } from '@/components/video-tagging/types';
import { 
  MOCK_PLAYERS, 
  INITIAL_MOCK_MATCHES, 
  DEFAULT_RUGBY_TEMPLATE_ID, 
  DEFAULT_HOCKEY_TEMPLATE_ID, 
  PRESETS_COLORS, 
  getMockButtonGroups, 
  getMockButtons 
} from '@/components/video-tagging/mockData';
import { VideoPlayer } from '@/components/video-tagging/VideoPlayer';
import { LineaDeTiempo } from '@/components/video-tagging/LineaDeTiempo';
import { ConstructorPlantilla } from '@/components/video-tagging/ConstructorPlantilla';
import { Estadisticas } from '@/components/video-tagging/Estadisticas';

export default function VideoTagging() {
  const { user } = authStore();
  const { selectedDivision, teams } = useDivisionScope();
  const { canWriteModule } = usePermissions();

  // Active scoping
  const activeTeamInfo = useMemo(() => teams.find(t => t.id === selectedDivision), [teams, selectedDivision]);
  const activeSport = activeTeamInfo?.sport || 'rugby';

  // API Lists State
  const [matches, setMatches] = useState<Match[]>([]);
  const [templates, setTemplates] = useState<TaggingTemplate[]>([]);
  const [buttonGroups, setButtonGroups] = useState<TagButtonGroup[]>([]);
  const [buttons, setButtons] = useState<TagButton[]>([]);
  const [events, setEvents] = useState<VideoEvent[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);

  // Selected Entities State
  const [selectedMatchId, setSelectedMatchId] = useState<string>('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  
  // Live player state
  const [player, setPlayer] = useState<any>(null);
  const [playerReady, setPlayerReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [videoDuration, setVideoDuration] = useState(0);
  const [hoveredEvent, setHoveredEvent] = useState<VideoEvent | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  // Continuous situations & Trigger form states
  const [activeStates, setActiveStates] = useState<string[]>([]);
  const stateStartTimes = useRef<Record<string, number>>({});
  const [triggeringBtn, setTriggeringBtn] = useState<TagButton | null>(null);
  const [triggerTimestamp, setTriggerTimestamp] = useState<number>(0);
  const [triggerTeam, setTriggerTeam] = useState<'us' | 'opponent'>('us');
  const [triggerPlayerId, setTriggerPlayerId] = useState<string>('');
  const [triggerSituations, setTriggerSituations] = useState<string>('');
  const [triggerResult, setTriggerResult] = useState<'positive' | 'negative' | 'neutral'>('neutral');
  const [triggerNotes, setTriggerNotes] = useState<string>('');
  // Sportscode additions
  const [activeZone, setActiveZone] = useState<string>('');
  const [activeZoneCoords, setActiveZoneCoords] = useState<string>(''); // "x,y" as percentage strings
  const [queuedLabels, setQueuedLabels] = useState<Array<{ label_group: string; label_value: string }>>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  // Active tagging assist filters
  const [activePlayerId, setActivePlayerId] = useState<string>('');
  const [activeTeamType, setActiveTeamType] = useState<'us' | 'opponent' | null>(null);
  // Field map state for event creation modal
  const [triggerZoneCoords, setTriggerZoneCoords] = useState<string>('');

  // Timeline Search / Filters
  const [searchNotes, setSearchNotes] = useState('');
  const [filterPlayerId, setFilterPlayerId] = useState('all');
  const [filterActionType, setFilterActionType] = useState('all');
  const [filterResult, setFilterResult] = useState('all');
  const [filterTeamType, setFilterTeamType] = useState('all'); // all, us, opponent
  const [filterPeriod, setFilterPeriod] = useState('all'); // all, 1st half/quarter, etc.

  // Modals & Panels toggle
  const [activeTab, setActiveTab] = useState<'tagging' | 'stats' | 'template_config' | 'ai_reports'>('tagging');
  const [showCreateMatch, setShowCreateMatch] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [newLabelGroupInput, setNewLabelGroupInput] = useState<string>('General');
  const [newLabelValueInput, setNewLabelValueInput] = useState<string>('');

  // Forms states
  const [newMatchOpponent, setNewMatchOpponent] = useState('');
  const [newMatchDate, setNewMatchDate] = useState(new Date().toISOString().split('T')[0]);
  const [newMatchCompetition, setNewMatchCompetition] = useState('');
  const [newMatchUrl, setNewMatchUrl] = useState('');



  const progressInterval = useRef<any>(null);
  const isArrowAcceleratingRef = useRef(false);
  const preAcceleratedSpeedRef = useRef(1);
  // Drag-and-drop reorder state (cross-group)
  const dragBtnId = useRef<string | null>(null);
  const [dragActive, setDragActive] = useState<string | null>(null);
  // dropTarget: which button we're hovering over, which group, and whether to insert before/after
  const [dropTarget, setDropTarget] = useState<{
    btnId: string; groupId: string; position: 'before' | 'after';
  } | null>(null);

  // Active Match object
  const activeMatch = useMemo(() => matches.find(m => m.id === selectedMatchId), [matches, selectedMatchId]);

  // ─── Button Drag-and-Drop Reorder (cross-group) ───────────────────────────
  const handleBtnDragStart = (e: React.DragEvent, btnId: string) => {
    dragBtnId.current = btnId;
    setDragActive(btnId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', btnId); // required by Firefox
  };

  const handleBtnDragOver = (e: React.DragEvent, btnId: string, groupId: string) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (btnId === dragBtnId.current) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const position: 'before' | 'after' = e.clientX < rect.left + rect.width / 2 ? 'before' : 'after';
    setDropTarget(prev =>
      prev?.btnId === btnId && prev?.position === position ? prev : { btnId, groupId, position }
    );
  };

  // Dropping on an empty group (or the group header area)
  const handleGroupDragOver = (e: React.DragEvent, groupId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDropTarget(prev => prev?.groupId === groupId ? prev : { btnId: '__end__', groupId, position: 'after' });
  };

  const applyDrop = (target: typeof dropTarget) => {
    if (!target) return;
    const sourceId = dragBtnId.current;
    if (!sourceId) return;

    const sourceBtn = buttons.find(b => b.id === sourceId);
    if (!sourceBtn) return;

    // Remove source from list, update its group_id
    let working = buttons.filter(b => b.id !== sourceId);
    const movedBtn = { ...sourceBtn, group_id: target.groupId };

    if (target.btnId === '__end__') {
      // Append to end of target group
      const lastGroupIdx = working.map((b, i) => b.group_id === target.groupId ? i : -1)
        .filter(i => i !== -1).pop();
      if (lastGroupIdx !== undefined) working.splice(lastGroupIdx + 1, 0, movedBtn);
      else working.push(movedBtn);
    } else {
      const targetIdx = working.findIndex(b => b.id === target.btnId);
      if (targetIdx === -1) { working.push(movedBtn); }
      else if (target.position === 'before') { working.splice(targetIdx, 0, movedBtn); }
      else { working.splice(targetIdx + 1, 0, movedBtn); }
    }

    setButtons(working);
    if (!isSupabaseConfigured) {
      localStorage.setItem(`mock_buttons_${selectedTemplateId}`, JSON.stringify(working));
    }
  };

  const handleBtnDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    applyDrop(dropTarget);
    dragBtnId.current = null;
    setDragActive(null);
    setDropTarget(null);
  };

  const handleGroupDrop = (e: React.DragEvent, groupId: string) => {
    e.preventDefault();
    applyDrop(dropTarget ?? { btnId: '__end__', groupId, position: 'after' });
    dragBtnId.current = null;
    setDragActive(null);
    setDropTarget(null);
  };

  const handleBtnDragEnd = () => {
    dragBtnId.current = null;
    setDragActive(null);
    setDropTarget(null);
  };

  // Extract YouTube ID
  const extractVideoId = (url: string) => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : '';
  };

  // Synchronized API and Local Storage loaders
  const loadMatches = async () => {
    if (!user) return;
    if (!isSupabaseConfigured) {
      const stored = localStorage.getItem('mock_matches');
      let loaded: Match[] = stored ? JSON.parse(stored) : INITIAL_MOCK_MATCHES;
      // Scoped to current org
      loaded = loaded.filter(m => m.organization_id === user.organizationId);
      setMatches(loaded);
      
      // Auto select match
      const matching = loaded.filter(m => m.team_id === selectedDivision);
      if (matching.length > 0 && !selectedMatchId) {
        setSelectedMatchId(matching[0].id);
      }
      return;
    }

    try {
      const { data, error } = await supabase
        .from('matches')
        .select('*')
        .eq('organization_id', user.organizationId)
        .order('date', { ascending: false });

      if (error) throw error;
      if (data) {
        setMatches(data);
        const matching = data.filter((m: any) => m.team_id === selectedDivision);
        if (matching.length > 0 && !selectedMatchId) {
          setSelectedMatchId(matching[0].id);
        }
      }
    } catch (err) {
      console.error('Error loading matches:', err);
    }
  };

  const loadTemplates = async () => {
    if (!user) return;
    if (!isSupabaseConfigured) {
      // Setup default templates if empty
      const storedTpl = localStorage.getItem('mock_templates');
      let loadedTpl: TaggingTemplate[] = storedTpl ? JSON.parse(storedTpl) : [];

      if (loadedTpl.length === 0) {
        loadedTpl = [
          {
            id: DEFAULT_RUGBY_TEMPLATE_ID,
            club_id: user.organizationId || '11111111-1111-1111-1111-111111111111',
            team_id: null,
            name: 'Rugby Default Template',
            sport: 'rugby',
            is_default: true
          },
          {
            id: DEFAULT_HOCKEY_TEMPLATE_ID,
            club_id: user.organizationId || '11111111-1111-1111-1111-111111111111',
            team_id: null,
            name: 'Hockey Default Template',
            sport: 'hockey',
            is_default: true
          }
        ];
        localStorage.setItem('mock_templates', JSON.stringify(loadedTpl));
      }

      setTemplates(loadedTpl);

      // Select active template
      const matched = loadedTpl.find(t => t.sport === activeSport && (t.team_id === selectedDivision || t.is_default));
      if (matched) setSelectedTemplateId(matched.id);

      // Setup default groups & buttons if empty
      const storedGroups = localStorage.getItem('mock_button_groups');
      const storedButtons = localStorage.getItem('mock_buttons');

      let loadedGroups: TagButtonGroup[] = storedGroups ? JSON.parse(storedGroups) : [];
      let loadedButtons: TagButton[] = storedButtons ? JSON.parse(storedButtons) : [];

      if (loadedGroups.length === 0) {
        loadedGroups = getMockButtonGroups();
        localStorage.setItem('mock_button_groups', JSON.stringify(loadedGroups));
      }

      if (loadedButtons.length === 0) {
        loadedButtons = getMockButtons();
        localStorage.setItem('mock_buttons', JSON.stringify(loadedButtons));
      } else if (!loadedButtons.some(b => b.id === 'rbb-ballinplay' || b.name.toLowerCase() === 'ball in play')) {
        const defaultButtons = getMockButtons();
        const ballInPlayBtn = defaultButtons.find(b => b.id === 'rbb-ballinplay');
        if (ballInPlayBtn) {
          loadedButtons.push(ballInPlayBtn);
          localStorage.setItem('mock_buttons', JSON.stringify(loadedButtons));
        }
      }

      setButtonGroups(loadedGroups);
      setButtons(loadedButtons);
      return;
    }

    try {
      // 1. Templates
      const { data: tpls, error: errT } = await supabase
        .from('tagging_templates')
        .select('*')
        .eq('club_id', user.organizationId);

      if (errT) throw errT;
      setTemplates(tpls || []);

      const matched = tpls?.find((t: any) => t.sport === activeSport && (t.team_id === selectedDivision || t.is_default));
      if (matched) {
        setSelectedTemplateId(matched.id);
      } else if (tpls && tpls.length > 0) {
        setSelectedTemplateId(tpls[0].id);
      }

      // 2. Button groups
      const { data: grps, error: errG } = await supabase
        .from('tag_button_groups')
        .select('*')
        .order('order_index', { ascending: true });
      if (errG) throw errG;
      setButtonGroups(grps || []);

      // 3. Buttons
      const { data: btns, error: errB } = await supabase
        .from('tag_buttons')
        .select('*')
        .order('order_index', { ascending: true });
      if (errB) throw errB;
      setButtons(btns || []);
    } catch (err) {
      console.error('Error loading templates metadata:', err);
    }
  };

  const loadPlayers = async () => {
    if (!user) return;
    if (!isSupabaseConfigured) {
      // Filter mock players based on current sport
      const filtered = MOCK_PLAYERS.filter(p => p.sport === activeSport);
      setPlayers(filtered);
      if (filtered.length > 0 && !activePlayerId) {
        setActivePlayerId(filtered[0].id);
      }
      return;
    }

    try {
      const { data, error } = await supabase
        .from('player_teams')
        .select(`
          player_id,
          players (
            id,
            full_name,
            sport,
            position
          )
        `)
        .eq('team_id', selectedDivision);

      if (error) throw error;
      if (data) {
        const mapped: Player[] = data
          .map((d: any) => d.players)
          .filter(Boolean)
          .map((p: any) => ({
            id: p.id,
            full_name: p.full_name,
            sport: p.sport,
            position: p.position
          }));
        setPlayers(mapped);
        if (mapped.length > 0 && !activePlayerId) {
          setActivePlayerId(mapped[0].id);
        }
      }
    } catch (err) {
      console.error('Error loading players:', err);
    }
  };

  const loadVideoEvents = async () => {
    if (!selectedMatchId) return;
    if (!isSupabaseConfigured) {
      const stored = localStorage.getItem(`mock_events_${selectedMatchId}`);
      let loaded: VideoEvent[] = stored ? JSON.parse(stored) : [];
      
      // Map names to mock events for rendering
      loaded = loaded.map(e => {
        const ply = MOCK_PLAYERS.find(p => p.id === e.player_id);
        const tm = teams.find(t => t.id === e.team_id);
        return {
          ...e,
          player_name: ply ? ply.full_name : undefined,
          team_name: e.team_id === selectedDivision ? 'Our Team' : (activeMatch ? activeMatch.opponent : 'Opponent')
        };
      }).sort((a, b) => a.timestamp_seconds - b.timestamp_seconds);
      
      setEvents(loaded);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('video_events')
        .select(`
          *,
          players (
            full_name
          ),
          event_labels (
            label_group,
            label_value
          )
        `)
        .eq('match_id', selectedMatchId)
        .order('timestamp_seconds', { ascending: true });

      if (error) throw error;
      if (data) {
        const mapped: VideoEvent[] = data.map((e: any) => ({
          id: e.id,
          match_id: e.match_id,
          youtube_video_id: e.youtube_video_id,
          timestamp_seconds: e.timestamp_seconds,
          clip_start_seconds: e.clip_start_seconds,
          clip_end_seconds: e.clip_end_seconds,
          player_id: e.player_id,
          team_id: e.team_id,
          button_id: e.button_id,
          action_type: e.action_type,
          stat_category: e.stat_category,
          stat_value: e.stat_value,
          result: e.result,
          notes: e.notes || '',
          zone: e.zone || '',
          created_by: e.created_by,
          created_at: e.created_at,
          player_name: e.players?.full_name || undefined,
          team_name: e.team_id === selectedDivision ? 'Our Team' : (activeMatch ? activeMatch.opponent : 'Opponent'),
          labels: e.event_labels || []
        }));
        setEvents(mapped);
      }
    } catch (err) {
      console.error('Error loading video events:', err);
    }
  };

  // Sync effect hooks
  useEffect(() => {
    loadMatches();
    loadTemplates();
  }, [user, selectedDivision]);

  useEffect(() => {
    loadPlayers();
  }, [selectedDivision, activeSport]);

  useEffect(() => {
    loadVideoEvents();
  }, [selectedMatchId]);

  // YT Player implementation
  useEffect(() => {
    if (!activeMatch?.youtube_video_id) return;

    if (!(window as any).YT) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
    }

    let intervalId: any;
    let localPlayer: any;

    const initPlayer = () => {
      if ((window as any).YT && (window as any).YT.Player) {
        clearInterval(intervalId);
        localPlayer = new (window as any).YT.Player('tagger-youtube-iframe', {
          height: '100%',
          width: '100%',
          videoId: activeMatch.youtube_video_id,
          playerVars: {
            enablejsapi: 1,
            origin: window.location.origin,
            modestbranding: 1,
            rel: 0,
            autoplay: 0,
            controls: 1,
          },
          events: {
            onReady: (event: any) => {
              setPlayerReady(true);
              setPlayer(event.target);
              try {
                setVideoDuration(event.target.getDuration() || 0);
              } catch {}
            },
            onStateChange: (event: any) => {
              setIsPlaying(event.data === 1);
            },
          },
        });
      }
    };

    intervalId = setInterval(initPlayer, 150);

    return () => {
      clearInterval(intervalId);
      if (localPlayer && localPlayer.destroy) {
        localPlayer.destroy();
      }
      setPlayerReady(false);
      setPlayer(null);
      setVideoDuration(0);
    };
  }, [activeMatch?.youtube_video_id]);

  // Synchronize play progress
  useEffect(() => {
    if (isPlaying && player) {
      progressInterval.current = setInterval(() => {
        try {
          const t = Math.floor(player.getCurrentTime());
          setCurrentTime(t);
          if (videoDuration === 0) {
            const dur = player.getDuration();
            if (dur > 0) setVideoDuration(Math.floor(dur));
          }
        } catch {}
      }, 300);
    } else {
      if (progressInterval.current) {
        clearInterval(progressInterval.current);
      }
    }
    return () => clearInterval(progressInterval.current);
  }, [isPlaying, player, videoDuration]);

  // Shortcuts / Keyboard hooks
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Disable shortcuts when user is in input states
      const activeEl = document.activeElement;
      if (activeEl) {
        const tagName = activeEl.tagName.toLowerCase();
        if (tagName === 'input' || tagName === 'textarea' || tagName === 'select') {
          return;
        }
      }

      if (!playerReady || !player) return;

      // ⚡ HOLD-TO-ACCELERATE: Holding ArrowRight accelerates video to 5.0x speed!
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (e.shiftKey) {
          if (!e.repeat) handleSeek(10);
        } else if (!isArrowAcceleratingRef.current) {
          isArrowAcceleratingRef.current = true;
          preAcceleratedSpeedRef.current = playbackRate;
          handleSpeedChange(5); // Boost to 5.0x shuttle speed!
          toast.info('⚡ 5.0x Acelerando (Soltá la Flecha Derecha para volver a 1x)', { duration: 1200 });
        }
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (!e.repeat) {
          if (e.shiftKey) {
            handleSeek(-10);
          } else {
            handleSeek(-5);
          }
        }
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!e.repeat) {
          const speeds = [0.5, 1, 1.25, 1.5, 2, 3, 5];
          const currIdx = speeds.indexOf(playbackRate);
          const nextSpeed = currIdx >= 0 && currIdx < speeds.length - 1 ? speeds[currIdx + 1] : 5;
          handleSpeedChange(nextSpeed);
          toast.info(`⚡ Velocidad: ${nextSpeed}x (Flecha Arriba)`, { duration: 1000 });
        }
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!e.repeat) {
          const speeds = [0.5, 1, 1.25, 1.5, 2, 3, 5];
          const currIdx = speeds.indexOf(playbackRate);
          const prevSpeed = currIdx > 0 ? speeds[currIdx - 1] : 0.5;
          handleSpeedChange(prevSpeed);
          toast.info(`🐢 Velocidad: ${prevSpeed}x (Flecha Abajo)`, { duration: 1000 });
        }
        return;
      }

      // CRITICAL: Ignore key repeat for button tagging shortcuts so holding 'b' doesn't flicker toggle ON/OFF!
      if (e.repeat) return;

      const pressedKey = e.key.toLowerCase();

      // Built-in Space control (Play/Pause)
      if (pressedKey === ' ') {
        e.preventDefault();
        handlePlayPause();
        return;
      }

      // Check template buttons shortcuts
      const matchedBtn = buttons.find(
        btn => btn.keyboard_shortcut && btn.keyboard_shortcut.toLowerCase() === pressedKey
      );

      if (matchedBtn) {
        const group = buttonGroups.find(g => g.id === matchedBtn.group_id);
        if (group && group.template_id === selectedTemplateId) {
          e.preventDefault();
          triggerTaggingButton(matchedBtn);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      // Releasing ArrowRight restores the original playback speed
      if (e.key === 'ArrowRight') {
        if (isArrowAcceleratingRef.current) {
          isArrowAcceleratingRef.current = false;
          const restoredSpeed = preAcceleratedSpeedRef.current || 1;
          handleSpeedChange(restoredSpeed);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [playerReady, player, isPlaying, playbackRate, buttons, buttonGroups, selectedTemplateId, activePlayerId, activeTeamType, selectedDivision]);

  // Action methods
  const handlePlayPause = () => {
    if (!playerReady || !player) return;
    if (isPlaying) {
      player.pauseVideo();
    } else {
      player.playVideo();
    }
  };

  const handleSeek = (seconds: number) => {
    if (!playerReady || !player) return;
    const newTime = Math.max(0, player.getCurrentTime() + seconds);
    player.seekTo(newTime, true);
    setCurrentTime(Math.floor(newTime));
  };

  const handleSpeedChange = (rate: number) => {
    if (!playerReady || !player) return;
    player.setPlaybackRate(rate);
    setPlaybackRate(rate);
  };

  const handleJumpTo = (seconds: number, buildup: number) => {
    if (!playerReady || !player) return;
    const target = Math.max(0, seconds - buildup);
    player.seekTo(target, true);
    player.playVideo();
    toast.info(`Seeking to ${formatTime(seconds)} (${buildup}s buildup)`);
  };

  // Create match URL submit
  const handleCreateMatch = async () => {
    if (!user) return;
    if (!newMatchOpponent || !newMatchUrl) {
      toast.error('Opponent and YouTube URL are required');
      return;
    }

    const videoId = extractVideoId(newMatchUrl);
    if (!videoId) {
      toast.error('Invalid YouTube video link');
      return;
    }

    const payload: Omit<Match, 'id' | 'created_at'> = {
      organization_id: user.organizationId || '11111111-1111-1111-1111-111111111111',
      team_id: selectedDivision,
      opponent: newMatchOpponent,
      date: newMatchDate,
      competition: newMatchCompetition || 'Friendly Match',
      youtube_video_url: newMatchUrl,
      youtube_video_id: videoId
    };

    if (!isSupabaseConfigured) {
      const stored = localStorage.getItem('mock_matches');
      const loaded: Match[] = stored ? JSON.parse(stored) : INITIAL_MOCK_MATCHES;
      const newMatch: Match = {
        ...payload,
        id: `match-custom-${Date.now()}`
      };
      const updated = [newMatch, ...loaded];
      localStorage.setItem('mock_matches', JSON.stringify(updated));
      setMatches(updated);
      setSelectedMatchId(newMatch.id);
      setShowCreateMatch(false);
      resetMatchForm();
      toast.success('Match created locally');
      return;
    }

    try {
      const { data, error } = await supabase
        .from('matches')
        .insert(payload)
        .select()
        .single();

      if (error) throw error;
      if (data) {
        setMatches([data, ...matches]);
        setSelectedMatchId(data.id);
        setShowCreateMatch(false);
        resetMatchForm();
        toast.success('Match saved to database');
      }
    } catch (err: any) {
      toast.error('Failed to create match: ' + err.message);
    }
  };

  const resetMatchForm = () => {
    setNewMatchOpponent('');
    setNewMatchCompetition('');
    setNewMatchUrl('');
    setNewMatchDate(new Date().toISOString().split('T')[0]);
  };

  const handleSetVideoStartOffset = async (offsetSeconds: number) => {
    handleSyncPeriodMarker('start1T', offsetSeconds);
  };

  const handleSyncPeriodMarker = async (periodKey: 'start1T' | 'end1T' | 'start2T' | 'end2T', seconds: number) => {
    if (!selectedMatchId || !activeMatch) return;
    
    let fieldToUpdate: keyof Match = 'video_start_offset';
    let label = 'Inicio 1º Tiempo';

    if (periodKey === 'start1T') { fieldToUpdate = 'video_start_offset'; label = 'Inicio 1º Tiempo'; }
    else if (periodKey === 'end1T') { fieldToUpdate = 'first_half_end_offset'; label = 'Fin 1º Tiempo'; }
    else if (periodKey === 'start2T') { fieldToUpdate = 'second_half_start_offset'; label = 'Inicio 2º Tiempo'; }
    else if (periodKey === 'end2T') { fieldToUpdate = 'second_half_end_offset'; label = 'Fin 2º Tiempo'; }

    const updatedMatches = matches.map(m => 
      m.id === selectedMatchId ? { ...m, [fieldToUpdate]: seconds } : m
    );
    setMatches(updatedMatches);

    if (!isSupabaseConfigured) {
      localStorage.setItem('mock_matches', JSON.stringify(updatedMatches));
      toast.success(`⏱️ ${label} sincronizado a los ${formatTime(seconds)}`);
      return;
    }

    try {
      const { error } = await supabase
        .from('matches')
        .update({ [fieldToUpdate]: seconds })
        .eq('id', selectedMatchId);

      if (error) throw error;
      toast.success(`⏱️ ${label} sincronizado a los ${formatTime(seconds)}`);
    } catch (error: any) {
      console.error('Error syncing period marker:', error);
      toast.error('No se pudo guardar la marca del período');
    }
  };


  // Live event logger
  const saveVideoEvent = async (payloadEvent: Omit<VideoEvent, 'id' | 'created_at' | 'created_by'>) => {
    if (!isSupabaseConfigured) {
      const storedKey = `mock_events_${selectedMatchId}`;
      const stored = localStorage.getItem(storedKey);
      const list: VideoEvent[] = stored ? JSON.parse(stored) : [];
      const newEvt: VideoEvent = {
        ...payloadEvent,
        id: `event-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        created_by: user?.id || null,
        created_at: new Date().toISOString()
      };
      
      const updated = [...list, newEvt].sort((a, b) => a.timestamp_seconds - b.timestamp_seconds);
      localStorage.setItem(storedKey, JSON.stringify(updated));
      
      // Inject player name and team name directly
      const ply = MOCK_PLAYERS.find(p => p.id === newEvt.player_id);
      const decorated = {
        ...newEvt,
        player_name: ply ? ply.full_name : undefined,
        team_name: newEvt.team_id === selectedDivision ? 'Our Team' : 'Opponent'
      };

      setEvents(prev => [...prev, decorated].sort((a, b) => a.timestamp_seconds - b.timestamp_seconds));
      return decorated;
    }

    try {
      const { data, error } = await supabase
        .from('video_events')
        .insert({
          ...payloadEvent,
          created_by: user?.id
        })
        .select()
        .single();

      if (error) throw error;
      if (data) {
        const ply = players.find(p => p.id === data.player_id);
        const decorated = {
          ...data,
          player_name: ply ? ply.full_name : undefined,
          team_name: data.team_id === selectedDivision ? 'Our Team' : 'Opponent'
        };
        setEvents(prev => [...prev, decorated].sort((a, b) => a.timestamp_seconds - b.timestamp_seconds));
        return decorated;
      }
    } catch (err: any) {
      console.error('Error saving video event:', err);
      toast.error('Failed to save play event: ' + err.message);
    }
  };

  const triggerTaggingButton = async (btn: TagButton) => {
    if (!selectedMatchId || !activeMatch) {
      toast.error('Por favor, selecciona o crea un partido primero');
      return;
    }

    let timestamp = currentTime;
    if (playerReady && player) {
      try {
        timestamp = Math.floor(player.getCurrentTime());
      } catch {}
    }

    const bType = btn.button_type || 'event';

    // 1. EVENT BUTTON
    if (bType === 'event') {
      if (btn.action_type === 'state') {
        const isActive = activeStates.includes(btn.id);
        if (isActive) {
          // Toggle OFF: remove and save event segment
          setActiveStates(prev => prev.filter(id => id !== btn.id));
          const startTime = stateStartTimes.current[btn.id] ?? timestamp;
          delete stateStartTimes.current[btn.id];

          // Build labels list (merging queued labels + active states context)
          const activeBtnNames = activeStates
            .filter(id => id !== btn.id)
            .map(stateId => {
              const activeBtn = buttons.find(b => b.id === stateId);
              return activeBtn ? activeBtn.name : '';
            })
            .filter(Boolean);

          const autoLabels = activeBtnNames.map(name => ({ label_group: 'Situación', label_value: name }));
          const finalLabels = [...queuedLabels, ...autoLabels];

          const payloadEvent = {
            match_id: selectedMatchId,
            youtube_video_id: activeMatch.youtube_video_id,
            timestamp_seconds: startTime,
            clip_start_seconds: startTime,
            clip_end_seconds: timestamp,
            player_id: null,
            team_id: selectedDivision,
            button_id: btn.id,
            action_type: btn.name,
            stat_category: btn.stat_category || btn.name.toLowerCase(),
            stat_value: 'neutral',
            result: 'neutral',
            notes: `Fase Continua: ${btn.name}`,
            zone: activeZone || undefined,
            labels: finalLabels
          };

          await saveVideoEvent(payloadEvent);
          setQueuedLabels([]); // Clear queue after creation
          toast.info(`Fin fase: ${btn.name} (Duración: ${formatTime(timestamp - startTime)})`);
        } else {
          // Toggle ON
          setActiveStates(prev => [...prev, btn.id]);
          stateStartTimes.current[btn.id] = timestamp;
          toast.info(`Inicio fase: ${btn.name} en ${formatTime(timestamp)}`);
        }
      } else {
        // Individual Action Trigger
        setTriggerTimestamp(timestamp);
        setTriggerTeam(activeTeamType || 'us');
        
        // Match player active selection
        setTriggerPlayerId(btn.requires_player ? activePlayerId : '');
        
        // Pre-populate situations
        const activeBtnNames = activeStates.map(stateId => {
          const activeBtn = buttons.find(b => b.id === stateId);
          return activeBtn ? activeBtn.name : '';
        }).filter(Boolean).join(', ');
        setTriggerSituations(activeBtnNames);
        
        setTriggerResult((btn.stat_value as any) || 'neutral');
        setTriggerNotes('');
        setTriggeringBtn(btn);
      }
      return;
    }

    // 2. LABEL BUTTON
    if (bType === 'label') {
      const labelGroup = btn.label_group || 'General';
      const labelVal = btn.label_value || btn.name;
      const behavior = btn.label_behavior || 'apply_to_next_event';

      if (behavior === 'apply_to_selected_event') {
        if (!selectedEventId) {
          toast.warning('Por favor, selecciona un evento de la línea de tiempo primero para aplicarle esta etiqueta.');
          return;
        }
        
        // Immediately apply to selected event
        const targetEvent = events.find(e => e.id === selectedEventId);
        if (targetEvent) {
          const currentLabels = targetEvent.labels || [];
          const exists = currentLabels.some(l => l.label_group === labelGroup && l.label_value === labelVal);
          if (exists) {
            toast.info('El evento ya tiene esta etiqueta');
            return;
          }

          const updatedLabels = [...currentLabels, { label_group: labelGroup, label_value: labelVal }];
          
          if (!isSupabaseConfigured) {
            const storedKey = `mock_events_${selectedMatchId}`;
            const list = events.map(e => e.id === selectedEventId ? { ...e, labels: updatedLabels } : e);
            localStorage.setItem(storedKey, JSON.stringify(list));
            setEvents(list);
            toast.success(`Etiqueta "${labelVal}" añadida al evento seleccionado`);
          } else {
            // Save to Supabase
            try {
              const { error } = await supabase
                .from('event_labels')
                .insert({
                  event_id: selectedEventId,
                  label_group: labelGroup,
                  label_value: labelVal
                });
              if (error) throw error;
              setEvents(prev => prev.map(e => e.id === selectedEventId ? { ...e, labels: updatedLabels } : e));
              toast.success(`Etiqueta "${labelVal}" guardada en base de datos`);
            } catch (err: any) {
              toast.error('Error al guardar la etiqueta: ' + err.message);
            }
          }
        }
      } else {
        // apply_to_next_event
        const isQueued = queuedLabels.some(l => l.label_group === labelGroup && l.label_value === labelVal);
        if (isQueued) {
          // Toggle OFF
          setQueuedLabels(prev => prev.filter(l => !(l.label_group === labelGroup && l.label_value === labelVal)));
          toast.info(`Etiqueta quitada de la cola: ${labelVal}`);
        } else {
          // Toggle ON
          setQueuedLabels(prev => [...prev, { label_group: labelGroup, label_value: labelVal }]);
          toast.success(`Etiqueta en cola para el próximo evento: ${labelVal}`);
        }
      }
      return;
    }

    // 3. PLAYER BUTTON
    if (bType === 'player') {
      const playerObj = players.find(p => p.full_name.toLowerCase() === btn.name.toLowerCase());
      if (playerObj) {
        if (activePlayerId === playerObj.id) {
          setActivePlayerId('');
          toast.info('Vínculo de atleta desactivado');
        } else {
          setActivePlayerId(playerObj.id);
          toast.success(`Atleta activo: ${playerObj.full_name}`);
        }
      } else {
        toast.error(`No se encontró un jugador registrado con el nombre "${btn.name}"`);
      }
      return;
    }

    // 4. TEAM BUTTON
    if (bType === 'team') {
      const isUs = btn.name.toLowerCase().includes('nosotros') || btn.name.toLowerCase().includes('our') || btn.name.toLowerCase().includes('mi');
      const targetTeam = isUs ? 'us' : 'opponent';
      setActiveTeamType(targetTeam);
      toast.success(`Equipo activo: ${isUs ? 'Nosotros' : 'Rival'}`);
      return;
    }

    // 5. ZONE BUTTON
    if (bType === 'zone') {
      if (activeZone === btn.name) {
        setActiveZone('');
        toast.info('Zona de juego desactivada');
      } else {
        setActiveZone(btn.name);
        toast.success(`Zona activa: ${btn.name}`);
      }
      return;
    }
  };

  const handleConfirmTriggerLog = async () => {
    if (!triggeringBtn || !activeMatch) return;

    const clipStart = Math.max(0, triggerTimestamp - triggeringBtn.clip_start_offset);
    const clipEnd = triggerTimestamp + triggeringBtn.clip_end_offset;

    // Build notes combined with situations
    const situationHeader = triggerSituations ? `[Sit: ${triggerSituations}] ` : '';
    const finalNotes = `${situationHeader}${triggerNotes.trim()}`;

    // Combine queued labels and active situations
    const activeBtnNames = activeStates.map(stateId => {
      const activeBtn = buttons.find(b => b.id === stateId);
      return activeBtn ? activeBtn.name : '';
    }).filter(Boolean);
    const autoLabels = activeBtnNames.map(name => ({ label_group: 'Situación', label_value: name }));
    const finalLabels = [...queuedLabels, ...autoLabels];

    const payloadEvent = {
      match_id: selectedMatchId,
      youtube_video_id: activeMatch.youtube_video_id,
      timestamp_seconds: triggerTimestamp,
      clip_start_seconds: clipStart,
      clip_end_seconds: clipEnd,
      player_id: triggerPlayerId || null,
      team_id: triggerTeam === 'us' ? selectedDivision : 'opponent',
      button_id: triggeringBtn.id,
      action_type: (triggeringBtn.action_type === 'trigger' || triggeringBtn.action_type === 'state') ? triggeringBtn.name : (triggeringBtn.action_type || triggeringBtn.name),
      stat_category: triggeringBtn.stat_category,
      stat_value: triggerResult,
      result: triggerResult === 'positive' ? 'success' : triggerResult === 'negative' ? 'fail' : 'neutral',
      notes: finalNotes,
      zone: activeZone || undefined,
      zone_coords: triggerZoneCoords || activeZoneCoords || undefined,
      labels: finalLabels
    };

    await saveVideoEvent(payloadEvent);
    setQueuedLabels([]); // Clear queue after event log
    setTriggerZoneCoords(''); // Reset per-event coordinate
    toast.success(`Evento registrado: ${triggeringBtn.name} en ${formatTime(triggerTimestamp)}`);
    setTriggeringBtn(null);
  };

  // Delete event
  const handleDeleteEvent = async (id: string) => {
    if (!isSupabaseConfigured) {
      const storedKey = `mock_events_${selectedMatchId}`;
      const list = events.filter(e => e.id !== id);
      localStorage.setItem(storedKey, JSON.stringify(list));
      setEvents(list);
      toast.success('Event deleted');
      return;
    }

    try {
      const { error } = await supabase
        .from('video_events')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setEvents(events.filter(e => e.id !== id));
      toast.success('Event deleted from DB');
    } catch (err: any) {
      toast.error('Failed to delete: ' + err.message);
    }
  };

  const handleUpdateEventData = async (eventId: string, updatedData: any) => {
    const targetPly = players.find(p => p.id === updatedData.player_id);
    const targetTeam = teams.find(t => t.id === updatedData.team_id);
    const plyName = targetPly ? targetPly.full_name : undefined;
    const teamName = updatedData.team_id === selectedDivision ? 'Our Team' : (activeMatch ? activeMatch.opponent : 'Opponent');

    const updatedEvt: Partial<VideoEvent> = {
      notes: updatedData.notes,
      player_id: updatedData.player_id || null,
      team_id: updatedData.team_id || null,
      stat_value: updatedData.stat_value,
      result: updatedData.stat_value === 'positive' ? 'success' : updatedData.stat_value === 'negative' ? 'fail' : 'neutral',
      zone: updatedData.zone,
      labels: updatedData.labels,
      player_name: plyName,
      team_name: teamName
    };

    if (!isSupabaseConfigured) {
      const storedKey = `mock_events_${selectedMatchId}`;
      const list = events.map(e => e.id === eventId ? { ...e, ...updatedEvt } : e);
      localStorage.setItem(storedKey, JSON.stringify(list));
      setEvents(list);
      toast.success('Evento actualizado localmente');
      return;
    }

    try {
      const { error: evtErr } = await supabase
        .from('video_events')
        .update({
          notes: updatedData.notes,
          player_id: updatedData.player_id || null,
          team_id: updatedData.team_id || null,
          stat_value: updatedData.stat_value,
          result: updatedData.stat_value === 'positive' ? 'success' : updatedData.stat_value === 'negative' ? 'fail' : 'neutral',
          zone: updatedData.zone
        })
        .eq('id', eventId);

      if (evtErr) throw evtErr;

      const { error: delErr } = await supabase
        .from('event_labels')
        .delete()
        .eq('event_id', eventId);

      if (delErr) throw delErr;

      if (updatedData.labels && updatedData.labels.length > 0) {
        const labelsToInsert = updatedData.labels.map((l: any) => ({
          event_id: eventId,
          label_group: l.label_group,
          label_value: l.label_value
        }));
        const { error: insErr } = await supabase.from('event_labels').insert(labelsToInsert);
        if (insErr) throw insErr;
      }

      setEvents(events.map(e => e.id === eventId ? { ...e, ...updatedEvt } : e));
      toast.success('Evento actualizado en DB');
    } catch (err: any) {
      toast.error('Error al guardar: ' + err.message);
    }
  };

  // Helper formatting minutes:seconds
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // CSV Exporter
  const handleExportCSV = () => {
    if (events.length === 0) {
      toast.error('No events to export');
      return;
    }
    const headers = 'ID,MatchID,VideoID,TimestampSec,TimeFormatted,ClipStart,ClipEnd,ActionType,StatCategory,StatValue,Result,Athlete,Team,Notes\n';
    const rows = events.map(e => {
      const playerStr = e.player_name || 'N/A';
      const teamStr = e.team_id === selectedDivision ? 'Our Team' : 'Opponent';
      return `"${e.id}","${e.match_id}","${e.youtube_video_id}",${e.timestamp_seconds},"${formatTime(e.timestamp_seconds)}",${e.clip_start_seconds},${e.clip_end_seconds},"${e.action_type}","${e.stat_category}","${e.stat_value}","${e.result}","${playerStr}","${teamStr}","${e.notes.replace(/"/g, '""')}"`;
    }).join('\n');

    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `match_events_${selectedMatchId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('CSV downloaded successfully');
  };

  // Filtered Events selector
  const filteredEvents = useMemo(() => {
    return events.filter(e => {
      const matchSearch = !searchNotes || e.notes.toLowerCase().includes(searchNotes.toLowerCase()) || e.action_type.toLowerCase().includes(searchNotes.toLowerCase());
      const matchPlayer = filterPlayerId === 'all' || e.player_id === filterPlayerId;
      const matchAction = filterActionType === 'all' || e.action_type === filterActionType;
      const matchResult = filterResult === 'all' || e.result === filterResult;
      
      let matchTeam = true;
      if (filterTeamType === 'us') matchTeam = e.team_id === selectedDivision;
      else if (filterTeamType === 'opponent') matchTeam = e.team_id === 'opponent';

      let matchPeriod = true;
      if (filterPeriod === 'p1') {
        // rugby first half (0-40 min) or hockey Q1/Q2 (0-30 min)
        matchPeriod = e.timestamp_seconds < (activeSport === 'rugby' ? 2400 : 1800);
      } else if (filterPeriod === 'p2') {
        // rugby second half (40+ min) or hockey Q3/Q4 (30+ min)
        matchPeriod = e.timestamp_seconds >= (activeSport === 'rugby' ? 2400 : 1800);
      }

      return matchSearch && matchPlayer && matchAction && matchResult && matchTeam && matchPeriod;
    });
  }, [events, searchNotes, filterPlayerId, filterActionType, filterResult, filterTeamType, filterPeriod, selectedDivision, activeSport]);

  const effectiveDuration = useMemo(() => {
    if (videoDuration > 0) return videoDuration;
    if (events.length > 0) {
      const maxTime = Math.max(...events.map(e => e.timestamp_seconds));
      return Math.max(maxTime + 60, 3600); // at least 60s after last event or 1 hour
    }
    return 80 * 60; // 80 minutes default
  }, [videoDuration, events]);

  const liveBallInPlaySeconds = useMemo(() => {
    const ballInPlaySeconds = events
      .filter(e => {
        const name = e.action_type.toLowerCase();
        return name === 'ball in play' || name === 'pelota en juego' || name === 'pelota viva';
      })
      .reduce((sum, e) => sum + (e.clip_end_seconds - e.clip_start_seconds), 0);

    let acc = ballInPlaySeconds;
    const activeBallInPlayBtn = buttons.find(b => {
      const name = b.name.toLowerCase();
      return (name === 'ball in play' || name === 'pelota en juego' || name === 'pelota viva') &&
             activeStates.includes(b.id);
    });

    if (activeBallInPlayBtn) {
      const startTime = stateStartTimes.current[activeBallInPlayBtn.id];
      if (startTime !== undefined && currentTime > startTime) {
        acc += (currentTime - startTime);
      }
    }
    return acc;
  }, [events, activeStates, currentTime, buttons]);

  const swimlanes = useMemo(() => {
    // 1. Get template buttons of type 'event' that are configured to show as a timeline lane
    const templateButtons = buttons.filter(b => 
      b.group_id && 
      buttonGroups.some(g => g.id === b.group_id && g.template_id === selectedTemplateId) &&
      (b.button_type === 'event' || !b.button_type) && // Default to event type if undefined
      b.show_as_timeline_lane
    );

    if (templateButtons.length > 0) {
      // Group by timeline_lane_name
      const lanesMap: Record<string, { lane_name: string; order: number; marker_style: string; color: string; button_id?: string }> = {};
      templateButtons.forEach(b => {
        const laneName = b.timeline_lane_name || b.name;
        if (!lanesMap[laneName]) {
          lanesMap[laneName] = {
            lane_name: laneName,
            order: b.timeline_lane_order || 0,
            marker_style: b.timeline_marker_style || 'standard',
            color: b.color || '#3b82f6',
            button_id: b.id
          };
        }
      });

      return Object.values(lanesMap).sort((a, b) => a.order - b.order);
    }

    // Fallback: If no template buttons configure custom lanes, group by the unique actions of the existing events
    const uniqueActions = Array.from(new Set(events.map(e => e.action_type)));
    return uniqueActions.map((act, idx) => {
      const matchBtn = buttons.find(b => b.action_type.toLowerCase() === act.toLowerCase());
      return {
        lane_name: act,
        order: idx,
        marker_style: 'standard',
        color: matchBtn?.color || '#3b82f6'
      };
    });
  }, [buttons, buttonGroups, selectedTemplateId, events]);

  // Statistics Computations
  const stats = useMemo(() => {
    if (events.length === 0) return null;

    const totals: Record<string, number> = {};
    const playersStats: Record<string, { total: number; positive: number; negative: number }> = {};
    const categoryStats: Record<string, { total: number; positive: number; negative: number }> = {};
    const zoneStats: Record<string, number> = {};
    const labelStats: Record<string, number> = {};
    
    // Per-button stats: total, positive, negative, and per-player breakdown
    const buttonStats: Record<string, {
      name: string; color: string; action_type: string;
      total: number; positive: number; negative: number;
      byPlayer: Record<string, { name: string; total: number; positive: number; negative: number }>;
    }> = {};

    // Action-type category grouping (attack%, defense%, etc.)
    const actionCategoryTotals: Record<string, { total: number; positive: number; negative: number }> = {};

    let usActionsCount = 0;
    let opponentActionsCount = 0;

    events.forEach(e => {
      // Actions count
      totals[e.action_type] = (totals[e.action_type] || 0) + 1;

      // Team separation
      if (e.team_id === selectedDivision) usActionsCount++;
      else if (e.team_id === 'opponent') opponentActionsCount++;

      // Player metrics (overall)
      if (e.player_id && e.player_name) {
        if (!playersStats[e.player_name]) {
          playersStats[e.player_name] = { total: 0, positive: 0, negative: 0 };
        }
        playersStats[e.player_name].total++;
        if (e.stat_value === 'positive') playersStats[e.player_name].positive++;
        if (e.stat_value === 'negative') playersStats[e.player_name].negative++;
      }

      // Category metrics
      if (e.stat_category) {
        if (!categoryStats[e.stat_category]) {
          categoryStats[e.stat_category] = { total: 0, positive: 0, negative: 0 };
        }
        categoryStats[e.stat_category].total++;
        if (e.stat_value === 'positive') categoryStats[e.stat_category].positive++;
        if (e.stat_value === 'negative') categoryStats[e.stat_category].negative++;
      }

      // Zone metrics
      if (e.zone) {
        zoneStats[e.zone] = (zoneStats[e.zone] || 0) + 1;
      }

      // Label metrics
      if (e.labels && e.labels.length > 0) {
        e.labels.forEach(l => {
          const key = `${l.label_group}: ${l.label_value}`;
          labelStats[key] = (labelStats[key] || 0) + 1;
        });
      }

      // Per-button stats
      if (e.button_id) {
        const btn = buttons.find(b => b.id === e.button_id);
        const btnKey = e.button_id;
        if (!buttonStats[btnKey]) {
          buttonStats[btnKey] = {
            name: btn?.name || e.action_type,
            color: btn?.color || '#3b82f6',
            action_type: e.action_type,
            total: 0, positive: 0, negative: 0,
            byPlayer: {}
          };
        }
        buttonStats[btnKey].total++;
        if (e.stat_value === 'positive') buttonStats[btnKey].positive++;
        if (e.stat_value === 'negative') buttonStats[btnKey].negative++;

        // Per-player within this button
        const playerKey = e.player_name || 'Sin Atleta';
        if (!buttonStats[btnKey].byPlayer[playerKey]) {
          buttonStats[btnKey].byPlayer[playerKey] = { name: playerKey, total: 0, positive: 0, negative: 0 };
        }
        buttonStats[btnKey].byPlayer[playerKey].total++;
        if (e.stat_value === 'positive') buttonStats[btnKey].byPlayer[playerKey].positive++;
        if (e.stat_value === 'negative') buttonStats[btnKey].byPlayer[playerKey].negative++;
      }

      // Action-type category grouping
      const actKey = e.action_type;
      if (!actionCategoryTotals[actKey]) {
        actionCategoryTotals[actKey] = { total: 0, positive: 0, negative: 0 };
      }
      actionCategoryTotals[actKey].total++;
      if (e.stat_value === 'positive') actionCategoryTotals[actKey].positive++;
      if (e.stat_value === 'negative') actionCategoryTotals[actKey].negative++;
    });

    const categorySuccessList = Object.keys(categoryStats).map(cat => {
      const details = categoryStats[cat];
      const rate = details.total > 0 ? (details.positive / details.total) * 100 : 0;
      return {
        category: cat,
        total: details.total,
        positive: details.positive,
        negative: details.negative,
        successRate: Math.round(rate)
      };
    });

    const playersPerformanceList = Object.keys(playersStats).map(name => {
      const details = playersStats[name];
      const rate = (details.positive + details.negative) > 0 
        ? (details.positive / (details.positive + details.negative)) * 100 
        : 100;
      return {
        name,
        total: details.total,
        positive: details.positive,
        negative: details.negative,
        successRate: Math.round(rate)
      };
    }).sort((a, b) => b.total - a.total);

    const actionFrequencies = Object.keys(totals).map(act => ({
      name: act.toUpperCase(),
      count: totals[act]
    }));

    const zoneFrequencies = Object.keys(zoneStats).map(z => ({
      name: z,
      count: zoneStats[z]
    }));

    const labelFrequencies = Object.keys(labelStats).map(l => ({
      name: l,
      count: labelStats[l]
    }));

    // Build sorted per-button list
    const buttonStatsList = Object.values(buttonStats)
      .sort((a, b) => b.total - a.total)
      .map(bs => ({
        ...bs,
        successRate: bs.positive + bs.negative > 0 ? Math.round((bs.positive / (bs.positive + bs.negative)) * 100) : (bs.total > 0 ? 50 : 0),
        byPlayerList: Object.values(bs.byPlayer).sort((a, b) => b.total - a.total)
      }));

    // Action category % breakdown
    const grandTotal = events.length;
    const actionCategoryList = Object.keys(actionCategoryTotals)
      .map(act => {
        const d = actionCategoryTotals[act];
        const btn = buttons.find(b => b.action_type.toLowerCase() === act.toLowerCase());
        return {
          name: act,
          color: btn?.color || '#3b82f6',
          total: d.total,
          positive: d.positive,
          negative: d.negative,
          pct: grandTotal > 0 ? Math.round((d.total / grandTotal) * 100) : 0,
          successRate: d.positive + d.negative > 0 ? Math.round((d.positive / (d.positive + d.negative)) * 100) : 50
        };
      })
      .sort((a, b) => b.total - a.total);

    return {
      actionFrequencies,
      categorySuccessList,
      playersPerformanceList,
      zoneFrequencies,
      labelFrequencies,
      buttonStatsList,
      actionCategoryList,
      teamComparison: [
        { name: 'Our Team', count: usActionsCount },
        { name: 'Opponent', count: opponentActionsCount }
      ]
    };
  }, [events, selectedDivision, buttons]);

  // Add Button Group Config
  const handleAddGroup = (groupName: string) => {
    const newGrp: TagButtonGroup = {
      id: `grp-${Date.now()}`,
      template_id: selectedTemplateId,
      name: groupName,
      order_index: buttonGroups.filter(g => g.template_id === selectedTemplateId).length
    };

    const updated = [...buttonGroups, newGrp];
    setButtonGroups(updated);
    if (!isSupabaseConfigured) {
      localStorage.setItem('mock_button_groups', JSON.stringify(updated));
      toast.success('Grupo de botones creado');
    }
  };

  // Add Tag Button Config
  const handleAddButton = (groupId: string, btnData: any) => {
    const newBtn: TagButton = {
      id: `btn-${Date.now()}`,
      group_id: groupId,
      ...btnData,
      order_index: buttons.filter(b => b.group_id === groupId).length,
    };

    const updated = [...buttons, newBtn];
    setButtons(updated);

    if (!isSupabaseConfigured) {
      localStorage.setItem('mock_buttons', JSON.stringify(updated));
      toast.success('Botón agregado a la plantilla');
    }
  };

  // Create Tagging Template
  const handleCreateTemplate = (name: string, sport: 'rugby' | 'hockey') => {
    const newTpl: TaggingTemplate = {
      id: `tpl-${Date.now()}`,
      club_id: user?.organizationId || '11111111-1111-1111-1111-111111111111',
      name,
      sport,
      is_default: false,
      team_id: selectedDivision
    };

    const updated = [...templates, newTpl];
    setTemplates(updated);
    setSelectedTemplateId(newTpl.id);

    if (!isSupabaseConfigured) {
      localStorage.setItem('mock_tagging_templates', JSON.stringify(updated));
      toast.success('Nueva plantilla creada');
    }
  };

  const handleResetTemplates = () => {
    localStorage.removeItem('mock_buttons');
    localStorage.removeItem('mock_button_groups');
    localStorage.removeItem('mock_tagging_templates');
    toast.success('Configuración de plantillas restablecida. Recargando...');
    setTimeout(() => {
      window.location.reload();
    }, 1000);
  };

  // Delete tag button
  const handleDeleteButton = (btnId: string) => {
    const updated = buttons.filter(b => b.id !== btnId);
    setButtons(updated);
    if (!isSupabaseConfigured) {
      localStorage.setItem('mock_buttons', JSON.stringify(updated));
      toast.success('Button deleted');
    }
  };

  // Delete button group
  const handleDeleteGroup = (groupId: string) => {
    const updatedG = buttonGroups.filter(g => g.id !== groupId);
    const updatedB = buttons.filter(b => b.group_id !== groupId);
    setButtonGroups(updatedG);
    setButtons(updatedB);
    if (!isSupabaseConfigured) {
      localStorage.setItem('mock_button_groups', JSON.stringify(updatedG));
      localStorage.setItem('mock_buttons', JSON.stringify(updatedB));
      toast.success('Group and associated buttons deleted');
    }
  };

  // Computed list of buttons in active template
  const activeTemplateButtons = useMemo(() => {
    const activeGroups = buttonGroups.filter(g => g.template_id === selectedTemplateId);
    const activeGroupIds = activeGroups.map(g => g.id);
    return buttons.filter(b => activeGroupIds.includes(b.group_id));
  }, [buttonGroups, buttons, selectedTemplateId]);

  return (
    <div className="video-tagging-page" style={{ color: '#fff', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* 1. Header with Connection state & Selector */}
      <div className="flex-row justify-between items-center" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.8rem', fontWeight: 600 }}>Etiquetado de Video de Partidos</h2>
          <p className="text-gray-400" style={{ margin: 0, fontSize: '0.9rem' }}>
            Etiquetá eventos tácticos en tiempo real sobre el reproductor de YouTube, asigná atajos y analizá métricas de rendimiento.
          </p>
        </div>
        
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          {/* Dev/DB indicator */}
          <div style={{ 
            display: 'flex', gap: '0.4rem', alignItems: 'center', 
            backgroundColor: isSupabaseConfigured ? 'rgba(16, 185, 129, 0.1)' : 'rgba(245, 158, 11, 0.1)', 
            padding: '0.4rem 0.8rem', borderRadius: '8px', 
            border: isSupabaseConfigured ? '1px solid #10b981' : '1px solid #f59e0b',
            fontSize: '0.8rem'
          }}>
            {isSupabaseConfigured ? (
              <>
                <CheckCircle size={14} color="#10b981" />
                <span style={{ color: '#10b981', fontWeight: 500 }}>Conectado</span>
              </>
            ) : (
              <>
                <AlertTriangle size={14} color="#f59e0b" />
                <span style={{ color: '#f59e0b', fontWeight: 500 }}>Modo Offline (Almacenamiento Local)</span>
              </>
            )}
          </div>
          
          <button 
            onClick={() => setShowCreateMatch(true)} 
            className="btn-primary" 
            style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', padding: '0.5rem 1rem', fontSize: '0.9rem' }}
          >
            <Plus size={16} /> Nuevo Video de Partido
          </button>
        </div>
      </div>

      {/* Create Match Modal Popup */}
      {showCreateMatch && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 100, padding: '1rem'
        }}>
          <div className="card" style={{ 
            width: '100%', 
            maxWidth: '500px', 
            maxHeight: 'calc(100vh - 2rem)', 
            overflowY: 'auto', 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '1.25rem' 
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>Registrar URL de Partido de YouTube</h3>
              <button onClick={() => setShowCreateMatch(false)} className="btn-secondary" style={{ padding: '0.25rem', border: 'none', background: 'transparent' }}>
                <X size={20} />
              </button>
            </div>
            
            <div className="field">
              <label>Nombre del Club/Equipo Rival</label>
              <input 
                type="text" 
                placeholder="ej. San Isidro Club" 
                value={newMatchOpponent}
                onChange={e => setNewMatchOpponent(e.target.value)}
              />
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="field">
                <label>Fecha del Partido</label>
                <input 
                  type="date" 
                  value={newMatchDate}
                  onChange={e => setNewMatchDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Competencia</label>
                <input 
                  type="text" 
                  placeholder="ej. Copa de Campeones" 
                  value={newMatchCompetition}
                  onChange={e => setNewMatchCompetition(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label>Enlace de Video de YouTube</label>
              <input 
                type="text" 
                placeholder="ej. https://www.youtube.com/watch?v=..." 
                value={newMatchUrl}
                onChange={e => setNewMatchUrl(e.target.value)}
              />
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Soporta enlaces estándar, incrustados o acortados.</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
              <button onClick={() => setShowCreateMatch(false)} className="btn-secondary">Cancelar</button>
              <button onClick={handleCreateMatch} className="btn-primary">Registrar y Cargar Partido</button>
            </div>
          </div>
        </div>
      )}

      {/* Individual Play Event Details Modal */}
      {triggeringBtn && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 999, padding: '1rem'
        }}>
          <div className="card" style={{ 
            width: '100%', 
            maxWidth: '500px', 
            maxHeight: 'calc(100vh - 2rem)', 
            overflowY: 'auto', 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '1.25rem', 
            border: `1px solid ${triggeringBtn.color || '#3b82f6'}` 
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '0.5rem' }}>
              <h3 style={{ margin: 0, color: triggeringBtn.color || '#3b82f6' }}>Registrar Jugada: {triggeringBtn.name}</h3>
              <button onClick={() => setTriggeringBtn(null)} className="btn-secondary" style={{ padding: '0.25rem', border: 'none', background: 'transparent' }}>
                <X size={20} />
              </button>
            </div>

            {/* Team selection */}
            <div className="field">
              <label>Equipo Relacionado</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button 
                  type="button"
                  onClick={() => setTriggerTeam('us')}
                  className={`btn-secondary ${triggerTeam === 'us' ? 'active' : ''}`}
                  style={{ 
                    flex: 1, padding: '0.5rem', fontSize: '0.85rem',
                    backgroundColor: triggerTeam === 'us' ? 'rgba(59,130,246,0.15)' : 'transparent',
                    borderColor: triggerTeam === 'us' ? '#3b82f6' : 'rgba(255,255,255,0.1)'
                  }}
                >
                  Nuestro Equipo
                </button>
                <button 
                  type="button"
                  onClick={() => setTriggerTeam('opponent')}
                  className={`btn-secondary ${triggerTeam === 'opponent' ? 'active' : ''}`}
                  style={{ 
                    flex: 1, padding: '0.5rem', fontSize: '0.85rem',
                    backgroundColor: triggerTeam === 'opponent' ? 'rgba(248,113,113,0.15)' : 'transparent',
                    borderColor: triggerTeam === 'opponent' ? '#f87171' : 'rgba(255,255,255,0.1)'
                  }}
                >
                  Rival
                </button>
              </div>
            </div>

            {/* Player Selection */}
            <div className="field">
              <label>Atleta / Jugador {triggeringBtn.requires_player && <span style={{ color: '#f87171' }}>*</span>}</label>
              <select 
                value={triggerPlayerId} 
                onChange={e => setTriggerPlayerId(e.target.value)}
                style={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)' }}
              >
                <option value="">-- Seleccionar Atleta (Opcional) --</option>
                {players.map(p => (
                  <option key={p.id} value={p.id}>{p.full_name} ({p.position})</option>
                ))}
              </select>
            </div>

            {/* Current Active Situations */}
            <div className="field">
              <label>Situaciones Activas / Jerarquía</label>
              <input 
                type="text" 
                placeholder="ej. Ataque, Scrum"
                value={triggerSituations}
                onChange={e => setTriggerSituations(e.target.value)}
              />
              <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>Completado automáticamente con las situaciones activas en la botonera.</span>
            </div>

            {/* Result Selection */}
            <div className="field">
              <label>Resultado de la Jugada</label>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                {[
                  { value: 'positive', label: 'Ganado', color: '#10b981' },
                  { value: 'neutral', label: 'Neutral', color: '#64748b' },
                  { value: 'negative', label: 'Perdido', color: '#ef4444' }
                ].map(res => (
                  <button
                    key={res.value}
                    type="button"
                    onClick={() => setTriggerResult(res.value as any)}
                    className={`btn-secondary ${triggerResult === res.value ? 'active' : ''}`}
                    style={{
                      flex: 1, padding: '0.5rem', fontSize: '0.8rem',
                      backgroundColor: triggerResult === res.value ? `${res.color}20` : 'transparent',
                      borderColor: triggerResult === res.value ? res.color : 'rgba(255,255,255,0.1)',
                      color: triggerResult === res.value ? '#fff' : '#94a3b8'
                    }}
                  >
                    {res.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 2D Field Map – Coordinate Tagger */}
            <div className="field">
              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>📍 Ubicación en el Campo</span>
                {triggerZoneCoords && (
                  <button
                    type="button"
                    onClick={() => setTriggerZoneCoords('')}
                    style={{ border: 'none', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontSize: '0.75rem' }}
                  >
                    ✕ Limpiar
                  </button>
                )}
              </label>
              <div
                style={{ position: 'relative', width: '100%', borderRadius: '8px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)', cursor: 'crosshair', userSelect: 'none' }}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = ((e.clientX - rect.left) / rect.width * 100).toFixed(1);
                  const y = ((e.clientY - rect.top) / rect.height * 100).toFixed(1);
                  setTriggerZoneCoords(`${x},${y}`);
                }}
              >
                {/* SVG Pitch */}
                {activeSport === 'rugby' ? (
                  <svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', display: 'block', backgroundColor: '#14532d' }}>
                    {/* Rugby Field */}
                    <rect x="0" y="0" width="400" height="260" fill="#166534" />
                    {/* Pitch stripes */}
                    {[0,1,2,3,4,5,6,7,8,9].map(i => (
                      <rect key={i} x={i*40} y="0" width="20" height="260" fill="rgba(0,0,0,0.06)" />
                    ))}
                    {/* Field boundary */}
                    <rect x="30" y="10" width="340" height="240" fill="none" stroke="white" strokeWidth="1.5" />
                    {/* In-goals */}
                    <rect x="30" y="10" width="40" height="240" fill="rgba(255,255,255,0.04)" stroke="white" strokeWidth="1" />
                    <rect x="330" y="10" width="40" height="240" fill="rgba(255,255,255,0.04)" stroke="white" strokeWidth="1" />
                    {/* 22m lines */}
                    <line x1="110" y1="10" x2="110" y2="250" stroke="white" strokeWidth="1" strokeDasharray="4,3" />
                    <line x1="290" y1="10" x2="290" y2="250" stroke="white" strokeWidth="1" strokeDasharray="4,3" />
                    {/* 10m lines */}
                    <line x1="155" y1="10" x2="155" y2="250" stroke="white" strokeWidth="0.7" strokeDasharray="2,4" opacity="0.6" />
                    <line x1="245" y1="10" x2="245" y2="250" stroke="white" strokeWidth="0.7" strokeDasharray="2,4" opacity="0.6" />
                    {/* Halfway */}
                    <line x1="200" y1="10" x2="200" y2="250" stroke="white" strokeWidth="1.5" />
                    {/* Labels */}
                    <text x="200" y="140" textAnchor="middle" fill="rgba(255,255,255,0.3)" fontSize="12" fontFamily="sans-serif">Mediocampo</text>
                    <text x="75" y="140" textAnchor="middle" fill="rgba(255,255,255,0.25)" fontSize="9" fontFamily="sans-serif">IN-GOAL</text>
                    <text x="325" y="140" textAnchor="middle" fill="rgba(255,255,255,0.25)" fontSize="9" fontFamily="sans-serif">IN-GOAL</text>
                    <text x="130" y="140" textAnchor="middle" fill="rgba(255,255,255,0.2)" fontSize="8" fontFamily="sans-serif">22m</text>
                    <text x="270" y="140" textAnchor="middle" fill="rgba(255,255,255,0.2)" fontSize="8" fontFamily="sans-serif">22m</text>
                    {/* Crosshair marker */}
                    {triggerZoneCoords && (() => {
                      const [cx, cy] = triggerZoneCoords.split(',').map(Number);
                      const px = cx / 100 * 400;
                      const py = cy / 100 * 260;
                      return (
                        <g>
                          <circle cx={px} cy={py} r="7" fill="#ef4444" opacity="0.9" />
                          <line x1={px-12} y1={py} x2={px+12} y2={py} stroke="white" strokeWidth="1.5" />
                          <line x1={px} y1={py-12} x2={px} y2={py+12} stroke="white" strokeWidth="1.5" />
                        </g>
                      );
                    })()}
                  </svg>
                ) : (
                  <svg viewBox="0 0 400 280" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', display: 'block', backgroundColor: '#166534' }}>
                    {/* Hockey Pitch */}
                    <rect x="0" y="0" width="400" height="280" fill="#1a7a3c" />
                    {[0,1,2,3,4,5,6,7,8,9].map(i => (
                      <rect key={i} x={i*40} y="0" width="20" height="280" fill="rgba(0,0,0,0.05)" />
                    ))}
                    <rect x="20" y="10" width="360" height="260" fill="none" stroke="white" strokeWidth="1.5" />
                    {/* 23m lines */}
                    <line x1="110" y1="10" x2="110" y2="270" stroke="white" strokeWidth="1" strokeDasharray="4,3" />
                    <line x1="290" y1="10" x2="290" y2="270" stroke="white" strokeWidth="1" strokeDasharray="4,3" />
                    {/* Halfway */}
                    <line x1="200" y1="10" x2="200" y2="270" stroke="white" strokeWidth="1.5" />
                    {/* Shooting circles (D) */}
                    <ellipse cx="20" cy="140" rx="65" ry="75" fill="rgba(255,255,255,0.05)" stroke="white" strokeWidth="1" />
                    <ellipse cx="380" cy="140" rx="65" ry="75" fill="rgba(255,255,255,0.05)" stroke="white" strokeWidth="1" />
                    {/* Goal posts */}
                    <rect x="15" y="115" width="8" height="50" fill="white" />
                    <rect x="377" y="115" width="8" height="50" fill="white" />
                    <text x="200" y="145" textAnchor="middle" fill="rgba(255,255,255,0.3)" fontSize="12" fontFamily="sans-serif">Mediocampo</text>
                    <text x="60" y="145" textAnchor="middle" fill="rgba(255,255,255,0.2)" fontSize="9" fontFamily="sans-serif">Círculo D</text>
                    <text x="340" y="145" textAnchor="middle" fill="rgba(255,255,255,0.2)" fontSize="9" fontFamily="sans-serif">Círculo D</text>
                    {triggerZoneCoords && (() => {
                      const [cx, cy] = triggerZoneCoords.split(',').map(Number);
                      const px = cx / 100 * 400;
                      const py = cy / 100 * 280;
                      return (
                        <g>
                          <circle cx={px} cy={py} r="7" fill="#ef4444" opacity="0.9" />
                          <line x1={px-12} y1={py} x2={px+12} y2={py} stroke="white" strokeWidth="1.5" />
                          <line x1={px} y1={py-12} x2={px} y2={py+12} stroke="white" strokeWidth="1.5" />
                        </g>
                      );
                    })()}
                  </svg>
                )}
              </div>
              {triggerZoneCoords ? (
                <span style={{ fontSize: '0.72rem', color: '#22c55e', marginTop: '0.25rem', display: 'block' }}>
                  ✓ Coordenadas: X {parseFloat(triggerZoneCoords.split(',')[0]).toFixed(0)}% – Y {parseFloat(triggerZoneCoords.split(',')[1]).toFixed(0)}%
                </span>
              ) : (
                <span style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.25rem', display: 'block' }}>
                  Hacé clic en el campo para marcar la ubicación de la jugada.
                </span>
              )}
            </div>

            {/* Coaching notes */}
            <div className="field">
              <label>Notas del Entrenador / Detalles</label>
              <textarea 
                rows={2}
                placeholder="Detalles del tackle, resultado de la jugada, infracción cometida..."
                value={triggerNotes}
                onChange={e => setTriggerNotes(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.25rem' }}>
              <button type="button" onClick={() => setTriggeringBtn(null)} className="btn-secondary">Cancelar</button>
              <button 
                type="button" 
                onClick={handleConfirmTriggerLog} 
                className="btn-primary"
                style={{ backgroundColor: triggeringBtn.color || '#3b82f6', border: 'none' }}
              >
                Registrar Evento a las {formatTime(triggerTimestamp)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Top bar controllers for Match and Template select */}
      <div className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1.25rem', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', flex: 1 }}>
          <div className="field" style={{ minWidth: '250px', flex: 1 }}>
            <label style={{ display: 'flex', gap: '0.3rem', alignItems: 'center', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              <Video size={12} /> Análisis de Partido Activo
            </label>
            <select 
              value={selectedMatchId} 
              onChange={e => setSelectedMatchId(e.target.value)}
              style={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)' }}
            >
              <option value="">-- Seleccionar Partido Registrado --</option>
              {matches.map(m => (
                <option key={m.id} value={m.id}>
                  {m.date} - vs {m.opponent} ({m.competition})
                </option>
              ))}
            </select>
          </div>

          <div className="field" style={{ minWidth: '200px', flex: 1 }}>
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              <span style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                <Settings size={12} /> Plantilla de Etiquetado
              </span>
              {!isSupabaseConfigured && (
                <button 
                  onClick={handleResetTemplates} 
                  style={{ border: 'none', background: 'transparent', color: '#f59e0b', fontSize: '0.7rem', cursor: 'pointer', padding: 0 }}
                  title="Restablece las plantillas por defecto"
                >
                  Restablecer por Defecto
                </button>
              )}
            </label>
            <select 
              value={selectedTemplateId} 
              onChange={e => setSelectedTemplateId(e.target.value)}
              style={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)' }}
            >
              <option value="">-- Seleccionar Plantilla --</option>
              {templates.filter(t => t.sport === activeSport).map(t => (
                <option key={t.id} value={t.id}>{t.name} {t.is_default ? '(Predeterminada)' : ''}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Action views tabs */}
        <div style={{ display: 'flex', gap: '0.5rem', alignSelf: 'flex-end' }}>
          <button 
            onClick={() => setActiveTab('tagging')} 
            className={`btn-secondary ${activeTab === 'tagging' ? 'active' : ''}`}
            style={{ 
              padding: '0.5rem 1rem', fontSize: '0.9rem',
              backgroundColor: activeTab === 'tagging' ? 'rgba(59,130,246,0.15)' : 'transparent',
              borderColor: activeTab === 'tagging' ? '#3b82f6' : 'rgba(255,255,255,0.1)'
            }}
          >
            Video y Etiquetado
          </button>
          
          <button 
            onClick={() => setActiveTab('stats')} 
            className={`btn-secondary ${activeTab === 'stats' ? 'active' : ''}`}
            style={{ 
              padding: '0.5rem 1rem', fontSize: '0.9rem',
              backgroundColor: activeTab === 'stats' ? 'rgba(59,130,246,0.15)' : 'transparent',
              borderColor: activeTab === 'stats' ? '#3b82f6' : 'rgba(255,255,255,0.1)'
            }}
          >
            Estadísticas
          </button>

          {canWriteModule('video-tagging') && (
            <button 
              onClick={() => setActiveTab('template_config')} 
              className={`btn-secondary ${activeTab === 'template_config' ? 'active' : ''}`}
              style={{ 
                padding: '0.5rem 1rem', fontSize: '0.9rem',
                backgroundColor: activeTab === 'template_config' ? 'rgba(59,130,246,0.15)' : 'transparent',
                borderColor: activeTab === 'template_config' ? '#3b82f6' : 'rgba(255,255,255,0.1)'
              }}
            >
              Configurar Botonera
            </button>
          )}

          <button 
            onClick={() => setActiveTab('ai_reports')} 
            className={`btn-secondary ${activeTab === 'ai_reports' ? 'active' : ''}`}
            style={{ 
              display: 'flex', alignItems: 'center', gap: '0.4rem',
              padding: '0.5rem 1rem', fontSize: '0.9rem', fontWeight: 600,
              backgroundColor: activeTab === 'ai_reports' ? 'rgba(167,139,250,0.15)' : 'transparent',
              borderColor: activeTab === 'ai_reports' ? '#a78bfa' : 'rgba(255,255,255,0.1)',
              color: activeTab === 'ai_reports' ? '#a78bfa' : undefined
            }}
          >
            <Sparkles size={14} />
            Informes IA
          </button>
        </div>
      </div>

      {/* Check Match Loaded state */}
      {!selectedMatchId ? (
        <div className="card" style={{ padding: '4rem 2rem', textAlign: 'center', background: 'rgba(30,41,59,0.3)', borderStyle: 'dashed' }}>
          <Video size={48} style={{ opacity: 0.3, margin: '0 auto 1rem' }} />
          <h3 style={{ margin: '0 0 0.5rem 0', fontWeight: 600 }}>Ningún Video de Partido Seleccionado</h3>
          <p className="text-gray-400" style={{ maxWidth: '450px', margin: '0 auto 1.5rem', fontSize: '0.95rem' }}>
            Seleccioná un partido existente desde el menú superior o registrá una nueva URL de YouTube.
          </p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
            <button onClick={() => setShowCreateMatch(true)} className="btn-primary">Registrar Nuevo Video</button>
          </div>
        </div>
      ) : (
        <>
          {/* TAB 1: TAGGING VIEW (Grid) */}
          {activeTab === 'tagging' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              
              {/* Row 1: Left: YT Video Player | Right: Control Center (Botonera) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 1.4fr) minmax(280px, 1fr)', gap: '1.5rem' }}>
                
                <VideoPlayer
                  isPlaying={isPlaying}
                  currentTime={currentTime}
                  playbackRate={playbackRate}
                  videoDuration={videoDuration}
                  effectiveDuration={effectiveDuration}
                  activeSport={activeSport}
                  activeMatch={activeMatch}
                  onPlayPause={handlePlayPause}
                  onSeek={handleSeek}
                  onSpeedChange={handleSpeedChange}
                  onSyncKickoff={handleSetVideoStartOffset}
                  onSyncPeriodMarker={handleSyncPeriodMarker}
                />
 
                {/* Right Side: Quick Bind + Tagger Control Center (Botonera) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  {/* Dynamic Button template group layouts */}
                  <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                       <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                          <h3 style={{ margin: 0 }}>Centro de Control de Etiquetado</h3>
                          {liveBallInPlaySeconds > 0 && (
                            <span 
                              style={{ 
                                fontSize: '0.75rem', padding: '0.15rem 0.5rem', borderRadius: '4px',
                                backgroundColor: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', color: '#34d399',
                                fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.25rem'
                              }}
                              title="Tiempo total acumulado de pelota viva en juego"
                            >
                              🟢 Pelota en Juego: {formatTime(liveBallInPlaySeconds)}
                            </span>
                          )}
                        </div>
                        {/* Compact Active Context Indicators */}
                        {(activePlayerId || activeZone || activeTeamType || queuedLabels.length > 0) && (
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.5rem', alignItems: 'center' }}>
                            {activePlayerId && (
                              <span 
                                style={{ 
                                  fontSize: '0.75rem', padding: '0.15rem 0.4rem', borderRadius: '4px',
                                  backgroundColor: 'rgba(96,165,250,0.1)', border: '1px solid rgba(96,165,250,0.3)', color: '#60a5fa',
                                  display: 'flex', alignItems: 'center', gap: '0.2rem'
                                }}
                              >
                                👤 {players.find(p => p.id === activePlayerId)?.full_name || 'Atleta'}
                                <button 
                                  onClick={() => setActivePlayerId('')} 
                                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#60a5fa', fontSize: '0.75rem', padding: 0 }}
                                >
                                  &times;
                                </button>
                              </span>
                            )}

                            {activeTeamType && (
                              <span 
                                style={{ 
                                  fontSize: '0.75rem', padding: '0.15rem 0.4rem', borderRadius: '4px',
                                  backgroundColor: activeTeamType === 'us' ? 'rgba(59,130,246,0.1)' : 'rgba(239,68,68,0.1)',
                                  border: activeTeamType === 'us' ? '1px solid rgba(59,130,246,0.3)' : '1px solid rgba(239,68,68,0.3)',
                                  color: activeTeamType === 'us' ? '#60a5fa' : '#f87171',
                                  display: 'flex', alignItems: 'center', gap: '0.2rem'
                                }}
                              >
                                👥 {activeTeamType === 'us' ? 'Nosotros' : 'Rival'}
                                <button 
                                  onClick={() => setActiveTeamType(null)} 
                                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: activeTeamType === 'us' ? '#60a5fa' : '#f87171', fontSize: '0.75rem', padding: 0 }}
                                >
                                  &times;
                                </button>
                              </span>
                            )}

                            {activeZone && (
                              <span 
                                style={{ 
                                  fontSize: '0.75rem', padding: '0.15rem 0.4rem', borderRadius: '4px',
                                  backgroundColor: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', color: '#34d399',
                                  display: 'flex', alignItems: 'center', gap: '0.2rem'
                                }}
                              >
                                📍 {activeZone}
                                <button 
                                  onClick={() => setActiveZone('')} 
                                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#34d399', fontSize: '0.75rem', padding: 0 }}
                                >
                                  &times;
                                </button>
                              </span>
                            )}

                            {queuedLabels.map((lbl, idx) => (
                              <span 
                                key={idx}
                                style={{ 
                                  fontSize: '0.75rem', padding: '0.15rem 0.4rem', borderRadius: '4px',
                                  backgroundColor: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', color: '#f59e0b',
                                  display: 'flex', alignItems: 'center', gap: '0.25rem'
                                }}
                              >
                                🏷️ {lbl.label_value}
                                <button 
                                  onClick={() => setQueuedLabels(prev => prev.filter((_, i) => i !== idx))}
                                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 0, color: '#f59e0b', fontSize: '0.75rem', fontWeight: 'bold' }}
                                >
                                  &times;
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 500 }}>
                        Atajos de Teclado Activos
                      </span>
                    </div>

                    {buttonGroups.filter(g => g.template_id === selectedTemplateId).length === 0 ? (
                      <div style={{ textAlign: 'center', color: '#94a3b8', padding: '3rem 1rem' }}>
                        <AlertTriangle size={32} style={{ opacity: 0.3, margin: '0 auto 1rem' }} />
                        <p style={{ margin: 0 }}>No hay botones configurados en esta plantilla.</p>
                        {canWriteModule('video-tagging') && (
                          <button 
                            onClick={() => setActiveTab('template_config')} 
                            className="btn-secondary" 
                            style={{ marginTop: '1rem', fontSize: '0.8rem' }}
                          >
                            Agregar Grupos de Botones
                          </button>
                        )}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        {buttonGroups.filter(g => g.template_id === selectedTemplateId).map(group => {
                          const groupBtns = buttons.filter(b => b.group_id === group.id);
                          const isGroupDropTarget = dropTarget?.groupId === group.id && dropTarget.btnId === '__end__';
                          return (
                            <div
                              key={group.id}
                              style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
                              onDragOver={e => handleGroupDragOver(e, group.id)}
                              onDrop={e => handleGroupDrop(e, group.id)}
                            >
                              <h4 
                                onClick={() => setCollapsedGroups(prev => ({ ...prev, [group.id]: !prev[group.id] }))}
                                style={{
                                  margin: 0, fontSize: '0.8rem', color: '#94a3b8',
                                  textTransform: 'uppercase', letterSpacing: '0.5px',
                                  borderBottom: isGroupDropTarget ? '2px dashed #60a5fa' : undefined,
                                  paddingBottom: isGroupDropTarget ? '0.25rem' : undefined,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  userSelect: 'none',
                                  padding: '0.25rem 0'
                                }}
                                title="Click para colapsar/expandir grupo"
                              >
                                <span>{group.name}</span>
                                <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                  {collapsedGroups[group.id] ? '▶ EXPANDIR' : '▼ COLAPSAR'}
                                </span>
                              </h4>

                              {!collapsedGroups[group.id] && (
                                <div
                                  style={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    gap: '0.5rem',
                                    minHeight: groupBtns.length === 0 ? '52px' : undefined,
                                    border: groupBtns.length === 0 && isGroupDropTarget
                                      ? '2px dashed rgba(96,165,250,0.4)'
                                      : groupBtns.length === 0 && dragActive
                                      ? '1px dashed rgba(255,255,255,0.1)'
                                      : undefined,
                                    borderRadius: '8px',
                                    padding: groupBtns.length === 0 ? '0.5rem' : undefined,
                                    transition: 'border 0.15s',
                                  }}
                                >
                                {groupBtns.map(btn => {
                                  const bType = btn.button_type || 'event';

                                  let isActive = false;
                                  if (bType === 'event') {
                                    isActive = btn.action_type === 'state' && activeStates.includes(btn.id);
                                  } else if (bType === 'label') {
                                    isActive = btn.label_behavior === 'apply_to_next_event' &&
                                      queuedLabels.some(l => l.label_group === btn.label_group && l.label_value === btn.label_value);
                                  } else if (bType === 'player') {
                                    const playerObj = players.find(p => p.full_name.toLowerCase() === btn.name.toLowerCase());
                                    isActive = activePlayerId === playerObj?.id;
                                  } else if (bType === 'team') {
                                    const isUs = btn.name.toLowerCase().includes('nosotros') || btn.name.toLowerCase().includes('our') || btn.name.toLowerCase().includes('mi');
                                    isActive = isUs ? activeTeamType === 'us' : activeTeamType === 'opponent';
                                  } else if (bType === 'zone') {
                                    isActive = activeZone === btn.name;
                                  }

                                  const btnColor = btn.color || '#3b82f6';
                                  const isDragging = dragActive === btn.id;
                                  const isBefore = dropTarget?.btnId === btn.id && dropTarget.position === 'before';
                                  const isAfter  = dropTarget?.btnId === btn.id && dropTarget.position === 'after';

                                  return (
                                    <div
                                      key={btn.id}
                                      style={{
                                        position: 'relative',
                                        // Left insert bar
                                        borderLeft: isBefore ? '3px solid #60a5fa' : '3px solid transparent',
                                        // Right insert bar
                                        borderRight: isAfter ? '3px solid #60a5fa' : '3px solid transparent',
                                        borderRadius: '8px',
                                        transition: 'border 0.1s',
                                      }}
                                    >
                                      <button
                                        draggable
                                        onDragStart={e => handleBtnDragStart(e, btn.id)}
                                        onDragOver={e => handleBtnDragOver(e, btn.id, group.id)}
                                        onDrop={handleBtnDrop}
                                        onDragEnd={handleBtnDragEnd}
                                        onClick={() => !isDragging && triggerTaggingButton(btn)}
                                        className="btn-secondary"
                                        title={`${btn.name}${btn.keyboard_shortcut ? ` [${btn.keyboard_shortcut}]` : ''}`}
                                        style={{
                                          border: `1px solid ${btnColor}`,
                                          padding: '0.6rem 0.4rem',
                                          borderRadius: '8px',
                                          width: '130px',
                                          backgroundColor: isDragging
                                            ? `${btnColor}08`
                                            : isActive ? btnColor : 'transparent',
                                          boxShadow: isDragging ? 'none'
                                            : isActive ? `0 0 15px ${btnColor}80` : 'none',
                                          opacity: isDragging ? 0.35 : 1,
                                          position: 'relative',
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          minHeight: '52px',
                                          transition: 'opacity 0.15s, box-shadow 0.15s',
                                          cursor: 'grab',
                                        }}
                                        onMouseEnter={e => {
                                          if (!isActive && !isDragging) {
                                            e.currentTarget.style.backgroundColor = `${btnColor}15`;
                                            e.currentTarget.style.boxShadow = `0 0 10px ${btnColor}30`;
                                          }
                                        }}
                                        onMouseLeave={e => {
                                          if (!isActive && !isDragging) {
                                            e.currentTarget.style.backgroundColor = 'transparent';
                                            e.currentTarget.style.boxShadow = 'none';
                                          }
                                        }}
                                      >
                                        {/* Drag handle dots */}
                                        <span style={{
                                          position: 'absolute', top: '3px', left: '4px',
                                          fontSize: '0.55rem', color: '#475569',
                                          lineHeight: 1, userSelect: 'none', pointerEvents: 'none',
                                        }}>⠿</span>

                                        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#fff', textAlign: 'center', zIndex: 2 }}>
                                          {btn.name}
                                        </span>
                                        {(!bType || bType === 'event') ? (
                                          <span style={{ fontSize: '0.65rem', color: '#94a3b8', marginTop: '1px', opacity: 0.75, zIndex: 2 }}>
                                            -{btn.clip_start_offset}s / +{btn.clip_end_offset}s
                                          </span>
                                        ) : (
                                          <span style={{ fontSize: '0.6rem', color: '#94a3b8', marginTop: '2px', opacity: 0.8, textTransform: 'capitalize', zIndex: 2 }}>
                                            ({btn.button_type === 'team' ? 'equipo' : btn.button_type === 'player' ? 'atleta' : btn.button_type === 'zone' ? 'zona' : 'etiqueta'})
                                          </span>
                                        )}
                                        {btn.keyboard_shortcut && (
                                          <span style={{
                                            position: 'absolute', top: '2px', right: '4px',
                                            fontSize: '0.65rem', color: '#94a3b8', fontWeight: 700,
                                            textTransform: 'uppercase', opacity: 0.65,
                                          }}>
                                            {btn.keyboard_shortcut}
                                          </span>
                                        )}
                                      </button>
                                    </div>
                                  );
                                })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

              </div>

              {/* Row 2: Interactive Swimlanes Play Timeline + Inspector */}
              <LineaDeTiempo
                events={events}
                filteredEvents={filteredEvents}
                buttons={buttons}
                buttonGroups={buttonGroups}
                players={players}
                effectiveDuration={effectiveDuration}
                activeSport={activeSport}
                selectedDivision={selectedDivision}
                currentTime={currentTime}
                selectedEventId={selectedEventId}
                setSelectedEventId={setSelectedEventId}
                onSeek={(t) => handleJumpTo(t, 3)}
                onDeleteEvent={handleDeleteEvent}
                onExportCSV={handleExportCSV}
                videoStartOffset={activeMatch?.video_start_offset || 0}
                searchNotes={searchNotes}
                setSearchNotes={setSearchNotes}
                filterPlayerId={filterPlayerId}
                setFilterPlayerId={setFilterPlayerId}
                filterActionType={filterActionType}
                setFilterActionType={setFilterActionType}
                filterTeamType={filterTeamType}
                setFilterTeamType={setFilterTeamType}
                filterPeriod={filterPeriod}
                setFilterPeriod={setFilterPeriod}
                swimlanes={swimlanes}
              />
            </div>
          )}

          {/* TAB 2: STATISTICS & CHARTS VIEW */}
          {activeTab === 'stats' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <Estadisticas
                events={events}
                filteredEvents={filteredEvents}
                buttons={buttons}
                players={players}
                activeSport={activeSport}
                selectedDivision={selectedDivision}
                onJumpTo={(t) => handleJumpTo(t, 3)}
              />
            </div>
          )}

          {/* TAB 3: TEMPLATE CUSTOMIZER VIEW */}
          {activeTab === 'template_config' && canWriteModule('video-tagging') && (
            <ConstructorPlantilla
              buttonGroups={buttonGroups}
              buttons={buttons}
              templates={templates}
              selectedTemplateId={selectedTemplateId}
              setSelectedTemplateId={setSelectedTemplateId}
              activeSport={activeSport}
              onAddGroup={handleAddGroup}
              onDeleteGroup={handleDeleteGroup}
              onAddButton={handleAddButton}
              onDeleteButton={handleDeleteButton}
              onCreateTemplate={handleCreateTemplate}
            />
          )}

          {/* TAB 4: AI REPORTS */}
          {activeTab === 'ai_reports' && (
            <ReportesIA 
              events={events} 
              buttons={buttons} 
              players={players} 
              activeMatch={activeMatch} 
              teamLabel={activeTeamInfo?.name} 
              activeSport={activeSport}
            />
          )}
        </>
      )}

      {/* Floating Hover Tooltip for Timeline Events */}
      {hoveredEvent && (
        <div style={{
          position: 'fixed',
          top: tooltipPos.y,
          left: tooltipPos.x + 15,
          backgroundColor: '#0f172a',
          border: '1px solid rgba(255,255,255,0.15)',
          borderRadius: '8px',
          padding: '0.5rem 0.75rem',
          boxShadow: '0 10px 15px -3px rgba(0,0,0,0.5)',
          zIndex: 9999,
          pointerEvents: 'none',
          fontSize: '0.8rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.2rem',
          minWidth: '200px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.2rem', fontWeight: 700 }}>
            <span style={{ color: '#60a5fa' }}>{hoveredEvent.action_type.toUpperCase()}</span>
            <span style={{ color: '#94a3b8' }}>{formatTime(hoveredEvent.timestamp_seconds)}</span>
          </div>
          <div>
            <span style={{ color: '#64748b' }}>Atleta: </span>
            <span style={{ color: '#fff', fontWeight: 600 }}>{hoveredEvent.player_name || 'Sin Atleta'}</span>
          </div>
          <div>
            <span style={{ color: '#64748b' }}>Equipo: </span>
            <span style={{ color: hoveredEvent.team_id === selectedDivision ? '#60a5fa' : '#f87171' }}>{hoveredEvent.team_name}</span>
          </div>
          {hoveredEvent.notes && (
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '0.2rem', color: '#94a3b8', fontStyle: 'italic' }}>
              "{hoveredEvent.notes}"
            </div>
          )}
        </div>
      )}

    </div>
  );
}
