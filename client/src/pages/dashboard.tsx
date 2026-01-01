
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Calendar, Trophy, Activity, ArrowUpRight, ArrowDownRight, AlertTriangle, DollarSign, CreditCard, Wallet, TrendingUp } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, BarChart, Bar, Cell, PieChart, Pie, Legend } from "recharts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { RECENT_ACTIVITY } from "@/lib/mock-data";
import { useStore } from "@/lib/store";
import { useMemo } from "react";
import { format, subMonths, differenceInDays, parseISO } from "date-fns";
import { Link } from "wouter";
import { BeltBadge } from "@/components/belt-badge";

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

  // Mock income data by source
  const incomeData = useMemo(() => {
    const sources = [
      { name: 'Memberships', amount: 8500, percentage: 68, color: 'hsl(var(--primary))' },
      { name: 'Drop-in Classes', amount: 1850, percentage: 15, color: 'hsl(210, 70%, 50%)' },
      { name: 'Equipment Sales', amount: 1200, percentage: 10, color: 'hsl(150, 60%, 45%)' },
      { name: 'Events & Seminars', amount: 950, percentage: 7, color: 'hsl(45, 90%, 50%)' },
    ];
    const total = sources.reduce((acc, s) => acc + s.amount, 0);
    return { sources, total };
  }, []);

  // Monthly income trend data
  const incomeByMonth = useMemo(() => {
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const baseAmount = 10000 + Math.random() * 3000;
      months.push({
        name: format(subMonths(new Date(), i), 'MMM'),
        memberships: Math.round(baseAmount * 0.68),
        dropins: Math.round(baseAmount * 0.15),
        equipment: Math.round(baseAmount * 0.10),
        events: Math.round(baseAmount * 0.07),
      });
    }
    return months;
  }, []);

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
        <div className="flex items-center gap-2 text-sm text-muted-foreground bg-secondary/50 px-3 py-1 rounded-full border border-border">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
          All Systems Operational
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
            <CardTitle className="text-sm font-medium text-primary">Revenue YTD</CardTitle>
            <Trophy className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{currencySymbol}124,500</div>
            <p className="text-xs text-primary/70 flex items-center mt-1">
              <span className="flex items-center mr-1"><ArrowUpRight className="w-3 h-3" /> +18%</span>
              annual growth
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
            <CardDescription>Latest updates from all schools</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {RECENT_ACTIVITY.map((activity) => (
                <div key={activity.id} className="flex gap-4 items-start">
                  <div className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center shrink-0">
                    <activity.icon className="w-4 h-4 text-primary" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-medium leading-none">{activity.text}</p>
                    <p className="text-xs text-muted-foreground">{activity.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Income Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <Card className="lg:col-span-4 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              Income Overview
            </CardTitle>
            <CardDescription>Revenue breakdown by source (last 6 months)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[200px] sm:h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={incomeByMonth}>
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
                    tickFormatter={(value) => `${currencySymbol}${(value / 1000).toFixed(0)}k`} 
                  />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '8px', border: '1px solid hsl(var(--border))' }}
                    formatter={(value: number) => [`${currencySymbol}${value.toLocaleString()}`, '']}
                  />
                  <Bar dataKey="memberships" stackId="a" fill="hsl(var(--primary))" name="Memberships" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="dropins" stackId="a" fill="hsl(210, 70%, 50%)" name="Drop-ins" />
                  <Bar dataKey="equipment" stackId="a" fill="hsl(150, 60%, 45%)" name="Equipment" />
                  <Bar dataKey="events" stackId="a" fill="hsl(45, 90%, 50%)" name="Events" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="w-5 h-5" />
              Revenue Sources
            </CardTitle>
            <CardDescription>This month's income breakdown</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="text-center pb-4 border-b">
                <p className="text-3xl font-bold">{currencySymbol}{incomeData.total.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground">Total this month</p>
              </div>
              <div className="space-y-3">
                {incomeData.sources.map((source) => (
                  <div key={source.name} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{source.name}</span>
                      <span className="text-muted-foreground">{currencySymbol}{source.amount.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Progress value={source.percentage} className="h-2" />
                      <span className="text-xs text-muted-foreground w-10">{source.percentage}%</span>
                    </div>
                  </div>
                ))}
              </div>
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
                      <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center">
                        <span className="text-sm font-medium">
                          {student.firstName[0]}{student.lastName[0]}
                        </span>
                      </div>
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

