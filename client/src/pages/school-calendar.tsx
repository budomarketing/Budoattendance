import { useState, useMemo, useCallback, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/api";
import { usePermissions } from "@/hooks/use-permissions";
import {
  ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, MapPin, User, Users,
  Plus, Edit2, Trash2, GripVertical, ArrowLeft
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ClassSession, CalendarEvent as CalendarEventType } from "@shared/schema";

type GradingSession = {
  id: string;
  name: string;
  date: string;
  status: string;
  locationId?: string | null;
  instructorId?: string | null;
  notes?: string | null;
};

type InternalCalendarEvent = {
  id: string;
  title: string;
  type: "class" | "grading" | "custom";
  time?: string;
  endTime?: string;
  duration?: number;
  instructor?: string;
  location?: string;
  level?: string;
  classType?: string;
  status?: string;
  capacity?: number;
  enrolled?: number;
  eventType?: string;
  description?: string;
  color?: string;
  dbId?: string;
  date?: string;
  endDate?: string;
  allDay?: boolean;
  locationId?: string;
};

type ViewMode = "month" | "week";

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const SHORT_DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const EVENT_TYPES = [
  { value: "custom", label: "Custom Event", color: "#6366f1" },
  { value: "holiday", label: "Holiday", color: "#10b981" },
  { value: "closure", label: "School Closure", color: "#ef4444" },
  { value: "staff_holiday", label: "Staff Holiday", color: "#f59e0b" },
  { value: "seminar", label: "Seminar", color: "#8b5cf6" },
  { value: "competition", label: "Competition", color: "#ec4899" },
  { value: "other", label: "Other", color: "#64748b" },
];

const EVENT_COLORS = [
  "#6366f1", "#3b82f6", "#10b981", "#ef4444", "#f59e0b",
  "#8b5cf6", "#ec4899", "#64748b", "#06b6d4", "#84cc16",
];

function getMonday(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function formatDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getDaysInMonth(year: number, month: number): Date[] {
  const days: Date[] = [];
  const date = new Date(year, month, 1);
  while (date.getMonth() === month) {
    days.push(new Date(date));
    date.setDate(date.getDate() + 1);
  }
  return days;
}

function getCalendarGrid(year: number, month: number): (Date | null)[][] {
  const firstDay = new Date(year, month, 1);
  let startDow = firstDay.getDay();
  startDow = startDow === 0 ? 6 : startDow - 1;

  const daysInMonth = getDaysInMonth(year, month);
  const grid: (Date | null)[][] = [];
  let week: (Date | null)[] = [];

  for (let i = 0; i < startDow; i++) {
    const prevDate = new Date(year, month, -(startDow - 1 - i));
    week.push(prevDate);
  }

  for (const day of daysInMonth) {
    if (week.length === 7) {
      grid.push(week);
      week = [];
    }
    week.push(day);
  }

  let nextMonthDay = 1;
  while (week.length < 7) {
    week.push(new Date(year, month + 1, nextMonthDay++));
  }
  grid.push(week);

  return grid;
}

function EventBadge({ event, onDragStart, onClick }: {
  event: InternalCalendarEvent;
  onDragStart?: (e: React.DragEvent) => void;
  onClick?: () => void;
}) {
  const colorClasses = event.type === "class"
    ? "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800"
    : event.type === "grading"
    ? "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800"
    : "";

  const customStyle = event.type === "custom" && event.color ? {
    backgroundColor: event.color + "20",
    borderColor: event.color + "60",
    color: event.color,
  } : undefined;

  return (
    <div
      data-testid={`event-badge-${event.id}`}
      className={`text-xs px-1.5 py-0.5 rounded border truncate cursor-pointer transition-all hover:opacity-80 ${
        event.type === "custom" ? "font-medium" : colorClasses
      } ${event.type === "custom" && event.dbId && onDragStart ? "cursor-grab active:cursor-grabbing" : ""}`}
      style={customStyle}
      title={`${event.time ? event.time + " - " : ""}${event.title}`}
      draggable={event.type === "custom" && !!event.dbId && !!onDragStart}
      onDragStart={onDragStart}
      onClick={(e) => { e.stopPropagation(); onClick?.(); }}
    >
      {event.type === "custom" && event.dbId && (
        <GripVertical className="w-2.5 h-2.5 inline-block mr-0.5 opacity-50" />
      )}
      {event.time && <span className="font-medium">{event.time}</span>}
      {event.time && " "}
      <span>{event.title}</span>
    </div>
  );
}

function EventCard({ event, onEdit, onDelete, canManage }: {
  event: InternalCalendarEvent;
  onEdit?: () => void;
  onDelete?: () => void;
  canManage: boolean;
}) {
  const isClass = event.type === "class";
  const isGrading = event.type === "grading";
  const isCustom = event.type === "custom";
  const borderColor = isClass ? "border-l-blue-500" : isGrading ? "border-l-amber-500" : "";
  const bgColor = isClass
    ? "bg-blue-50 dark:bg-blue-900/20"
    : isGrading
    ? "bg-amber-50 dark:bg-amber-900/20"
    : "";

  const customBorderStyle = isCustom && event.color ? { borderLeftColor: event.color } : undefined;
  const customBgStyle = isCustom && event.color ? { backgroundColor: event.color + "08" } : undefined;

  const eventTypeLabel = isCustom
    ? EVENT_TYPES.find(t => t.value === event.eventType)?.label || "Custom Event"
    : isClass
    ? (event.classType === "workshop" ? "Workshop" : event.classType === "belt_test" ? "Belt Test" : event.classType === "seminar" ? "Seminar" : "Class")
    : "Grading";

  return (
    <div
      data-testid={`event-card-${event.id}`}
      className={`p-3 rounded-lg border-l-4 ${borderColor} ${bgColor} border border-border`}
      style={{ ...customBorderStyle, ...customBgStyle }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1">
            <Badge
              variant="outline"
              className="text-xs shrink-0"
              style={isCustom && event.color ? { borderColor: event.color + "80", color: event.color } : undefined}
            >
              {eventTypeLabel}
            </Badge>
            {event.status && event.status !== "active" && (
              <Badge variant="secondary" className="text-xs">{event.status}</Badge>
            )}
          </div>
          <h4 className="font-medium text-sm">{event.title}</h4>
          {event.description && (
            <p className="text-xs text-muted-foreground mt-1">{event.description}</p>
          )}
          <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5 text-xs text-muted-foreground">
            {event.time && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {event.time}{event.endTime ? ` - ${event.endTime}` : event.duration ? ` (${event.duration} min)` : ""}
              </span>
            )}
            {event.allDay && !event.time && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                All Day
              </span>
            )}
            {event.instructor && (
              <span className="flex items-center gap-1">
                <User className="w-3 h-3" />
                {event.instructor}
              </span>
            )}
            {event.location && (
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {event.location}
              </span>
            )}
            {event.capacity != null && (
              <span className="flex items-center gap-1">
                <Users className="w-3 h-3" />
                {event.enrolled ?? 0}/{event.capacity}
              </span>
            )}
            {event.level && (
              <Badge variant="outline" className="text-xs">{event.level}</Badge>
            )}
          </div>
        </div>
        {isCustom && canManage && (
          <div className="flex gap-1 shrink-0">
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onEdit} data-testid={`button-edit-event-${event.id}`}>
              <Edit2 className="w-3.5 h-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={onDelete} data-testid={`button-delete-event-${event.id}`}>
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

type EventFormData = {
  title: string;
  description: string;
  eventType: string;
  date: string;
  endDate: string;
  time: string;
  endTime: string;
  allDay: boolean;
  color: string;
  locationId: string;
};

function EventFormDialog({ open, onOpenChange, event, date, locations, onSave, isSaving }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event?: InternalCalendarEvent | null;
  date?: string;
  locations: { id: string; name: string }[];
  onSave: (data: EventFormData) => void;
  isSaving: boolean;
}) {
  const isEdit = !!event?.dbId;
  const defaultType = EVENT_TYPES[0];

  const [form, setForm] = useState<EventFormData>({
    title: event?.title || "",
    description: event?.description || "",
    eventType: event?.eventType || defaultType.value,
    date: event?.date || date || formatDateKey(new Date()),
    endDate: event?.endDate || "",
    time: event?.time || "",
    endTime: event?.endTime || "",
    allDay: event?.allDay !== undefined ? event.allDay : true,
    color: event?.color || defaultType.color,
    locationId: event?.locationId || "",
  });

  const handleTypeChange = (val: string) => {
    const typeInfo = EVENT_TYPES.find(t => t.value === val);
    setForm(prev => ({
      ...prev,
      eventType: val,
      color: typeInfo?.color || prev.color,
    }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Event" : "Add Event"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>Title</Label>
            <Input
              data-testid="input-event-title"
              value={form.title}
              onChange={e => setForm(prev => ({ ...prev, title: e.target.value }))}
              placeholder="Event title"
            />
          </div>

          <div className="space-y-2">
            <Label>Event Type</Label>
            <Select value={form.eventType} onValueChange={handleTypeChange}>
              <SelectTrigger data-testid="select-event-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EVENT_TYPES.map(t => (
                  <SelectItem key={t.value} value={t.value}>
                    <span className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                      {t.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Colour</Label>
            <div className="flex gap-2 flex-wrap">
              {EVENT_COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  data-testid={`color-swatch-${c}`}
                  className={`w-7 h-7 rounded-full border-2 transition-all ${form.color === c ? "border-foreground scale-110" : "border-transparent"}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setForm(prev => ({ ...prev, color: c }))}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                data-testid="input-event-date"
                type="date"
                value={form.date}
                onChange={e => setForm(prev => ({ ...prev, date: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>End Date (optional)</Label>
              <Input
                data-testid="input-event-end-date"
                type="date"
                value={form.endDate}
                onChange={e => setForm(prev => ({ ...prev, endDate: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Switch
              data-testid="switch-all-day"
              checked={form.allDay}
              onCheckedChange={checked => setForm(prev => ({ ...prev, allDay: checked, time: checked ? "" : prev.time, endTime: checked ? "" : prev.endTime }))}
            />
            <Label>All Day</Label>
          </div>

          {!form.allDay && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Start Time</Label>
                <Input
                  data-testid="input-event-time"
                  type="time"
                  value={form.time}
                  onChange={e => setForm(prev => ({ ...prev, time: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>End Time</Label>
                <Input
                  data-testid="input-event-end-time"
                  type="time"
                  value={form.endTime}
                  onChange={e => setForm(prev => ({ ...prev, endTime: e.target.value }))}
                />
              </div>
            </div>
          )}

          {locations.length > 0 && (
            <div className="space-y-2">
              <Label>Location (optional)</Label>
              <Select value={form.locationId} onValueChange={v => setForm(prev => ({ ...prev, locationId: v }))}>
                <SelectTrigger data-testid="select-event-location">
                  <SelectValue placeholder="No location" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No location</SelectItem>
                  {locations.map(l => (
                    <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label>Description (optional)</Label>
            <Textarea
              data-testid="input-event-description"
              value={form.description}
              onChange={e => setForm(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Add details..."
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            data-testid="button-save-event"
            onClick={() => onSave(form)}
            disabled={!form.title.trim() || !form.date || isSaving}
          >
            {isSaving ? "Saving..." : isEdit ? "Update" : "Add Event"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function SchoolCalendar() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const canManage = can("classes.manage" as any);

  const today = new Date();
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [weekStart, setWeekStart] = useState<Date>(getMonday(today));

  const [showEventDialog, setShowEventDialog] = useState(false);
  const [editingEvent, setEditingEvent] = useState<InternalCalendarEvent | null>(null);
  const [newEventDate, setNewEventDate] = useState<string>("");
  const [draggedEvent, setDraggedEvent] = useState<InternalCalendarEvent | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const { data: schoolProfile } = useQuery<{ calendarShowClasses?: boolean; calendarShowGradingSessions?: boolean }>({
    queryKey: ["/api/school-profile"],
  });

  const showClasses = schoolProfile?.calendarShowClasses !== false;
  const showGrading = schoolProfile?.calendarShowGradingSessions !== false;

  const { data: allClasses = [] } = useQuery<ClassSession[]>({
    queryKey: ["/api/classes"],
    enabled: showClasses,
  });

  const { data: locations = [] } = useQuery<{ id: string; name: string }[]>({
    queryKey: ["/api/locations"],
  });

  const classes = useMemo(() => allClasses.filter(c => c.recurrence === "weekly"), [allClasses]);
  const oneOffClasses = useMemo(() => allClasses.filter(c => c.recurrence === "one_off"), [allClasses]);

  const { data: gradingSessions = [] } = useQuery<GradingSession[]>({
    queryKey: ["/api/grading-sessions"],
    enabled: showGrading,
  });

  const { data: calendarEvents = [] } = useQuery<CalendarEventType[]>({
    queryKey: ["/api/calendar-events"],
  });

  const createEventMutation = useMutation({
    mutationFn: async (data: EventFormData) => {
      const body = {
        title: data.title,
        description: data.description || null,
        eventType: data.eventType,
        date: data.date,
        endDate: data.endDate || null,
        time: data.allDay ? null : data.time || null,
        endTime: data.allDay ? null : data.endTime || null,
        allDay: data.allDay ? 1 : 0,
        locationId: data.locationId && data.locationId !== "none" ? data.locationId : null,
        color: data.color,
      };
      const res = await apiRequest("POST", "/api/calendar-events", body);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/calendar-events"] });
      setShowEventDialog(false);
      setEditingEvent(null);
      toast({ title: "Event created" });
    },
    onError: () => toast({ title: "Failed to create event", variant: "destructive" }),
  });

  const updateEventMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<EventFormData> & { date?: string } }) => {
      const body: any = {};
      if (data.title !== undefined) body.title = data.title;
      if (data.description !== undefined) body.description = data.description || null;
      if (data.eventType !== undefined) body.eventType = data.eventType;
      if (data.date !== undefined) body.date = data.date;
      if (data.endDate !== undefined) body.endDate = data.endDate || null;
      if (data.time !== undefined) body.time = data.time || null;
      if (data.endTime !== undefined) body.endTime = data.endTime || null;
      if (data.allDay !== undefined) body.allDay = data.allDay ? 1 : 0;
      if (data.locationId !== undefined) body.locationId = data.locationId && data.locationId !== "none" ? data.locationId : null;
      if (data.color !== undefined) body.color = data.color;
      const res = await apiRequest("PUT", `/api/calendar-events/${id}`, body);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/calendar-events"] });
      setShowEventDialog(false);
      setEditingEvent(null);
      toast({ title: "Event updated" });
    },
    onError: () => toast({ title: "Failed to update event", variant: "destructive" }),
  });

  const deleteEventMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/calendar-events/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/calendar-events"] });
      setDeleteConfirmId(null);
      toast({ title: "Event deleted" });
    },
    onError: () => toast({ title: "Failed to delete event", variant: "destructive" }),
  });

  const eventsByDate = useMemo(() => {
    const map: Record<string, InternalCalendarEvent[]> = {};

    const addEvent = (dateKey: string, event: InternalCalendarEvent) => {
      if (!map[dateKey]) map[dateKey] = [];
      map[dateKey].push(event);
    };

    const startRange = viewMode === "month"
      ? new Date(currentYear, currentMonth - 1, 1)
      : new Date(weekStart);
    const endRange = viewMode === "month"
      ? new Date(currentYear, currentMonth + 2, 0)
      : (() => { const d = new Date(weekStart); d.setDate(d.getDate() + 7); return d; })();

    for (const cls of classes) {
      const dayIndex = DAY_NAMES.indexOf(cls.day);
      if (dayIndex === -1) continue;

      const cursor = new Date(startRange);
      const cursorDow = cursor.getDay();
      const targetDow = dayIndex === 6 ? 0 : dayIndex + 1;
      let diff = targetDow - cursorDow;
      if (diff < 0) diff += 7;
      cursor.setDate(cursor.getDate() + diff);

      while (cursor <= endRange) {
        const dateKey = formatDateKey(cursor);
        addEvent(dateKey, {
          id: `class-${cls.id}-${dateKey}`,
          title: cls.name,
          type: "class",
          time: cls.time,
          duration: cls.duration,
          instructor: cls.instructor,
          location: cls.location,
          level: cls.level,
          classType: cls.classType,
          capacity: cls.capacity,
          enrolled: cls.enrolled,
        });
        cursor.setDate(cursor.getDate() + 7);
      }
    }

    for (const cls of oneOffClasses) {
      const dayIndex = DAY_NAMES.indexOf(cls.day);
      if (dayIndex === -1) continue;
      const cursor = new Date(startRange);
      const cursorDow = cursor.getDay();
      const targetDow = dayIndex === 6 ? 0 : dayIndex + 1;
      let diff = targetDow - cursorDow;
      if (diff < 0) diff += 7;
      cursor.setDate(cursor.getDate() + diff);
      const dateKey = formatDateKey(cursor);
      addEvent(dateKey, {
        id: `class-${cls.id}-${dateKey}`,
        title: cls.name,
        type: "class",
        time: cls.time,
        duration: cls.duration,
        instructor: cls.instructor,
        location: cls.location,
        level: cls.level,
        classType: cls.classType,
        capacity: cls.capacity,
        enrolled: cls.enrolled,
      });
    }

    for (const gs of gradingSessions) {
      if (!gs.date) continue;
      addEvent(gs.date, {
        id: `grading-${gs.id}`,
        title: gs.name,
        type: "grading",
        status: gs.status,
      });
    }

    for (const ce of calendarEvents) {
      const startDate = ce.date;
      const endDate = ce.endDate || ce.date;
      const cursor = new Date(startDate + "T00:00:00");
      const end = new Date(endDate + "T00:00:00");
      while (cursor <= end) {
        const dateKey = formatDateKey(cursor);
        addEvent(dateKey, {
          id: `custom-${ce.id}-${dateKey}`,
          dbId: ce.id,
          title: ce.title,
          type: "custom",
          eventType: ce.eventType,
          description: ce.description || undefined,
          time: ce.time || undefined,
          endTime: ce.endTime || undefined,
          color: ce.color,
          date: ce.date,
          endDate: ce.endDate || undefined,
          allDay: ce.allDay === 1,
          locationId: ce.locationId || undefined,
        });
        cursor.setDate(cursor.getDate() + 1);
      }
    }

    for (const dateKey of Object.keys(map)) {
      map[dateKey].sort((a, b) => {
        if (a.allDay && !b.allDay) return -1;
        if (!a.allDay && b.allDay) return 1;
        if (a.time && b.time) return a.time.localeCompare(b.time);
        if (a.time) return -1;
        if (b.time) return 1;
        return 0;
      });
    }

    return map;
  }, [classes, oneOffClasses, gradingSessions, calendarEvents, currentYear, currentMonth, viewMode, weekStart]);

  const navigateMonth = (delta: number) => {
    let newMonth = currentMonth + delta;
    let newYear = currentYear;
    if (newMonth < 0) { newMonth = 11; newYear--; }
    if (newMonth > 11) { newMonth = 0; newYear++; }
    setCurrentMonth(newMonth);
    setCurrentYear(newYear);
    setSelectedDate(null);
  };

  const navigateWeek = (delta: number) => {
    const newStart = new Date(weekStart);
    newStart.setDate(newStart.getDate() + delta * 7);
    setWeekStart(newStart);
    setSelectedDate(null);
  };

  const goToToday = () => {
    const now = new Date();
    setCurrentYear(now.getFullYear());
    setCurrentMonth(now.getMonth());
    setWeekStart(getMonday(now));
    setSelectedDate(formatDateKey(now));
  };

  const handleDayClick = (dateKey: string) => {
    setSelectedDate(prev => prev === dateKey ? null : dateKey);
  };

  const handleAddEvent = (dateKey?: string) => {
    setEditingEvent(null);
    setNewEventDate(dateKey || formatDateKey(new Date()));
    setShowEventDialog(true);
  };

  const handleEditEvent = (event: InternalCalendarEvent) => {
    const dbEvent = calendarEvents.find(e => e.id === event.dbId);
    if (!dbEvent) return;
    setEditingEvent({
      ...event,
      date: dbEvent.date,
      endDate: dbEvent.endDate || undefined,
      allDay: dbEvent.allDay === 1,
      endTime: dbEvent.endTime || undefined,
      locationId: dbEvent.locationId || undefined,
    });
    setNewEventDate(dbEvent.date);
    setShowEventDialog(true);
  };

  const handleSaveEvent = (data: EventFormData) => {
    if (editingEvent?.dbId) {
      updateEventMutation.mutate({ id: editingEvent.dbId, data });
    } else {
      createEventMutation.mutate(data);
    }
  };

  const handleDragStart = useCallback((e: React.DragEvent, event: InternalCalendarEvent) => {
    if (!event.dbId || !canManage) return;
    setDraggedEvent(event);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", event.dbId);
  }, [canManage]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    if (!draggedEvent) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, [draggedEvent]);

  const handleDrop = useCallback((e: React.DragEvent, dateKey: string) => {
    e.preventDefault();
    if (!draggedEvent?.dbId) return;

    const dbEvent = calendarEvents.find(ev => ev.id === draggedEvent.dbId);
    if (!dbEvent) return;

    if (dbEvent.date === dateKey) {
      setDraggedEvent(null);
      return;
    }

    const daysDiff = dbEvent.endDate
      ? Math.round((new Date(dbEvent.endDate + "T00:00:00").getTime() - new Date(dbEvent.date + "T00:00:00").getTime()) / 86400000)
      : 0;
    const newEnd = daysDiff > 0 ? (() => {
      const d = new Date(dateKey + "T00:00:00");
      d.setDate(d.getDate() + daysDiff);
      return formatDateKey(d);
    })() : undefined;

    updateEventMutation.mutate({
      id: draggedEvent.dbId,
      data: { date: dateKey, ...(newEnd ? { endDate: newEnd } : {}) },
    });
    setDraggedEvent(null);
  }, [draggedEvent, calendarEvents, updateEventMutation]);

  const grid = getCalendarGrid(currentYear, currentMonth);

  const weekDays = useMemo(() => {
    const days: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      days.push(d);
    }
    return days;
  }, [weekStart]);

  const todayKey = formatDateKey(today);

  const selectedEvents = selectedDate ? (eventsByDate[selectedDate] || []) : [];
  const selectedDateObj = selectedDate ? new Date(selectedDate + "T00:00:00") : null;

  const totalEvents = useMemo(() => {
    let count = 0;
    const keys = viewMode === "month"
      ? Object.keys(eventsByDate).filter(k => {
          const d = new Date(k + "T00:00:00");
          return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
        })
      : Object.keys(eventsByDate).filter(k => {
          const d = new Date(k + "T00:00:00");
          return d >= weekStart && d < new Date(weekStart.getTime() + 7 * 86400000);
        });
    for (const k of keys) count += eventsByDate[k]?.length || 0;
    return count;
  }, [eventsByDate, viewMode, currentMonth, currentYear, weekStart]);

  return (
    <div className="space-y-4" data-testid="school-calendar-page">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <CalendarIcon className="w-6 h-6" />
              {t("nav.calendar", "School Calendar")}
            </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {totalEvents} {totalEvents === 1 ? "event" : "events"} this {viewMode === "month" ? "month" : "week"}
          </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canManage && (
            <Button size="sm" onClick={() => handleAddEvent(selectedDate || undefined)} data-testid="button-add-event">
              <Plus className="w-4 h-4 mr-1" />
              Add Event
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={goToToday} data-testid="button-today">
            Today
          </Button>
          <Select value={viewMode} onValueChange={(v) => {
            const mode = v as ViewMode;
            if (mode === "week") {
              const target = selectedDate ? new Date(selectedDate + "T00:00:00") : new Date(currentYear, currentMonth, 1);
              setWeekStart(getMonday(target));
            }
            setViewMode(mode);
          }}>
            <SelectTrigger className="w-full sm:w-[110px]" data-testid="select-view-mode">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="month">Month</SelectItem>
              <SelectItem value="week">Week</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => viewMode === "month" ? navigateMonth(-1) : navigateWeek(-1)}
              data-testid="button-prev"
            >
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <CardTitle className="text-lg">
              {viewMode === "month"
                ? `${MONTH_NAMES[currentMonth]} ${currentYear}`
                : (() => {
                    const endOfWeek = new Date(weekStart);
                    endOfWeek.setDate(endOfWeek.getDate() + 6);
                    const startStr = `${weekStart.getDate()} ${MONTH_NAMES[weekStart.getMonth()].slice(0, 3)}`;
                    const endStr = `${endOfWeek.getDate()} ${MONTH_NAMES[endOfWeek.getMonth()].slice(0, 3)} ${endOfWeek.getFullYear()}`;
                    return `${startStr} — ${endStr}`;
                  })()
              }
            </CardTitle>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => viewMode === "month" ? navigateMonth(1) : navigateWeek(1)}
              data-testid="button-next"
            >
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-2 sm:p-4">
          {viewMode === "month" ? (
            <div className="grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden">
              {SHORT_DAY_NAMES.map((day) => (
                <div key={day} className="bg-muted px-1 py-2 text-center text-xs font-medium text-muted-foreground">
                  {day}
                </div>
              ))}
              {grid.flat().map((date) => {
                if (!date) return <div key="null" className="bg-background p-1 min-h-[80px]" />;
                const dateKey = formatDateKey(date);
                const isToday = dateKey === todayKey;
                const isSelected = dateKey === selectedDate;
                const isCurrentMonth = date.getMonth() === currentMonth;
                const events = eventsByDate[dateKey] || [];
                const classCount = events.filter(e => e.type === "class").length;
                const gradingCount = events.filter(e => e.type === "grading").length;
                const customCount = events.filter(e => e.type === "custom").length;

                return (
                  <div
                    key={dateKey}
                    data-testid={`calendar-day-${dateKey}`}
                    className={`bg-background p-1 min-h-[80px] sm:min-h-[100px] cursor-pointer transition-colors hover:bg-accent/50 ${
                      !isCurrentMonth ? "opacity-40" : ""
                    } ${isSelected ? "ring-2 ring-primary ring-inset" : ""} ${
                      draggedEvent ? "hover:bg-primary/10" : ""
                    }`}
                    onClick={() => handleDayClick(dateKey)}
                    onDoubleClick={() => canManage && handleAddEvent(dateKey)}
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleDrop(e, dateKey)}
                  >
                    <div className={`text-xs sm:text-sm font-medium mb-0.5 w-6 h-6 flex items-center justify-center rounded-full ${
                      isToday ? "bg-primary text-primary-foreground" : ""
                    }`}>
                      {date.getDate()}
                    </div>
                    <div className="space-y-0.5 hidden sm:block">
                      {events.slice(0, 3).map((event) => (
                        <EventBadge
                          key={event.id}
                          event={event}
                          onDragStart={(e) => handleDragStart(e, event)}
                          onClick={() => {
                            if (event.type === "custom" && event.dbId && canManage) {
                              handleEditEvent(event);
                            } else {
                              setSelectedDate(dateKey);
                            }
                          }}
                        />
                      ))}
                      {events.length > 3 && (
                        <div className="text-xs text-muted-foreground pl-1">+{events.length - 3} more</div>
                      )}
                    </div>
                    <div className="flex gap-1 sm:hidden mt-0.5">
                      {classCount > 0 && (
                        <span className="w-2 h-2 rounded-full bg-blue-500" title={`${classCount} classes`} />
                      )}
                      {gradingCount > 0 && (
                        <span className="w-2 h-2 rounded-full bg-amber-500" title={`${gradingCount} grading sessions`} />
                      )}
                      {customCount > 0 && (
                        <span className="w-2 h-2 rounded-full bg-indigo-500" title={`${customCount} events`} />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden">
              {weekDays.map((date, i) => {
                const dateKey = formatDateKey(date);
                const isToday = dateKey === todayKey;
                const isSelected = dateKey === selectedDate;
                const events = eventsByDate[dateKey] || [];

                return (
                  <div
                    key={dateKey}
                    data-testid={`calendar-week-day-${dateKey}`}
                    className={`bg-background p-2 min-h-[200px] cursor-pointer transition-colors hover:bg-accent/50 ${
                      isSelected ? "ring-2 ring-primary ring-inset" : ""
                    } ${draggedEvent ? "hover:bg-primary/10" : ""}`}
                    onClick={() => handleDayClick(dateKey)}
                    onDoubleClick={() => canManage && handleAddEvent(dateKey)}
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleDrop(e, dateKey)}
                  >
                    <div className="text-center mb-2">
                      <div className="text-xs text-muted-foreground">{SHORT_DAY_NAMES[i]}</div>
                      <div className={`text-lg font-semibold mx-auto w-8 h-8 flex items-center justify-center rounded-full ${
                        isToday ? "bg-primary text-primary-foreground" : ""
                      }`}>
                        {date.getDate()}
                      </div>
                    </div>
                    <div className="space-y-1">
                      {events.map((event) => (
                        <EventBadge
                          key={event.id}
                          event={event}
                          onDragStart={(e) => handleDragStart(e, event)}
                          onClick={() => {
                            if (event.type === "custom" && event.dbId && canManage) {
                              handleEditEvent(event);
                            } else {
                              setSelectedDate(dateKey);
                            }
                          }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-blue-100 border border-blue-200 dark:bg-blue-900/30 dark:border-blue-800" />
          Classes
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-amber-100 border border-amber-200 dark:bg-amber-900/30 dark:border-amber-800" />
          Grading Sessions
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-indigo-100 border border-indigo-200 dark:bg-indigo-900/30 dark:border-indigo-800" />
          Custom Events
        </span>
        {canManage && (
          <span className="text-muted-foreground/60 ml-2">
            Double-click a day to add an event. Drag custom events to reschedule.
          </span>
        )}
      </div>

      {selectedDate && (
        <Card data-testid="selected-day-detail">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">
                {selectedDateObj && (
                  <>
                    {DAY_NAMES[(selectedDateObj.getDay() + 6) % 7]},{" "}
                    {selectedDateObj.getDate()} {MONTH_NAMES[selectedDateObj.getMonth()]} {selectedDateObj.getFullYear()}
                  </>
                )}
              </CardTitle>
              {canManage && (
                <Button size="sm" variant="outline" onClick={() => handleAddEvent(selectedDate)} data-testid="button-add-event-day">
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Add
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {selectedEvents.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-sm text-muted-foreground mb-3">No events on this day</p>
                {canManage && (
                  <Button variant="outline" size="sm" onClick={() => handleAddEvent(selectedDate)} data-testid="button-add-event-empty">
                    <Plus className="w-4 h-4 mr-1" />
                    Add Event
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {selectedEvents.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    canManage={canManage}
                    onEdit={() => handleEditEvent(event)}
                    onDelete={() => event.dbId && setDeleteConfirmId(event.dbId)}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {showEventDialog && (
        <EventFormDialog
          open={showEventDialog}
          onOpenChange={setShowEventDialog}
          event={editingEvent}
          date={newEventDate}
          locations={locations}
          onSave={handleSaveEvent}
          isSaving={createEventMutation.isPending || updateEventMutation.isPending}
        />
      )}

      <Dialog open={!!deleteConfirmId} onOpenChange={() => setDeleteConfirmId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Event</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Are you sure you want to delete this event? This action cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>Cancel</Button>
            <Button
              variant="destructive"
              data-testid="button-confirm-delete-event"
              onClick={() => deleteConfirmId && deleteEventMutation.mutate(deleteConfirmId)}
              disabled={deleteEventMutation.isPending}
            >
              {deleteEventMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
