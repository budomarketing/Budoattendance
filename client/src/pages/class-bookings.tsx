import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { CalendarCheck, Settings, Users, Clock, Loader2, ChevronRight, CheckCircle, XCircle, ArrowUp } from "lucide-react";

export default function ClassBookings() {
  const [classes, setClasses] = useState<any[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [selectedSession, setSelectedSession] = useState<any>(null);
  const [roster, setRoster] = useState<any>({ bookings: [], waitlist: [] });
  const [settings, setSettings] = useState<any>(null);
  const [settingsForm, setSettingsForm] = useState({
    isEnabled: false,
    bookingOpenDaysAhead: 14,
    bookingCloseMinutesBefore: 60,
    cancelCloseMinutesBefore: 120,
    allowWaitlist: false,
  });
  const [loading, setLoading] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    loadClasses();
  }, []);

  const loadClasses = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/classes", { credentials: "include" });
      if (res.ok) {
        setClasses(await res.json());
      }
    } catch {}
    setLoading(false);
  };

  const selectClass = async (classId: string) => {
    setSelectedClassId(classId);
    setSelectedSession(null);
    setLoading(true);
    try {
      const [settingsRes, sessionsRes] = await Promise.all([
        fetch(`/api/class-booking-settings/${classId}`, { credentials: "include" }),
        fetch(`/api/class-sessions/${classId}`, { credentials: "include" }),
      ]);
      if (settingsRes.ok) {
        const s = await settingsRes.json();
        setSettings(s);
        if (s) {
          setSettingsForm({
            isEnabled: s.isEnabled === 1,
            bookingOpenDaysAhead: s.bookingOpenDaysAhead || 14,
            bookingCloseMinutesBefore: s.bookingCloseMinutesBefore || 60,
            cancelCloseMinutesBefore: s.cancelCloseMinutesBefore || 120,
            allowWaitlist: s.allowWaitlist === 1,
          });
        } else {
          setSettingsForm({
            isEnabled: false,
            bookingOpenDaysAhead: 14,
            bookingCloseMinutesBefore: 60,
            cancelCloseMinutesBefore: 120,
            allowWaitlist: false,
          });
        }
      }
      if (sessionsRes.ok) setSessions(await sessionsRes.json());
    } catch {}
    setLoading(false);
  };

  const saveSettings = async () => {
    if (!selectedClassId) return;
    setSavingSettings(true);
    try {
      const res = await fetch(`/api/class-booking-settings/${selectedClassId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          isEnabled: settingsForm.isEnabled ? 1 : 0,
          bookingOpenDaysAhead: settingsForm.bookingOpenDaysAhead,
          bookingCloseMinutesBefore: settingsForm.bookingCloseMinutesBefore,
          cancelCloseMinutesBefore: settingsForm.cancelCloseMinutesBefore,
          allowWaitlist: settingsForm.allowWaitlist ? 1 : 0,
        }),
      });
      if (res.ok) {
        toast({ title: "Settings saved" });
        setSettings(await res.json());
      }
    } catch {
      toast({ title: "Error", description: "Failed to save settings", variant: "destructive" });
    }
    setSavingSettings(false);
  };

  const loadRoster = async (sessionInstanceId: string) => {
    try {
      const res = await fetch(`/api/session-roster/${sessionInstanceId}`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setRoster({ bookings: data.bookings || [], waitlist: data.waitlist || [] });
        setSelectedSession(data.session);
      }
    } catch {}
  };

  const adminCancelBooking = async (bookingId: string) => {
    try {
      const res = await fetch(`/api/admin/bookings/${bookingId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        toast({ title: "Booking cancelled" });
        if (selectedSession) loadRoster(selectedSession.id);
      }
    } catch {
      toast({ title: "Error", variant: "destructive" });
    }
  };

  const promoteWaitlist = async (waitlistId: string) => {
    try {
      const res = await fetch(`/api/admin/waitlist/${waitlistId}/promote`, {
        method: "POST",
        credentials: "include",
      });
      if (res.ok) {
        toast({ title: "Student promoted from waitlist" });
        if (selectedSession) loadRoster(selectedSession.id);
      }
    } catch {
      toast({ title: "Error", variant: "destructive" });
    }
  };

  const removeWaitlist = async (waitlistId: string) => {
    try {
      const res = await fetch(`/api/admin/waitlist/${waitlistId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        toast({ title: "Removed from waitlist" });
        if (selectedSession) loadRoster(selectedSession.id);
      }
    } catch {
      toast({ title: "Error", variant: "destructive" });
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  };

  const selectedClass = classes.find(c => c.id === selectedClassId);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <CalendarCheck className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Class Bookings</h1>
          <p className="text-muted-foreground">Manage online booking settings, view rosters, and handle waitlists</p>
        </div>
      </div>

      {!selectedClassId ? (
        <Card>
          <CardHeader>
            <CardTitle>Select a Class</CardTitle>
            <CardDescription>Choose a class to manage its booking settings and view session rosters</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : classes.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No classes found. Create classes first.</p>
            ) : (
              <div className="grid gap-3">
                {classes.map((cls) => (
                  <button
                    key={cls.id}
                    onClick={() => selectClass(cls.id)}
                    className="flex items-center justify-between p-4 rounded-lg border hover:bg-muted/50 transition-colors text-left w-full"
                    data-testid={`class-select-${cls.id}`}
                  >
                    <div>
                      <h4 className="font-medium">{cls.name}</h4>
                      <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1">
                        <span>{cls.day} {cls.time}</span>
                        {cls.instructor && <span>{cls.instructor}</span>}
                        {cls.location && <span>{cls.location}</span>}
                        <Badge variant="outline">{cls.capacity} capacity</Badge>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground" />
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <Button variant="ghost" onClick={() => { setSelectedClassId(null); setSelectedSession(null); }} data-testid="btn-back">
            ← Back to Classes
          </Button>

          <Tabs defaultValue="sessions">
            <TabsList>
              <TabsTrigger value="sessions" data-testid="tab-sessions">
                <CalendarCheck className="w-4 h-4 mr-2" />
                Sessions & Roster
              </TabsTrigger>
              <TabsTrigger value="settings" data-testid="tab-settings">
                <Settings className="w-4 h-4 mr-2" />
                Booking Settings
              </TabsTrigger>
            </TabsList>

            <TabsContent value="sessions" className="space-y-4">
              {selectedSession ? (
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Users className="w-5 h-5" />
                          <span className="text-base sm:text-lg">Session Roster - {formatDate(selectedSession.sessionDate)}</span>
                        </CardTitle>
                        <CardDescription>
                          {selectedSession.startTime} - {selectedSession.endTime} &middot; {selectedClass?.name}
                        </CardDescription>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => setSelectedSession(null)} data-testid="btn-back-sessions">
                        ← Sessions
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div>
                      <h3 className="font-semibold text-sm uppercase text-muted-foreground mb-3">
                        Bookings ({roster.bookings.filter((b: any) => b.status === 'booked').length})
                      </h3>
                      {roster.bookings.filter((b: any) => b.status === 'booked').length === 0 ? (
                        <p className="text-sm text-muted-foreground">No bookings yet</p>
                      ) : (
                        <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Student</TableHead>
                              <TableHead className="hidden sm:table-cell">Source</TableHead>
                              <TableHead className="hidden sm:table-cell">Booked At</TableHead>
                              <TableHead></TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {roster.bookings.filter((b: any) => b.status === 'booked').map((booking: any) => (
                              <TableRow key={booking.id} data-testid={`roster-booking-${booking.id}`}>
                                <TableCell className="font-medium">
                                  {booking.student ? `${booking.student.firstName} ${booking.student.lastName}` : booking.studentId}
                                </TableCell>
                                <TableCell className="hidden sm:table-cell">
                                  <Badge variant="outline">{booking.source || 'portal'}</Badge>
                                </TableCell>
                                <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                                  {booking.createdAt ? new Date(booking.createdAt).toLocaleString('en-GB') : '—'}
                                </TableCell>
                                <TableCell>
                                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => adminCancelBooking(booking.id)} data-testid={`btn-cancel-booking-${booking.id}`}>
                                    <XCircle className="w-4 h-4 mr-1" /> Cancel
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        </div>
                      )}
                    </div>

                    {roster.waitlist.length > 0 && (
                      <div>
                        <h3 className="font-semibold text-sm uppercase text-muted-foreground mb-3">
                          Waitlist ({roster.waitlist.length})
                        </h3>
                        <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>#</TableHead>
                              <TableHead>Student</TableHead>
                              <TableHead className="hidden sm:table-cell">Message</TableHead>
                              <TableHead></TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {roster.waitlist.map((entry: any) => (
                              <TableRow key={entry.id} data-testid={`roster-waitlist-${entry.id}`}>
                                <TableCell>{entry.position}</TableCell>
                                <TableCell className="font-medium">
                                  {entry.student ? `${entry.student.firstName} ${entry.student.lastName}` : entry.studentId}
                                </TableCell>
                                <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">{entry.message || '—'}</TableCell>
                                <TableCell>
                                  <div className="flex gap-1">
                                    <Button size="sm" variant="ghost" onClick={() => promoteWaitlist(entry.id)} data-testid={`btn-promote-${entry.id}`}>
                                      <ArrowUp className="w-4 h-4 mr-1" /> Promote
                                    </Button>
                                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => removeWaitlist(entry.id)} data-testid={`btn-remove-wl-${entry.id}`}>
                                      <XCircle className="w-4 h-4" />
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle>Upcoming Sessions - {selectedClass?.name}</CardTitle>
                    <CardDescription>Click a session to view and manage its roster</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {loading ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="w-6 h-6 animate-spin" />
                      </div>
                    ) : sessions.length === 0 ? (
                      <p className="text-muted-foreground text-center py-8">
                        {settings?.isEnabled ? "No upcoming sessions found" : "Enable bookings in Settings tab first"}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {sessions.map((session: any) => (
                          <button
                            key={session.id}
                            onClick={() => loadRoster(session.id)}
                            className="flex items-center justify-between p-4 rounded-lg border hover:bg-muted/50 transition-colors text-left w-full"
                            data-testid={`session-row-${session.id}`}
                          >
                            <div>
                              <h4 className="font-medium">{formatDate(session.sessionDate)}</h4>
                              <div className="text-sm text-muted-foreground">
                                {session.startTime} - {session.endTime}
                                {session.instructor && ` · ${session.instructor}`}
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <Badge variant={session.bookedCount >= session.capacity ? "destructive" : "secondary"}>
                                {session.bookedCount} / {session.capacity} booked
                              </Badge>
                              {session.waitlistCount > 0 && (
                                <Badge variant="outline">
                                  <Clock className="w-3 h-3 mr-1" /> {session.waitlistCount} waitlisted
                                </Badge>
                              )}
                              <ChevronRight className="w-5 h-5 text-muted-foreground" />
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="settings">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="w-5 h-5" />
                    Booking Settings - {selectedClass?.name}
                  </CardTitle>
                  <CardDescription>Configure how parents can book into this class</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-base font-medium">Enable Online Booking</Label>
                      <p className="text-sm text-muted-foreground">Allow parents to book sessions via the Student Portal</p>
                    </div>
                    <Switch
                      checked={settingsForm.isEnabled}
                      onCheckedChange={(v) => setSettingsForm(f => ({ ...f, isEnabled: v }))}
                      data-testid="switch-enable-booking"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Booking Opens (days ahead)</Label>
                      <Input
                        type="number"
                        min={1}
                        max={56}
                        value={settingsForm.bookingOpenDaysAhead}
                        onChange={(e) => setSettingsForm(f => ({ ...f, bookingOpenDaysAhead: parseInt(e.target.value) || 14 }))}
                        data-testid="input-open-days"
                      />
                      <p className="text-xs text-muted-foreground">How many days before a session it becomes bookable</p>
                    </div>

                    <div className="space-y-2">
                      <Label>Booking Closes (minutes before)</Label>
                      <Input
                        type="number"
                        min={0}
                        max={1440}
                        value={settingsForm.bookingCloseMinutesBefore}
                        onChange={(e) => setSettingsForm(f => ({ ...f, bookingCloseMinutesBefore: parseInt(e.target.value) || 60 }))}
                        data-testid="input-close-minutes"
                      />
                      <p className="text-xs text-muted-foreground">How many minutes before a session booking closes</p>
                    </div>

                    <div className="space-y-2">
                      <Label>Cancellation Closes (minutes before)</Label>
                      <Input
                        type="number"
                        min={0}
                        max={1440}
                        value={settingsForm.cancelCloseMinutesBefore}
                        onChange={(e) => setSettingsForm(f => ({ ...f, cancelCloseMinutesBefore: parseInt(e.target.value) || 120 }))}
                        data-testid="input-cancel-minutes"
                      />
                      <p className="text-xs text-muted-foreground">How many minutes before a session cancellation is blocked</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-base font-medium">Allow Waitlist</Label>
                      <p className="text-sm text-muted-foreground">When sessions are full, let parents join a waitlist</p>
                    </div>
                    <Switch
                      checked={settingsForm.allowWaitlist}
                      onCheckedChange={(v) => setSettingsForm(f => ({ ...f, allowWaitlist: v }))}
                      data-testid="switch-waitlist"
                    />
                  </div>

                  <Button onClick={saveSettings} disabled={savingSettings} data-testid="btn-save-settings">
                    {savingSettings ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                    Save Settings
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
