import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Download, FileSpreadsheet, Users, Calendar, Star, UserX, Loader2 } from "lucide-react";
import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useStore } from "@/lib/store";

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
  }
];

export default function Reports() {
  const { toast } = useToast();
  const { locations } = useStore();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<string>("all");

  const handleDownload = async (report: ReportCard) => {
    setDownloadingId(report.id);
    try {
      const url = selectedLocation === "all" 
        ? report.endpoint 
        : `${report.endpoint}?locationId=${selectedLocation}`;
      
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
          <div className="flex flex-col sm:flex-row gap-4">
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
