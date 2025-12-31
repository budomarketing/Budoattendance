
import Layout from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MOCK_CLASSES, MOCK_STUDENTS, ClassSession } from "@/lib/mock-data";
import { Calendar, Clock, MapPin, Users, Plus, CheckCircle2, XCircle } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

export default function Classes() {
  const [classes, setClasses] = useState<ClassSession[]>(MOCK_CLASSES);
  const [selectedClass, setSelectedClass] = useState<ClassSession | null>(null);
  const [isAttendanceOpen, setIsAttendanceOpen] = useState(false);
  const { toast } = useToast();

  const handleAttendanceSubmit = () => {
    setIsAttendanceOpen(false);
    toast({
      title: "Attendance Saved",
      description: `Attendance record for ${selectedClass?.name} has been updated.`,
    });
  };

  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  return (
    <Layout>
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Class Schedule</h1>
          <p className="text-muted-foreground">Manage weekly sessions and track attendance</p>
        </div>
        <Button className="bg-primary hover:bg-primary/90 text-white">
          <Plus className="w-4 h-4 mr-2" />
          Create Class
        </Button>
      </div>

      <Tabs defaultValue="Monday" className="w-full">
        <TabsList className="w-full justify-start overflow-x-auto h-auto p-1 bg-muted/50 rounded-lg mb-6">
          {days.map((day) => (
            <TabsTrigger 
              key={day} 
              value={day}
              className="px-6 py-2.5 data-[state=active]:bg-card data-[state=active]:shadow-sm rounded-md transition-all"
            >
              {day}
            </TabsTrigger>
          ))}
        </TabsList>

        {days.map((day) => (
          <TabsContent key={day} value={day} className="space-y-4 animate-in fade-in duration-300">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {classes.filter(c => c.day === day).length > 0 ? (
                classes.filter(c => c.day === day).map((session) => (
                  <Card key={session.id} className="group hover:shadow-lg transition-all duration-300 border-border/60 hover:border-primary/50">
                    <CardHeader className="pb-3">
                      <div className="flex justify-between items-start">
                        <Badge variant="secondary" className="mb-2 bg-secondary/50 hover:bg-secondary/70">{session.level}</Badge>
                        {session.enrolled >= session.capacity && (
                          <Badge variant="destructive" className="bg-red-500/10 text-red-500 hover:bg-red-500/20 border-red-500/20 shadow-none">FULL</Badge>
                        )}
                      </div>
                      <CardTitle className="text-xl group-hover:text-primary transition-colors">{session.name}</CardTitle>
                      <CardDescription className="flex items-center gap-1">
                        <Users className="w-3 h-3" /> {session.instructor}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Clock className="w-4 h-4" />
                          <span>{session.time} ({session.duration}m)</span>
                        </div>
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <MapPin className="w-4 h-4" />
                          <span>{session.location}</span>
                        </div>
                      </div>
                      
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>Capacity</span>
                          <span>{session.enrolled} / {session.capacity} Students</span>
                        </div>
                        <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full ${
                              session.enrolled >= session.capacity ? 'bg-red-500' : 'bg-primary'
                            }`} 
                            style={{ width: `${(session.enrolled / session.capacity) * 100}%` }}
                          />
                        </div>
                      </div>
                    </CardContent>
                    <CardFooter className="pt-2">
                      <Dialog open={isAttendanceOpen && selectedClass?.id === session.id} onOpenChange={(open) => {
                        if (open) setSelectedClass(session);
                        setIsAttendanceOpen(open);
                      }}>
                        <DialogTrigger asChild>
                          <Button variant="outline" className="w-full group-hover:bg-primary group-hover:text-white transition-all">
                            Take Attendance
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[600px] max-h-[80vh] flex flex-col">
                          <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                              Mark Attendance
                              <span className="text-muted-foreground font-normal text-sm ml-2">
                                {session.name} • {session.day}, {session.time}
                              </span>
                            </DialogTitle>
                            <DialogDescription>
                              Check off students present for this session.
                            </DialogDescription>
                          </DialogHeader>

                          <div className="flex-1 overflow-y-auto py-4 space-y-1 pr-2">
                            {MOCK_STUDENTS.map((student) => (
                              <div key={student.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors border border-transparent hover:border-border">
                                <div className="flex items-center gap-3">
                                  <div className={`w-2 h-2 rounded-full ${student.status === 'active' ? 'bg-green-500' : 'bg-gray-300'}`} />
                                  <div>
                                    <p className="font-medium text-sm">{student.firstName} {student.lastName}</p>
                                    <p className="text-xs text-muted-foreground capitalize">{student.rank}</p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Button size="sm" variant="outline" className="h-8 w-8 p-0 rounded-full hover:bg-green-500/10 hover:text-green-600 hover:border-green-500/50">
                                    <CheckCircle2 className="w-4 h-4" />
                                  </Button>
                                  <Button size="sm" variant="ghost" className="h-8 w-8 p-0 rounded-full text-muted-foreground hover:bg-red-500/10 hover:text-red-600">
                                    <XCircle className="w-4 h-4" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>

                          <DialogFooter className="mt-4 pt-4 border-t">
                            <Button variant="outline" onClick={() => setIsAttendanceOpen(false)}>Cancel</Button>
                            <Button onClick={handleAttendanceSubmit}>Save Attendance</Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </CardFooter>
                  </Card>
                ))
              ) : (
                <div className="col-span-full py-12 text-center text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                  <Calendar className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  <p>No classes scheduled for {day}</p>
                  <Button variant="link" className="text-primary mt-2">Add a class to get started</Button>
                </div>
              )}
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </Layout>
  );
}
