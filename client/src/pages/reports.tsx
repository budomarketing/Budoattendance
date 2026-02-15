import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Download, FileSpreadsheet, Users, Calendar, Star, UserX, Loader2, CalendarIcon, ClipboardCheck } from "lucide-react";
import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useStore } from "@/lib/store";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format } from "date-fns";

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
  }
];

export default function Reports() {
  const { toast } = useToast();
  const { locations } = useStore();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<string>("all");
  const [startDate, setStartDate] = useState<Date | undefined>(undefined);
  const [endDate, setEndDate] = useState<Date | undefined>(undefined);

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
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold uppercase tracking-tight">Reports</h1>
          <p className="text-muted-foreground">Download data exports for your school</p>
        </div>
      </div>

      <Card className="mb-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Filter Options</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4 flex-wrap">
            <div className="space-y-2 min-w-[200px]">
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
                    className="w-[200px] justify-start text-left font-normal"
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
                    className="w-[200px] justify-start text-left font-normal"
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
