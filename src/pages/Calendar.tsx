import React, { useState } from 'react';
import { toast } from 'sonner';
import type { CalendarEvent, AttendanceStatus, UserRole, WeeklyTemplate, RelatedContent } from '@/components/calendar/types';
import { INITIAL_MOCK_EVENTS } from '@/components/calendar/mockCalendarData';
import { CalendarHeader } from '@/components/calendar/CalendarHeader';
import { MyDayView } from '@/components/calendar/views/MyDayView';
import { WeekView } from '@/components/calendar/views/WeekView';
import { MonthView } from '@/components/calendar/views/MonthView';
import { AgendaView } from '@/components/calendar/views/AgendaView';
import { TeamView } from '@/components/calendar/views/TeamView';
import { TurnosView } from '@/components/calendar/views/TurnosView';
import { PlantillasView } from '@/components/calendar/views/PlantillasView';
import { CreateEventDrawer } from '@/components/calendar/drawers/CreateEventDrawer';
import { EventDetailsDrawer } from '@/components/calendar/drawers/EventDetailsDrawer';

export function CalendarPage() {
  const [events, setEvents] = useState<CalendarEvent[]>(INITIAL_MOCK_EVENTS);
  const [activeView, setActiveView] = useState<'midia' | 'semana' | 'mes' | 'agenda' | 'equipo' | 'turnos' | 'plantillas'>('midia');
  
  // Date State
  const [currentDate, setCurrentDate] = useState<Date>(new Date('2026-07-23T00:00:00'));
  const currentDateStr = currentDate.toISOString().split('T')[0];

  // Role Perspective State
  const [activeRole, setActiveRole] = useState<UserRole>('Administrator');

  // Filters State
  const [selectedTeam, setSelectedTeam] = useState('plantel-superior');
  const [selectedGroup, setSelectedGroup] = useState('todos');
  const [selectedEventType, setSelectedEventType] = useState('all');

  // Drawers State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  // Date Navigation Actions
  const handleToday = () => setCurrentDate(new Date('2026-07-23T00:00:00'));
  
  const handlePrevDate = () => {
    const d = new Date(currentDate);
    if (activeView === 'semana') d.setDate(d.getDate() - 7);
    else if (activeView === 'mes') d.setMonth(d.getMonth() - 1);
    else d.setDate(d.getDate() - 1);
    setCurrentDate(d);
  };

  const handleNextDate = () => {
    const d = new Date(currentDate);
    if (activeView === 'semana') d.setDate(d.getDate() + 7);
    else if (activeView === 'mes') d.setMonth(d.getMonth() + 1);
    else d.setDate(d.getDate() + 1);
    setCurrentDate(d);
  };

  const formattedDateHeading = currentDate.toLocaleDateString('es-AR', {
    month: 'long',
    year: 'numeric',
    day: activeView === 'midia' ? 'numeric' : undefined
  }).toUpperCase();

  // Create Event Handler
  const handleCreateEvent = (newEventData: Omit<CalendarEvent, 'id'>) => {
    const created: CalendarEvent = {
      ...newEventData,
      id: `evt-${Date.now()}`
    };
    setEvents(prev => [created, ...prev]);
    toast.success(`📅 Evento "${created.title}" creado y publicado con éxito.`);
  };

  // Update Attendance Status Handler
  const handleUpdateAttendance = (eventId: string, newStatus: AttendanceStatus, reason?: string) => {
    setEvents(prev => prev.map(e => {
      if (e.id === eventId) {
        const updatedParticipants = e.participants.map(p => {
          if (p.name === 'Santiago Gómez') {
            return {
              ...p,
              status: newStatus,
              absenceReason: reason || p.absenceReason,
              confirmedAt: new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
            };
          }
          return p;
        });
        return { ...e, participants: updatedParticipants };
      }
      return e;
    }));

    if (selectedEvent && selectedEvent.id === eventId) {
      setSelectedEvent(prev => {
        if (!prev) return null;
        const updatedParticipants = prev.participants.map(p => {
          if (p.name === 'Santiago Gómez') {
            return { ...p, status: newStatus, absenceReason: reason || p.absenceReason };
          }
          return p;
        });
        return { ...prev, participants: updatedParticipants };
      });
    }

    toast.info(`Asistencia registrada: ${newStatus}`);
  };

  // Send Reminder Handler
  const handleSendReminder = (eventId: string) => {
    toast.success(`🔔 Notificación recordatorio enviada a los convocados pendientes de este evento.`);
  };

  // Duplicate Event Handler
  const handleDuplicateEvent = (evt: CalendarEvent) => {
    const duplicated: CalendarEvent = {
      ...evt,
      id: `evt-dup-${Date.now()}`,
      title: `${evt.title} (Copia)`
    };
    setEvents(prev => [duplicated, ...prev]);
    toast.success(`Evento duplicado.`);
  };

  // Cancel Event Handler
  const handleCancelEvent = (eventId: string) => {
    setEvents(prev => prev.filter(e => e.id !== eventId));
    if (selectedEvent?.id === eventId) {
      setIsDetailsOpen(false);
      setSelectedEvent(null);
    }
    toast.error(`Evento cancelado y notificado a los convocados.`);
  };

  // Apply Template Handler
  const handleApplyTemplate = (template: WeeklyTemplate) => {
    toast.success(`Plantilla "${template.name}" aplicada correctamente a esta semana.`);
  };

  // Add / Remove Attachment Handlers
  const handleAddAttachmentToEvent = (eventId: string, attachment: RelatedContent) => {
    setEvents(prev => prev.map(e => {
      if (e.id === eventId) {
        const existing = e.relatedContent || [];
        return { ...e, relatedContent: [...existing, attachment] };
      }
      return e;
    }));

    if (selectedEvent && selectedEvent.id === eventId) {
      setSelectedEvent(prev => {
        if (!prev) return null;
        const existing = prev.relatedContent || [];
        return { ...prev, relatedContent: [...existing, attachment] };
      });
    }
  };

  const handleRemoveAttachmentFromEvent = (eventId: string, attachmentId: string) => {
    setEvents(prev => prev.map(e => {
      if (e.id === eventId) {
        const existing = e.relatedContent || [];
        return { ...e, relatedContent: existing.filter(a => a.id !== attachmentId) };
      }
      return e;
    }));

    if (selectedEvent && selectedEvent.id === eventId) {
      setSelectedEvent(prev => {
        if (!prev) return null;
        const existing = prev.relatedContent || [];
        return { ...prev, relatedContent: existing.filter(a => a.id !== attachmentId) };
      });
    }
  };

  // Select Event for Detail Drawer
  const handleSelectEvent = (evt: CalendarEvent) => {
    setSelectedEvent(evt);
    setIsDetailsOpen(true);
  };

  // Filter events based on active header dropdown filters
  const filteredEvents = events.filter(e => {
    if (selectedTeam !== 'todos' && e.teamId && e.teamId !== selectedTeam) return false;
    if (selectedEventType !== 'all' && e.type !== selectedEventType) return false;
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', color: '#ffffff' }}>
      
      {/* 1. MASTER HEADER CONTROL BAR */}
      <CalendarHeader
        activeView={activeView}
        setActiveView={setActiveView}
        currentDateStr={currentDateStr}
        formattedDateHeading={formattedDateHeading}
        onToday={handleToday}
        onPrevDate={handlePrevDate}
        onNextDate={handleNextDate}
        selectedTeam={selectedTeam}
        setSelectedTeam={setSelectedTeam}
        selectedGroup={selectedGroup}
        setSelectedGroup={setSelectedGroup}
        selectedEventType={selectedEventType}
        setSelectedEventType={setSelectedEventType}
        activeRole={activeRole}
        setActiveRole={setActiveRole}
        onOpenCreateDrawer={() => setIsCreateOpen(true)}
      />

      {/* 2. DYNAMIC VIEW CONTAINER */}
      {activeView === 'midia' && (
        <MyDayView
          events={filteredEvents}
          currentDateStr={currentDateStr}
          activeRole={activeRole}
          onUpdateAttendance={handleUpdateAttendance}
          onSelectEvent={handleSelectEvent}
        />
      )}

      {activeView === 'semana' && (
        <WeekView
          events={filteredEvents}
          currentDateStr={currentDateStr}
          activeRole={activeRole}
          onSelectEvent={handleSelectEvent}
          onDuplicateEvent={handleDuplicateEvent}
          onCancelEvent={handleCancelEvent}
        />
      )}

      {activeView === 'mes' && (
        <MonthView
          events={filteredEvents}
          currentDateStr={currentDateStr}
          activeRole={activeRole}
          onSelectEvent={handleSelectEvent}
        />
      )}

      {activeView === 'agenda' && (
        <AgendaView
          events={filteredEvents}
          activeRole={activeRole}
          onSelectEvent={handleSelectEvent}
        />
      )}

      {activeView === 'equipo' && (
        <TeamView
          events={filteredEvents}
          currentDateStr={currentDateStr}
          activeRole={activeRole}
          onSelectEvent={handleSelectEvent}
        />
      )}

      {activeView === 'turnos' && (
        <TurnosView
          activeRole={activeRole}
        />
      )}

      {activeView === 'plantillas' && (
        <PlantillasView
          activeRole={activeRole}
          onApplyTemplate={handleApplyTemplate}
        />
      )}

      {/* 3. DRAWERS & MODALS */}
      <CreateEventDrawer
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreateEvent={handleCreateEvent}
      />

      <EventDetailsDrawer
        event={selectedEvent}
        isOpen={isDetailsOpen}
        onClose={() => {
          setIsDetailsOpen(false);
          setSelectedEvent(null);
        }}
        activeRole={activeRole}
        onUpdateAttendance={handleUpdateAttendance}
        onSendReminder={handleSendReminder}
        onDuplicateEvent={handleDuplicateEvent}
        onCancelEvent={handleCancelEvent}
        onAddAttachmentToEvent={handleAddAttachmentToEvent}
        onRemoveAttachmentFromEvent={handleRemoveAttachmentFromEvent}
      />

    </div>
  );
}

export default CalendarPage;
