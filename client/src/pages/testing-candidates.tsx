import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BeltBadge, findBeltRankDisplay } from "@/components/belt-badge";
import { eligibilityApi, stylesApi, type TestingCandidate, type Style } from "@/lib/api";
import { useStore } from "@/lib/store";
import { useState, useEffect, useMemo } from "react";
import { Link } from "wouter";
import { Loader2, CheckCircle2, Clock, XCircle, Shield, ChevronRight, Swords, ArrowLeft } from "lucide-react";

function EligibilityBadge({ status }: { status: string }) {
  switch (status) {
    case 'ready':
      return (
        <Badge className="bg-green-500 text-white" data-testid="badge-ready">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          Ready
        </Badge>
      );
    case 'nearly_ready':
      return (
        <Badge className="bg-amber-500 text-white" data-testid="badge-nearly-ready">
          <Clock className="w-3 h-3 mr-1" />
          Nearly Ready
        </Badge>
      );
    case 'not_ready':
      return (
        <Badge className="bg-red-500 text-white" data-testid="badge-not-ready">
          <XCircle className="w-3 h-3 mr-1" />
          Not Ready
        </Badge>
      );
    case 'override':
      return (
        <Badge className="bg-purple-500 text-white" data-testid="badge-override">
          <Shield className="w-3 h-3 mr-1" />
          Override
        </Badge>
      );
    case 'highest_rank':
      return (
        <Badge variant="outline" data-testid="badge-highest-rank">
          Highest Rank
        </Badge>
      );
    default:
      return null;
  }
}

export default function TestingCandidates() {
  const { locations, beltRanks } = useStore();
  const [candidates, setCandidates] = useState<TestingCandidate[]>([]);
  const [styles, setStyles] = useState<Style[]>([]);
  const [loading, setLoading] = useState(true);
  const [stylesLoading, setStylesLoading] = useState(true);
  const [selectedStyle, setSelectedStyle] = useState<string>("");
  const [beltFilter, setBeltFilter] = useState("all");
  const [locationFilter, setLocationFilter] = useState("all");

  useEffect(() => {
    stylesApi.getAll().then(data => {
      const active = data.filter((s: Style) => s.isActive === 1);
      setStyles(active);
      if (active.length > 0) {
        setSelectedStyle(active[0].id);
      }
      setStylesLoading(false);
    }).catch(() => setStylesLoading(false));
  }, []);

  const uniqueBelts = useMemo(() => 
    Array.from(new Set(candidates.map(c => c.rank).filter(Boolean))),
    [candidates]
  );

  const fetchCandidates = async () => {
    if (!selectedStyle) return;
    setLoading(true);
    try {
      const data = await eligibilityApi.getTestingCandidates({
        styleFilter: selectedStyle,
        beltFilter: beltFilter !== 'all' ? beltFilter : undefined,
        locationFilter: locationFilter !== 'all' ? locationFilter : undefined,
      });
      setCandidates(data);
    } catch (error) {
      console.error('Failed to fetch testing candidates:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedStyle) {
      fetchCandidates();
    }
  }, [selectedStyle, beltFilter, locationFilter]);

  const readyCount = candidates.filter(c => c.eligibilityStatus === 'ready' || c.eligibilityStatus === 'override').length;
  const nearlyReadyCount = candidates.filter(c => c.eligibilityStatus === 'nearly_ready').length;
  const notReadyCount = candidates.filter(c => c.eligibilityStatus === 'not_ready').length;

  const selectedStyleName = styles.find(s => s.id === selectedStyle)?.name || '';

  if (stylesLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      </Layout>
    );
  }

  if (styles.length === 0) {
    return (
      <Layout>
        <div className="space-y-6">
          <div>
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
              <h1 className="text-3xl font-bold font-oswald" data-testid="page-title">Testing Candidates</h1>
            </div>
            <p className="text-muted-foreground">Students and their belt eligibility status</p>
          </div>
          <Card>
            <CardContent className="py-12">
              <div className="text-center space-y-3">
                <Swords className="h-10 w-10 text-muted-foreground mx-auto" />
                <p className="text-muted-foreground">No styles have been set up yet. Add styles in Settings to get started.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
              <h1 className="text-3xl font-bold font-oswald" data-testid="page-title">Testing Candidates</h1>
            </div>
            <p className="text-muted-foreground">Students and their belt eligibility status</p>
          </div>
          <div className="w-full md:w-[240px]">
            <Select value={selectedStyle} onValueChange={(val) => { setSelectedStyle(val); setBeltFilter("all"); }}>
              <SelectTrigger data-testid="select-style">
                <div className="flex items-center gap-2">
                  <Swords className="h-4 w-4" />
                  <SelectValue placeholder="Select a style" />
                </div>
              </SelectTrigger>
              <SelectContent>
                {styles.map(style => (
                  <SelectItem key={style.id} value={style.id}>{style.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Ready to Test</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600" data-testid="count-ready">{readyCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Nearly Ready</CardTitle>
              <Clock className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-amber-600" data-testid="count-nearly-ready">{nearlyReadyCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Not Ready</CardTitle>
              <XCircle className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600" data-testid="count-not-ready">{notReadyCount}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Filters</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4">
              <div className="flex-1 min-w-[180px]">
                <label className="text-sm font-medium mb-2 block">Current Belt</label>
                <Select value={beltFilter} onValueChange={setBeltFilter}>
                  <SelectTrigger data-testid="filter-belt">
                    <SelectValue placeholder="All Belts" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Belts</SelectItem>
                    {uniqueBelts.map(belt => (
                      <SelectItem key={belt} value={belt}>{belt}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1 min-w-[180px]">
                <label className="text-sm font-medium mb-2 block">Location</label>
                <Select value={locationFilter} onValueChange={setLocationFilter}>
                  <SelectTrigger data-testid="filter-location">
                    <SelectValue placeholder="All Locations" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Locations</SelectItem>
                    {locations.map(loc => (
                      <SelectItem key={loc.id} value={loc.name}>{loc.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Swords className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle>{selectedStyleName}</CardTitle>
                <CardDescription>
                  {candidates.length} student{candidates.length !== 1 ? 's' : ''}
                  {readyCount > 0 && <span className="text-green-600 ml-2">· {readyCount} ready</span>}
                  {nearlyReadyCount > 0 && <span className="text-amber-600 ml-2">· {nearlyReadyCount} nearly ready</span>}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : candidates.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No students found for this style
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Current Belt</TableHead>
                      <TableHead className="hidden sm:table-cell">Next Belt</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden md:table-cell">Attendance</TableHead>
                      <TableHead className="hidden md:table-cell">Workshops</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {candidates.map((candidate, idx) => (
                      <TableRow key={`${candidate.id}-${candidate.styleId}-${idx}`} data-testid={`row-candidate-${candidate.id}`}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={candidate.photoUrl || undefined} alt={`${candidate.firstName} ${candidate.lastName}`} />
                              <AvatarFallback>{candidate.firstName[0]}{candidate.lastName[0]}</AvatarFallback>
                            </Avatar>
                            <div>
                              <div className="font-medium">{candidate.firstName} {candidate.lastName}</div>
                              <div className="text-xs text-muted-foreground">{candidate.school}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <BeltBadge color={candidate.beltColor} {...findBeltRankDisplay(beltRanks, candidate.beltColor, candidate.rank)} className="w-8 h-3" />
                            <span className="text-sm">{candidate.rank}</span>
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          {candidate.nextBelt ? (
                            <div className="flex items-center gap-2">
                              <BeltBadge color={candidate.nextBelt.color} {...findBeltRankDisplay(beltRanks, candidate.nextBelt.color, candidate.nextBelt.name)} className="w-8 h-3" />
                              <span className="text-sm">{candidate.nextBelt.name}</span>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <EligibilityBadge status={candidate.eligibilityStatus} />
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <div className="flex flex-col">
                            <span className="font-medium">{candidate.attendanceCount}/{candidate.requiredAttendance}</span>
                            <div className="w-full bg-secondary h-1.5 rounded-full mt-1">
                              <div 
                                className={`h-1.5 rounded-full ${candidate.attendancePercentage >= 100 ? 'bg-green-500' : candidate.attendancePercentage >= 80 ? 'bg-amber-500' : 'bg-red-500'}`}
                                style={{ width: `${Math.min(100, candidate.attendancePercentage)}%` }}
                              />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <div className="flex flex-col">
                            <span className="font-medium">{candidate.workshopCount}/{candidate.requiredWorkshops}</span>
                            <div className="w-full bg-secondary h-1.5 rounded-full mt-1">
                              <div 
                                className={`h-1.5 rounded-full ${candidate.workshopPercentage >= 100 ? 'bg-green-500' : candidate.workshopPercentage >= 80 ? 'bg-amber-500' : 'bg-red-500'}`}
                                style={{ width: `${Math.min(100, candidate.workshopPercentage)}%` }}
                              />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Link href={`/students/${candidate.id}`}>
                            <Button variant="ghost" size="sm" data-testid={`button-view-${candidate.id}`}>
                              View
                              <ChevronRight className="w-4 h-4 ml-1" />
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
