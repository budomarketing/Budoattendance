import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BeltBadge, findBeltRankDisplay } from "@/components/belt-badge";
import { eligibilityApi, type TestingCandidate } from "@/lib/api";
import { useStore } from "@/lib/store";
import { useState, useEffect, useMemo } from "react";
import { Link } from "wouter";
import { Loader2, CheckCircle2, Clock, XCircle, Shield, ChevronRight, Swords } from "lucide-react";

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

function StyleSection({ styleName, candidates, beltRanks }: { styleName: string; candidates: TestingCandidate[]; beltRanks: any[] }) {
  const readyCount = candidates.filter(c => c.eligibilityStatus === 'ready' || c.eligibilityStatus === 'override').length;
  const nearlyReadyCount = candidates.filter(c => c.eligibilityStatus === 'nearly_ready').length;

  return (
    <Card data-testid={`section-style-${styleName}`}>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Swords className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1">
            <CardTitle className="text-lg">{styleName}</CardTitle>
            <CardDescription>
              {candidates.length} student{candidates.length !== 1 ? 's' : ''}
              {readyCount > 0 && <span className="text-green-600 ml-2">• {readyCount} ready</span>}
              {nearlyReadyCount > 0 && <span className="text-amber-600 ml-2">• {nearlyReadyCount} nearly ready</span>}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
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
                <TableRow key={`${candidate.id}-${candidate.styleId}-${idx}`} data-testid={`row-candidate-${candidate.id}-${candidate.styleId}`}>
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
      </CardContent>
    </Card>
  );
}

export default function TestingCandidates() {
  const { locations, beltRanks } = useStore();
  const [candidates, setCandidates] = useState<TestingCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [beltFilter, setBeltFilter] = useState("all");
  const [locationFilter, setLocationFilter] = useState("all");
  const [styleFilter, setStyleFilter] = useState("all");

  const uniqueBelts = Array.from(new Set(candidates.map(c => c.rank).filter(Boolean)));
  const uniqueStyles = useMemo(() => {
    const styleMap = new Map<string, string>();
    candidates.forEach(c => {
      if (c.styleId && c.styleName) {
        styleMap.set(c.styleId, c.styleName);
      }
    });
    return Array.from(styleMap.entries()).map(([id, name]) => ({ id, name }));
  }, [candidates]);

  const fetchCandidates = async () => {
    setLoading(true);
    try {
      const data = await eligibilityApi.getTestingCandidates({
        beltFilter: beltFilter !== 'all' ? beltFilter : undefined,
        locationFilter: locationFilter !== 'all' ? locationFilter : undefined,
        styleFilter: styleFilter !== 'all' ? styleFilter : undefined,
      });
      setCandidates(data);
    } catch (error) {
      console.error('Failed to fetch testing candidates:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCandidates();
  }, [beltFilter, locationFilter, styleFilter]);

  const readyCount = candidates.filter(c => c.eligibilityStatus === 'ready' || c.eligibilityStatus === 'override').length;
  const nearlyReadyCount = candidates.filter(c => c.eligibilityStatus === 'nearly_ready').length;
  const notReadyCount = candidates.filter(c => c.eligibilityStatus === 'not_ready').length;

  const groupedByStyle = useMemo(() => {
    const groups = new Map<string, TestingCandidate[]>();
    for (const c of candidates) {
      const key = c.styleName || 'No Style Assigned';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(c);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => {
      if (a === 'No Style Assigned') return 1;
      if (b === 'No Style Assigned') return -1;
      return a.localeCompare(b);
    });
  }, [candidates]);

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold font-oswald" data-testid="page-title">Testing Candidates</h1>
            <p className="text-muted-foreground">Students and their belt eligibility status, grouped by style</p>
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
                <label className="text-sm font-medium mb-2 block">Style</label>
                <Select value={styleFilter} onValueChange={setStyleFilter}>
                  <SelectTrigger data-testid="filter-style">
                    <SelectValue placeholder="All Styles" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Styles</SelectItem>
                    {uniqueStyles.map(style => (
                      <SelectItem key={style.id} value={style.id}>{style.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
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

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : candidates.length === 0 ? (
          <Card>
            <CardContent className="py-8">
              <div className="text-center text-muted-foreground">
                No students found
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {groupedByStyle.map(([styleName, styleCandidates]) => (
              <StyleSection 
                key={styleName} 
                styleName={styleName} 
                candidates={styleCandidates} 
                beltRanks={beltRanks} 
              />
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
