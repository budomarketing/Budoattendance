import { useState, useEffect } from "react";
import { useRoute } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, XCircle, Loader2, QrCode, ArrowLeft } from "lucide-react";

interface SessionInfo {
  className: string;
  classId: string;
  isPermanent: boolean;
}

export default function PermanentCheckIn() {
  const [, params] = useRoute("/permanent-check-in/:token");
  const token = params?.token;
  
  const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null);
  const [lookupMode, setLookupMode] = useState<"name" | "enrolment">("name");
  const [studentName, setStudentName] = useState("");
  const [enrollmentNumber, setEnrollmentNumber] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string; studentName?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    
    fetch(`/api/permanent-qr/${token}`)
      .then(res => res.json())
      .then(data => {
        if (data.message && !data.className) {
          setError(data.message);
        } else {
          setSessionInfo(data);
        }
      })
      .catch(() => setError("Failed to load session"))
      .finally(() => setLoading(false));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasInput = lookupMode === "name" ? studentName.trim() : enrollmentNumber.trim();
    if (!hasInput || !token) return;
    
    setSubmitting(true);
    setResult(null);
    
    try {
      const body = lookupMode === "enrolment"
        ? { token, enrollmentNumber: enrollmentNumber.trim() }
        : { token, studentName: studentName.trim() };
      const res = await fetch("/api/permanent-qr-checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      
      if (res.ok) {
        setResult({ success: true, message: data.message, studentName: data.studentName });
        setStudentName("");
      } else {
        setResult({ success: false, message: data.message });
      }
    } catch {
      setResult({ success: false, message: "Check-in failed. Please try again." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckAnother = () => {
    setResult(null);
    setStudentName("");
    setEnrollmentNumber("");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !sessionInfo) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="py-12 text-center">
            <XCircle className="h-16 w-16 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Invalid QR Code</h2>
            <p className="text-muted-foreground">{error || "This QR code is not valid."}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (result?.success) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="py-12 text-center">
            <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Check-In Successful!</h2>
            <p className="text-muted-foreground mb-4">{result.message}</p>
            <p className="text-sm text-muted-foreground mb-6">
              {sessionInfo.className}
            </p>
            <Button onClick={handleCheckAnother} variant="outline">
              Check In Another Student
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex items-center gap-3 mb-2">
            <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
          </div>
          <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
            <QrCode className="h-6 w-6 text-primary" />
          </div>
          <CardTitle>Class Check-In</CardTitle>
          <CardDescription>
            {sessionInfo.className}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex rounded-lg border overflow-hidden mb-2">
              <button
                type="button"
                className={`flex-1 py-2 text-sm font-medium transition-colors ${lookupMode === "name" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
                onClick={() => setLookupMode("name")}
                data-testid="toggle-lookup-name"
              >
                Name
              </button>
              <button
                type="button"
                className={`flex-1 py-2 text-sm font-medium transition-colors ${lookupMode === "enrolment" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
                onClick={() => setLookupMode("enrolment")}
                data-testid="toggle-lookup-enrolment"
              >
                Enrolment No.
              </button>
            </div>

            {lookupMode === "name" ? (
              <div className="space-y-2">
                <Label htmlFor="studentName">Your Name</Label>
                <Input
                  id="studentName"
                  type="text"
                  placeholder="Enter your full name"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  disabled={submitting}
                  data-testid="input-student-name"
                  autoFocus
                />
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="enrollmentNumber">Enrolment Number</Label>
                <Input
                  id="enrollmentNumber"
                  type="text"
                  placeholder="Enter your enrolment number"
                  value={enrollmentNumber}
                  onChange={(e) => setEnrollmentNumber(e.target.value)}
                  disabled={submitting}
                  data-testid="input-enrollment-number"
                  autoFocus
                />
              </div>
            )}

            {result && !result.success && (
              <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm">
                {result.message}
              </div>
            )}

            <Button 
              type="submit" 
              className="w-full" 
              disabled={submitting || !(lookupMode === "name" ? studentName.trim() : enrollmentNumber.trim())}
              data-testid="button-check-in"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Checking in...
                </>
              ) : (
                "Check In"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
