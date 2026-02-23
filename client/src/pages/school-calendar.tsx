import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, MapPin, User, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ClassSession } from "@shared/schema";

type GradingSession = {
  id: string;
  name: string;
  date: string;
  status: string;
  locationId?: string | null;
  instructorId?: string | null;
  notes?: string | null;
};

type CalendarEvent = {
  id: string;
  title: string;
  type: "class" | "grading";
  time?: string;
  duration?: number;
  instructor?: string;
  location?: string;
  level?: string;
  classType?: string;
  status?: string;
  capacity?: number;
  enrolled?: number;
};

type ViewMode = "month" | "week";

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const SHORT_DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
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

function EventBadge({ event }: { event: CalendarEvent }) {
  const colorClasses = event.type === "class"
    ? "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800"
    : "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800";

  return (
    <div
      data-testid={`event-badge-${event.id}`}
      className={`text-xs px-1.5 py-0.5 rounded border truncate cursor-pointer ${colorClasses}`}
      title={`${event.time ? event.time + " - " : ""}${event.title}`}
    >
      {event.time && <span className="font-medium">{event.time}</span>}
      {event.time && " "}
      <span>{event.title}</span>
    </div>
  );
}

function EventCard({ event }: { event: CalendarEvent }) {
  const isClass = event.type === "class";
  const borderColor = isClass ? "border-l-blue-500" : "border-l-amber-500";
  const bgColor = isClass
    ? "bg-blue-50 dark:bg-blue-900/20"
    : "bg-amber-50 dark:bg-amber-900/20";

  return (
    <div
      data-testid={`event-card-${event.id}`}
      className={`p-3 rounded-lg border-l-4 ${borderColor} ${bgColor} border border-border`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="outline" className={`text-xs shrink-0 ${isClass ? "border-blue-300 text-blue-700 dark:border-blue-700 dark:text-blue-300" : "border-amber-300 text-amber-700 dark:border-amber-700 dark:text-amber-300"}`}>
              {isClass ? (event.classType === "workshop" ? "Workshop" : event.classType === "belt_test" ? "Belt Test" : event.classType === "seminar" ? "Seminar" : "Class") : "Grading"}
            </Badge>
            {event.status && event.status !== "active" && (
              <Badge variant="secondary" className="text-xs">{event.status}</Badge>
            )}
          </div>
          <h4 className="font-medium text-sm">{event.title}</h4>
          <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5 text-xs text-muted-foreground">
            {event.time && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {event.time}{event.duration ? ` (${event.duration} min)` : ""}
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
      </div>
    </div>
  );
}

export default function SchoolCalendar() {
  const { t } = useTranslation();
  const today = new Date();
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [weekStart, setWeekStart] = useState<Date>(getMonday(today));

  const { data: schoolProfile } = useQuery<{ calendarShowClasses?: boolean; calendarShowGradingSessions?: boolean }>({
    queryKey: ["/api/school-profile"],
  });

  const showClasses = schoolProfile?.calendarShowClasses !== false;
  const showGrading = schoolProfile?.calendarShowGradingSessions !== false;

  const { data: allClasses = [] } = useQuery<ClassSession[]>({
    queryKey: ["/api/classes"],
    enabled: showClasses,
  });

  const classes = useMemo(() => allClasses.filter(c => c.recurrence === "weekly"), [allClasses]);
  const oneOffClasses = useMemo(() => allClasses.filter(c => c.recurrence === "one_off"), [allClasses]);

  const { data: gradingSessions = [] } = useQuery<GradingSession[]>({
    queryKey: ["/api/grading-sessions"],
    enabled: showGrading,
  });

  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};

    const addEvent = (dateKey: string, event: CalendarEvent) => {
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

    for (const dateKey of Object.keys(map)) {
      map[dateKey].sort((a, b) => {
        if (a.time && b.time) return a.time.localeCompare(b.time);
        if (a.time) return -1;
        if (b.time) return 1;
        return 0;
      });
    }

    return map;
  }, [classes, oneOffClasses, gradingSessions, currentYear, currentMonth, viewMode, weekStart]);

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
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <CalendarIcon className="w-6 h-6" />
            {t("nav.calendar", "School Calendar")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {totalEvents} {totalEvents === 1 ? "event" : "events"} this {viewMode === "month" ? "month" : "week"}
          </p>
        </div>
        <div className="flex items-center gap-2">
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

                return (
                  <div
                    key={dateKey}
                    data-testid={`calendar-day-${dateKey}`}
                    className={`bg-background p-1 min-h-[80px] sm:min-h-[100px] cursor-pointer transition-colors hover:bg-accent/50 ${
                      !isCurrentMonth ? "opacity-40" : ""
                    } ${isSelected ? "ring-2 ring-primary ring-inset" : ""}`}
                    onClick={() => setSelectedDate(isSelected ? null : dateKey)}
                  >
                    <div className={`text-xs sm:text-sm font-medium mb-0.5 w-6 h-6 flex items-center justify-center rounded-full ${
                      isToday ? "bg-primary text-primary-foreground" : ""
                    }`}>
                      {date.getDate()}
                    </div>
                    <div className="space-y-0.5 hidden sm:block">
                      {events.slice(0, 3).map((event) => (
                        <EventBadge key={event.id} event={event} />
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
                    }`}
                    onClick={() => setSelectedDate(isSelected ? null : dateKey)}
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
                        <EventBadge key={event.id} event={event} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-blue-100 border border-blue-200 dark:bg-blue-900/30 dark:border-blue-800" />
          Classes
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-amber-100 border border-amber-200 dark:bg-amber-900/30 dark:border-amber-800" />
          Grading Sessions
        </span>
      </div>

      {selectedDate && (
        <Card data-testid="selected-day-detail">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              {selectedDateObj && (
                <>
                  {DAY_NAMES[(selectedDateObj.getDay() + 6) % 7]},{" "}
                  {selectedDateObj.getDate()} {MONTH_NAMES[selectedDateObj.getMonth()]} {selectedDateObj.getFullYear()}
                </>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {selectedEvents.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">No events on this day</p>
            ) : (
              <div className="space-y-2">
                {selectedEvents.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
