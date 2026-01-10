
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Users, Calendar, Trophy, Activity, ArrowUpRight, ArrowDownRight, AlertTriangle, Download, Smartphone, Share } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useStore } from "@/lib/store";
import { useMemo, useState } from "react";
import { format, subMonths, differenceInDays, parseISO } from "date-fns";
import { Link } from "wouter";
import { BeltBadge } from "@/components/belt-badge";
import { usePwaInstall } from "@/hooks/use-pwa-install";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

function InstallAppButton({ isInstallable, onInstall }: { isInstallable: boolean; onInstall: () => void }) {
  const [open, setOpen] = useState(false);
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const isAndroid = /Android/.test(navigator.userAgent);
  const isMac = /Macintosh/.test(navigator.userAgent);
  const isWindows = /Windows/.test(navigator.userAgent);

  if (isInstallable) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={onInstall}
        className="flex items-center gap-2"
        data-testid="button-install-app"
      >
        <Smartphone className="w-4 h-4" />
        Install App
      </Button>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="flex items-center gap-2"
          data-testid="button-install-app"
        >
          <Download className="w-4 h-4" />
          Install App
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Install Budo Attendance</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <p className="text-sm text-muted-foreground">
            Add this app to your device for quick access:
          </p>
          
          {isIOS && (
            <div className="space-y-2 p-3 bg-muted rounded-lg">
              <p className="font-medium flex items-center gap-2">
                <Share className="w-4 h-4" /> iPhone / iPad
              </p>
              <ol className="text-sm text-muted-foreground list-decimal list-inside space-y-1">
                <li>Tap the Share button in Safari</li>
                <li>Scroll down and tap "Add to Home Screen"</li>
                <li>Tap "Add" to confirm</li>
              </ol>
            </div>
          )}

          {isAndroid && (
            <div className="space-y-2 p-3 bg-muted rounded-lg">
              <p className="font-medium flex items-center gap-2">
                <Smartphone className="w-4 h-4" /> Android
              </p>
              <ol className="text-sm text-muted-foreground list-decimal list-inside space-y-1">
                <li>Tap the menu (3 dots) in Chrome</li>
                <li>Tap "Add to Home Screen" or "Install App"</li>
                <li>Tap "Add" to confirm</li>
              </ol>
            </div>
          )}

          {(isMac || isWindows || (!isIOS && !isAndroid)) && (
            <div className="space-y-2 p-3 bg-muted rounded-lg">
              <p className="font-medium flex items-center gap-2">
                <Download className="w-4 h-4" /> Desktop (Chrome/Edge)
              </p>
              <ol className="text-sm text-muted-foreground list-decimal list-inside space-y-1">
                <li>Click the install icon in the address bar</li>
                <li>Or click menu → "Install Budo Attendance"</li>
                <li>Click "Install" to confirm</li>
              </ol>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  JPY: "¥",
  AUD: "A$",
  CAD: "C$",
};

export default function Dashboard() {
  const { students, classes, attendance, schoolProfile } = useStore();
  const currencySymbol = CURRENCY_SYMBOLS[schoolProfile.currency] || schoolProfile.currency;
  const { isInstallable, install } = usePwaInstall();

  // Calculate stats dynamically
  const totalStudents = students.length;
  const activeClasses = classes.length;
  
  const retentionRate = useMemo(() => {
    // Simple mock calculation: (Active Students / Total Students) * 100
    // For now, let's assume 'active' status means retained
    const activeCount = students.filter(s => s.status === 'active').length;
    return totalStudents > 0 ? ((activeCount / totalStudents) * 100).toFixed(1) : "0.0";
  }, [students, totalStudents]);

  const attendanceRate = useMemo(() => {
    if (attendance.length === 0) return 0;
    const present = attendance.filter(r => r.status === 'present').length;
    return ((present / attendance.length) * 100).toFixed(1);
  }, [attendance]);

  // Mock growth data based on total students to show some "dynamic" chart
  const growthData = useMemo(() => {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      months.push({
        name: format(subMonths(new Date(), i), 'MMM'),
        students: Math.max(20, totalStudents - (i * 5)) // Fake historical data relative to current
      });
    }
    return months;
  }, [totalStudents]);


  // Students missing classes for more than 14 days
  const missingStudents = useMemo(() => {
    const today = new Date();
    return students.filter(student => {
      if (!student.lastAttendance || student.status !== 'active') return false;
      const lastDate = parseISO(student.lastAttendance);
      const daysMissing = differenceInDays(today, lastDate);
      return daysMissing > 14;
    }).map(student => {
      const lastDate = parseISO(student.lastAttendance!);
      const daysMissing = differenceInDays(new Date(), lastDate);
      return { ...student, daysMissing };
    }).sort((a, b) => b.daysMissing - a.daysMissing);
  }, [students]);

  return (
    <Layout>
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Overview of your schools and performance</p>
        </div>
        <div className="flex items-center gap-3">
          <InstallAppButton isInstallable={isInstallable} onInstall={install} />
          <div className="flex items-center gap-2 text-sm text-muted-foreground bg-secondary/50 px-3 py-1 rounded-full border border-border">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
            All Systems Operational
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Students</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStudents}</div>
            <p className="text-xs text-muted-foreground flex items-center mt-1">
              <span className="text-green-500 flex items-center mr-1"><ArrowUpRight className="w-3 h-3" /> +12%</span>
              from last month
            </p>
          </CardContent>
        </Card>
        
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Classes</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeClasses}</div>
            <p className="text-xs text-muted-foreground flex items-center mt-1">
              <span className="text-green-500 flex items-center mr-1"><ArrowUpRight className="w-3 h-3" /> +2</span>
              new this week
            </p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{attendanceRate}%</div>
            <p className="text-xs text-muted-foreground flex items-center mt-1">
              <span className="text-red-500 flex items-center mr-1"><ArrowDownRight className="w-3 h-3" /> -1.2%</span>
              from last month
            </p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow border-primary/20 bg-primary/5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-primary">Retention Rate</CardTitle>
            <Trophy className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{retentionRate}%</div>
            <p className="text-xs text-primary/70 flex items-center mt-1">
              Active students retained
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        {/* Growth Chart */}
        <Card className="lg:col-span-4 shadow-sm">
          <CardHeader>
            <CardTitle>Student Growth</CardTitle>
            <CardDescription>Active students over the last 6 months</CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            <div className="h-[200px] sm:h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={growthData}>
                  <defs>
                    <linearGradient id="colorStudents" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="name" 
                    stroke="hsl(var(--muted-foreground))" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false} 
                  />
                  <YAxis 
                    stroke="hsl(var(--muted-foreground))" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false} 
                    tickFormatter={(value) => `${value}`} 
                  />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '8px', border: '1px solid hsl(var(--border))' }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="students" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={2}
                    fillOpacity={1} 
                    fill="url(#colorStudents)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card className="lg:col-span-3 shadow-sm">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest updates from your school</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
              <Activity className="w-12 h-12 mb-4 opacity-50" />
              <p className="text-sm">No recent activity</p>
              <p className="text-xs mt-1">Activity will appear here as you use the system</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Students at Risk */}
      <Card className={missingStudents.length > 0 ? "border-amber-500/30 bg-amber-500/5" : ""}>
        <CardHeader>
          <CardTitle className={`flex items-center gap-2 ${missingStudents.length > 0 ? "text-amber-600" : ""}`}>
            <AlertTriangle className="w-5 h-5" />
            Students at Risk
            {missingStudents.length > 0 && (
              <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-amber-500/20 text-amber-600">
                {missingStudents.length}
              </span>
            )}
          </CardTitle>
          <CardDescription>
            Active students who haven't attended class in more than 14 days
          </CardDescription>
        </CardHeader>
        <CardContent>
          {missingStudents.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground">
              <p>No students at risk - all active students have attended recently!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {missingStudents.map((student) => (
                <Link key={student.id} href={`/students/${student.id}`}>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-background hover:bg-secondary/50 transition-colors cursor-pointer border border-border">
                    <div className="flex items-center gap-3">
                      <Avatar className="w-10 h-10">
                        <AvatarImage src={student.photoUrl || undefined} alt={`${student.firstName} ${student.lastName}`} />
                        <AvatarFallback className="text-sm font-medium">
                          {student.firstName[0]}{student.lastName[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">{student.firstName} {student.lastName}</p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{student.school}</span>
                          <span>•</span>
                          <BeltBadge 
                            color={student.beltColor || 'white'} 
                            stripe={student.beltStripe || undefined}
                            stripeCount={student.stripeCount || 0}
                            className="px-2 py-0.5 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-amber-600">{student.daysMissing} days</p>
                      <p className="text-xs text-muted-foreground">
                        Last: {format(parseISO(student.lastAttendance!), 'MMM d')}
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </Layout>
  );
}

