import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Download, FileSpreadsheet, Users, Calendar, Star, UserX, Loader2, CalendarIcon, ClipboardCheck, TrendingUp, ArrowLeft } from "lucide-react";
import { useState, useMemo } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useStore } from "@/lib/store";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format } from "date-fns";
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

interface ReportCard {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  endpoint: string;
  filename: string;
}

const reports: ReportCard[] = [
  {
    id: "students",
    title: "Student List",
    description: "Export all students with their details, belt ranks, and enrollment status.",
    icon: Users,
    endpoint: "/api/reports/students",
    filename: "student-list.csv"
  },
  {
    id: "attendance",
    title: "Attendance Report",
    description: "Export attendance records showing who attended which classes.",
    icon: Calendar,
    endpoint: "/api/reports/attendance",
    filename: "attendance-report.csv"
  },
  {
    id: "missed",
    title: "Missed Classes",
    description: "Export records of students who were absent from classes.",
    icon: UserX,
    endpoint: "/api/reports/missed-classes",
    filename: "missed-classes.csv"
  },
  {
    id: "points",
    title: "Points Awards",
    description: "Export student points and awards earned.",
    icon: Star,
    endpoint: "/api/reports/points",
    filename: "points-awards.csv"
  },
  {
    id: "grading",
    title: "Grading Results",
    description: "Export grading and testing session results including scores, percentages, and pass/fail outcomes.",
    icon: ClipboardCheck,
    endpoint: "/api/reports/grading",
    filename: "grading-results.csv"
  },
  {
    id: "attendance-vs-membership",
    title: "Attendance vs Membership Length",
    description: "Export data showing correlation between attendance rate and how long students have been members.",
    icon: TrendingUp,
    endpoint: "/api/reports/attendance-vs-membership",
    filename: "attendance-vs-membership.csv"
  }
];

export default function Reports() {
  const { toast } = useToast();
  const { locations, students } = useStore();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<string>("all");
  const [startDate, setStartDate] = useState<Date | undefined>(undefined);
  const [endDate, setEndDate] = useState<Date | undefined>(undefined);

  const membershipChartData = useMemo(() => {
    const now = new Date();
    const activeStudents = students.filter(s => s.status === "active" && s.joinDate);
    return activeStudents.map(s => {
      const joinDate = new Date(s.joinDate);
      const months = Math.max(1, Math.round((now.getTime() - joinDate.getTime()) / (1000 * 60 * 60 * 24 * 30.44)));
      return {
        name: `${s.firstName} ${s.lastName}`,
        months,
        attendanceRate: s.attendanceRate,
      };
    });
  }, [students]);

  const membershipBuckets = useMemo(() => {
    const buckets = [
      { label: "0-3 months", min: 0, max: 3, students: [] as typeof membershipChartData },
      { label: "4-6 months", min: 4, max: 6, students: [] as typeof membershipChartData },
      { label: "7-12 months", min: 7, max: 12, students: [] as typeof membershipChartData },
      { label: "1-2 years", min: 13, max: 24, students: [] as typeof membershipChartData },
      { label: "2+ years", min: 25, max: Infinity, students: [] as typeof membershipChartData },
    ];
    for (const s of membershipChartData) {
      const bucket = buckets.find(b => s.months >= b.min && s.months <= b.max);
      if (bucket) bucket.students.push(s);
    }
    return buckets.map(b => ({
      label: b.label,
      count: b.students.length,
      avgAttendance: b.students.length > 0 ? Math.round(b.students.reduce((sum, s) => sum + s.attendanceRate, 0) / b.students.length) : 0,
    }));
  }, [membershipChartData]);

  const handleDownload = async (report: ReportCard) => {
    setDownloadingId(report.id);
    try {
      const params = new URLSearchParams();
      if (selectedLocation !== "all") {
        params.set("locationId", selectedLocation);
      }
      if (startDate) {
        params.set("startDate", format(startDate, "yyyy-MM-dd"));
      }
      if (endDate) {
        params.set("endDate", format(endDate, "yyyy-MM-dd"));
      }
      const queryString = params.toString();
      const url = queryString ? `${report.endpoint}?${queryString}` : report.endpoint;
      
      const response = await fetch(url, { credentials: "include" });
      
      if (!response.ok) {
        throw new Error("Failed to generate report");
      }
      
      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = report.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(downloadUrl);
      
      toast({ title: "Report Downloaded", description: `${report.title} has been exported.` });
    } catch (error) {
      toast({ title: "Download Failed", description: "Could not generate the report.", variant: "destructive" });
    }
    setDownloadingId(null);
  };

  return (
    <Layout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">Reports</h1>
            <p className="text-muted-foreground">Download data exports for your school</p>
          </div>
        </div>
      </div>

      <Card className="mb-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Filter Options</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4 flex-wrap">
            <div className="space-y-2 sm:min-w-[200px]">
              <Label>Location</Label>
              <Select value={selectedLocation} onValueChange={setSelectedLocation}>
                <SelectTrigger data-testid="select-report-location">
                  <SelectValue placeholder="All Locations" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Locations</SelectItem>
                  {locations.map(location => (
                    <SelectItem key={location.id} value={location.id}>
                      {location.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Start Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full sm:w-[200px] justify-start text-left font-normal"
                    data-testid="button-start-date"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={startDate}
                    onSelect={setStartDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label>End Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full sm:w-[200px] justify-start text-left font-normal"
                    data-testid="button-end-date"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {endDate ? format(endDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={endDate}
                    onSelect={setEndDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            {(startDate || endDate) && (
              <div className="space-y-2">
                <Label className="invisible">Clear</Label>
                <Button
                  variant="ghost"
                  onClick={() => { setStartDate(undefined); setEndDate(undefined); }}
                  data-testid="button-clear-dates"
                >
                  Clear Dates
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-lg bg-primary/10">
              <TrendingUp className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1">
              <CardTitle className="text-lg">Attendance vs Membership Length</CardTitle>
              <CardDescription className="mt-1">
                See the correlation between how often students attend and how long they stay members. 
                Consistency = results + confidence + progress.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {membershipChartData.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No active students with attendance data yet.</p>
          ) : (
            <>
              <div className="h-[350px] w-full mb-6">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 10, right: 30, bottom: 20, left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      type="number"
                      dataKey="months"
                      name="Membership"
                      unit=" mo"
                      label={{ value: "Membership Length (Months)", position: "bottom", offset: 5 }}
                    />
                    <YAxis
                      type="number"
                      dataKey="attendanceRate"
                      name="Attendance"
                      unit="%"
                      domain={[0, 100]}
                      label={{ value: "Attendance Rate (%)", angle: -90, position: "insideLeft" }}
                    />
                    <Tooltip
                      cursor={{ strokeDasharray: "3 3" }}
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          return (
                            <div className="bg-popover text-popover-foreground border rounded-lg shadow-lg p-3 text-sm">
                              <p className="font-semibold">{data.name}</p>
                              <p>Membership: {data.months} month{data.months !== 1 ? 's' : ''}</p>
                              <p>Attendance: {data.attendanceRate}%</p>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Scatter data={membershipChartData} fill="#8884d8">
                      {membershipChartData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.attendanceRate >= 80 ? "#22c55e" : entry.attendanceRate >= 50 ? "#f59e0b" : "#ef4444"}
                        />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>

              <div className="flex items-center gap-4 mb-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-green-500 inline-block" /> 80%+ attendance</span>
                <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-yellow-500 inline-block" /> 50-79% attendance</span>
                <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-red-500 inline-block" /> Below 50%</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {membershipBuckets.map((bucket) => (
                  <div key={bucket.label} className="border rounded-lg p-3 text-center">
                    <p className="text-xs text-muted-foreground mb-1">{bucket.label}</p>
                    <p className="text-lg font-bold">{bucket.count}</p>
                    <p className="text-xs text-muted-foreground">students</p>
                    <p className={`text-sm font-semibold mt-1 ${bucket.avgAttendance >= 80 ? 'text-green-600' : bucket.avgAttendance >= 50 ? 'text-yellow-600' : 'text-red-600'}`}>
                      {bucket.avgAttendance}% avg
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {reports.map((report) => {
          const Icon = report.icon;
          const isDownloading = downloadingId === report.id;
          
          return (
            <Card key={report.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start gap-4">
                  <div className="p-3 rounded-lg bg-primary/10">
                    <Icon className="w-6 h-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <CardTitle className="text-lg">{report.title}</CardTitle>
                    <CardDescription className="mt-1">{report.description}</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Button
                  onClick={() => handleDownload(report)}
                  disabled={isDownloading}
                  className="w-full"
                  data-testid={`button-download-${report.id}`}
                >
                  {isDownloading ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4 mr-2" />
                  )}
                  {isDownloading ? "Generating..." : "Download CSV"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </Layout>
  );
}
