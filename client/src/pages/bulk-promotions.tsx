import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Search, Users, ArrowUp, Undo2, CheckCircle, AlertCircle, Filter } from "lucide-react";
import { studentsApi, stylesApi, beltSystemsApi, beltRanksApi, promotionsApi, type Style, type BeltSystem, type BeltRank, type StudentPromotion } from "@/lib/api";

interface StudentData {
  id: string;
  firstName: string;
  lastName: string;
  rank?: string | null;
  beltColor?: string | null;
  styleId?: string | null;
  beltSystemId?: string | null;
  currentBeltId?: string | null;
}

export default function BulkPromotions() {
  const { t } = useTranslation();
  const { toast } = useToast();

  const [students, setStudents] = useState<StudentData[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<StudentData[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [promoting, setPromoting] = useState(false);

  const [styles, setStyles] = useState<Style[]>([]);
  const [beltSystems, setBeltSystems] = useState<BeltSystem[]>([]);
  const [beltRanks, setBeltRanks] = useState<BeltRank[]>([]);

  const [filterStyle, setFilterStyle] = useState<string>("all");
  const [filterBeltSystem, setFilterBeltSystem] = useState<string>("all");
  const [filterCurrentBelt, setFilterCurrentBelt] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [targetBeltId, setTargetBeltId] = useState<string>("");
  const [promotionNotes, setPromotionNotes] = useState("");
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const [promotionHistory, setPromotionHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Individual promotion state
  const [individualPromotion, setIndividualPromotion] = useState<{
    student: StudentData;
    nextBelt: BeltRank;
  } | null>(null);
  const [individualNotes, setIndividualNotes] = useState("");
  const [promotingIndividual, setPromotingIndividual] = useState(false);

  // Bulk next belt promotion state
  const [bulkNextBeltOpen, setBulkNextBeltOpen] = useState(false);
  const [bulkNextBeltNotes, setBulkNextBeltNotes] = useState("");
  const [promotingBulkNext, setPromotingBulkNext] = useState(false);

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [students, filterStyle, filterBeltSystem, filterCurrentBelt, searchQuery]);

  useEffect(() => {
    if (filterStyle && filterStyle !== "all") {
      loadBeltSystems(filterStyle);
    } else {
      setBeltSystems([]);
      setBeltRanks([]);
      setFilterBeltSystem("all");
      setFilterCurrentBelt("all");
    }
    setSelectedStudents(new Set());
  }, [filterStyle]);

  useEffect(() => {
    if (filterBeltSystem && filterBeltSystem !== "all") {
      loadBeltRanks(filterBeltSystem);
    } else {
      setBeltRanks([]);
      setFilterCurrentBelt("all");
    }
    setSelectedStudents(new Set());
  }, [filterBeltSystem]);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [studentsData, stylesData] = await Promise.all([
        studentsApi.getAll(),
        stylesApi.getAll()
      ]);
      setStudents(studentsData);
      setStyles(stylesData);
      loadPromotionHistory();
    } catch (error) {
      console.error("Failed to load data:", error);
      toast({ title: "Error", description: "Failed to load data", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const loadBeltSystems = async (styleId: string) => {
    try {
      const data = await beltSystemsApi.getAll(styleId);
      setBeltSystems(data);
    } catch (error) {
      console.error("Failed to load belt systems:", error);
    }
  };

  const loadBeltRanks = async (beltSystemId: string) => {
    try {
      const data = await beltRanksApi.getAll();
      setBeltRanks(data.filter((r: BeltRank) => r.beltSystemId === beltSystemId));
    } catch (error) {
      console.error("Failed to load belt ranks:", error);
    }
  };

  const loadPromotionHistory = async () => {
    setLoadingHistory(true);
    try {
      const data = await promotionsApi.getHistory();
      setPromotionHistory(data);
    } catch (error) {
      console.error("Failed to load promotion history:", error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const applyFilters = () => {
    let result = [...students];

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(s => 
        s.firstName.toLowerCase().includes(query) ||
        s.lastName.toLowerCase().includes(query)
      );
    }

    // Style filter: show students with this style OR students with no style assigned
    if (filterStyle !== "all") {
      result = result.filter(s => s.styleId === filterStyle || !s.styleId);
    }

    // Belt system filter: show students with this belt system OR students with no belt system assigned
    if (filterBeltSystem !== "all") {
      result = result.filter(s => s.beltSystemId === filterBeltSystem || !s.beltSystemId);
    }

    if (filterCurrentBelt !== "all") {
      result = result.filter(s => s.currentBeltId === filterCurrentBelt);
    }

    setFilteredStudents(result);
  };

  const toggleStudent = (studentId: string) => {
    const newSelected = new Set(selectedStudents);
    if (newSelected.has(studentId)) {
      newSelected.delete(studentId);
    } else {
      newSelected.add(studentId);
    }
    setSelectedStudents(newSelected);
  };

  const toggleAllVisible = () => {
    if (selectedStudents.size === filteredStudents.length && filteredStudents.length > 0) {
      setSelectedStudents(new Set());
    } else {
      setSelectedStudents(new Set(filteredStudents.map(s => s.id)));
    }
  };

  const getNextBelt = (currentBeltId: string | null): BeltRank | null => {
    if (!currentBeltId || beltRanks.length === 0) return beltRanks[0] || null;
    const currentIndex = beltRanks.findIndex(b => b.id === currentBeltId);
    if (currentIndex === -1 || currentIndex >= beltRanks.length - 1) return null;
    return beltRanks[currentIndex + 1];
  };

  const getEligibleForNextBelt = (): { student: StudentData; currentBelt: BeltRank | null; nextBelt: BeltRank }[] => {
    const eligible: { student: StudentData; currentBelt: BeltRank | null; nextBelt: BeltRank }[] = [];
    selectedStudents.forEach(studentId => {
      const student = students.find(s => s.id === studentId);
      if (!student) return;
      const currentBelt = student.currentBeltId ? beltRanks.find(b => b.id === student.currentBeltId) || null : null;
      const nextBelt = getNextBelt(student.currentBeltId ?? null);
      if (nextBelt) {
        eligible.push({ student, currentBelt, nextBelt });
      }
    });
    return eligible;
  };

  const getIneligibleStudents = (): StudentData[] => {
    const ineligible: StudentData[] = [];
    selectedStudents.forEach(studentId => {
      const student = students.find(s => s.id === studentId);
      if (!student) return;
      const nextBelt = getNextBelt(student.currentBeltId ?? null);
      if (!nextBelt) {
        ineligible.push(student);
      }
    });
    return ineligible;
  };

  const handleBulkNextBeltPromote = async () => {
    const eligible = getEligibleForNextBelt();
    if (eligible.length === 0) {
      toast({ title: "No Eligible Students", description: "None of the selected students can be promoted to a next belt.", variant: "destructive" });
      return;
    }

    setPromotingBulkNext(true);
    try {
      const studentPromotions: StudentPromotion[] = eligible.map(({ student, currentBelt, nextBelt }) => ({
        studentId: student.id,
        fromBeltId: student.currentBeltId || null,
        toBeltId: nextBelt.id,
        fromBeltName: currentBelt?.name || null,
        toBeltName: nextBelt.name,
        styleId: filterStyle !== "all" ? filterStyle : student.styleId || undefined,
        beltSystemId: filterBeltSystem !== "all" ? filterBeltSystem : student.beltSystemId || undefined
      }));

      await promotionsApi.bulkPromote(studentPromotions, bulkNextBeltNotes);

      toast({ 
        title: "Promotion Successful", 
        description: `${eligible.length} student(s) have been promoted to their next belt.` 
      });

      setBulkNextBeltOpen(false);
      setSelectedStudents(new Set());
      setBulkNextBeltNotes("");
      await loadInitialData();
    } catch (error: any) {
      toast({ 
        title: "Promotion Failed", 
        description: error.message || "Failed to promote students", 
        variant: "destructive" 
      });
    } finally {
      setPromotingBulkNext(false);
    }
  };

  const handlePromote = async () => {
    if (selectedStudents.size === 0 || !targetBeltId) {
      toast({ title: "Error", description: "Please select students and a target belt", variant: "destructive" });
      return;
    }

    const targetBelt = beltRanks.find(b => b.id === targetBeltId);
    if (!targetBelt) {
      toast({ title: "Error", description: "Invalid target belt", variant: "destructive" });
      return;
    }

    setPromoting(true);
    try {
      const studentPromotions: StudentPromotion[] = Array.from(selectedStudents).map(studentId => {
        const student = students.find(s => s.id === studentId);
        const currentBelt = student?.currentBeltId ? beltRanks.find(b => b.id === student.currentBeltId) : null;
        return {
          studentId,
          fromBeltId: student?.currentBeltId || null,
          toBeltId: targetBeltId,
          fromBeltName: currentBelt?.name || null,
          toBeltName: targetBelt.name,
          styleId: filterStyle !== "all" ? filterStyle : undefined,
          beltSystemId: filterBeltSystem !== "all" ? filterBeltSystem : undefined
        };
      });

      await promotionsApi.bulkPromote(studentPromotions, promotionNotes);

      toast({ 
        title: "Promotion Successful", 
        description: `${selectedStudents.size} student(s) have been promoted.` 
      });

      setIsConfirmOpen(false);
      setSelectedStudents(new Set());
      setTargetBeltId("");
      setPromotionNotes("");
      await loadInitialData();
    } catch (error: any) {
      toast({ 
        title: "Promotion Failed", 
        description: error.message || "Failed to promote students", 
        variant: "destructive" 
      });
    } finally {
      setPromoting(false);
    }
  };

  const handleRollback = async (eventId: string) => {
    try {
      await promotionsApi.rollback(eventId);
      toast({ title: "Rollback Successful", description: "The promotion batch has been rolled back." });
      await loadInitialData();
    } catch (error: any) {
      toast({ 
        title: "Rollback Failed", 
        description: error.message || "Failed to rollback promotion", 
        variant: "destructive" 
      });
    }
  };

  const getBeltName = (beltId: string | null) => {
    if (!beltId) return "Not assigned";
    const belt = beltRanks.find(b => b.id === beltId);
    return belt?.name || "Unknown";
  };

  const handleIndividualPromote = async () => {
    if (!individualPromotion) return;

    const { student, nextBelt } = individualPromotion;
    const currentBelt = student.currentBeltId ? beltRanks.find(b => b.id === student.currentBeltId) : null;

    setPromotingIndividual(true);
    try {
      const studentPromotions: StudentPromotion[] = [{
        studentId: student.id,
        fromBeltId: student.currentBeltId || null,
        toBeltId: nextBelt.id,
        fromBeltName: currentBelt?.name || null,
        toBeltName: nextBelt.name,
        styleId: filterStyle !== "all" ? filterStyle : student.styleId || undefined,
        beltSystemId: filterBeltSystem !== "all" ? filterBeltSystem : student.beltSystemId || undefined
      }];

      await promotionsApi.bulkPromote(studentPromotions, individualNotes);

      toast({ 
        title: "Promotion Successful", 
        description: `${student.firstName} ${student.lastName} has been promoted to ${nextBelt.name}.` 
      });

      setIndividualPromotion(null);
      setIndividualNotes("");
      await loadInitialData();
    } catch (error: any) {
      toast({ 
        title: "Promotion Failed", 
        description: error.message || "Failed to promote student", 
        variant: "destructive" 
      });
    } finally {
      setPromotingIndividual(false);
    }
  };

  const openIndividualPromote = (student: StudentData) => {
    const nextBelt = getNextBelt(student.currentBeltId ?? null);
    if (!nextBelt) {
      toast({ 
        title: "Cannot Promote", 
        description: "This student is already at the highest belt rank or no belt system is selected.", 
        variant: "destructive" 
      });
      return;
    }
    setIndividualPromotion({ student, nextBelt });
    setIndividualNotes("");
  };

  const targetBelt = beltRanks.find(b => b.id === targetBeltId);

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">{t("nav.bulkPromotions", "Bulk Promotions")}</h1>
          <p className="text-muted-foreground mt-1">Promote multiple students at once</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Filter className="w-5 h-5" />
                Filter Students
              </CardTitle>
              <CardDescription>Filter students by style, belt system, and current belt</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-2">
                  <Label>Search</Label>
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search students..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-8"
                      data-testid="input-search-students"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Style</Label>
                  <Select value={filterStyle} onValueChange={setFilterStyle}>
                    <SelectTrigger data-testid="select-filter-style">
                      <SelectValue placeholder="All Styles" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Styles</SelectItem>
                      {styles.map(style => (
                        <SelectItem key={style.id} value={style.id}>{style.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Belt System</Label>
                  <Select 
                    value={filterBeltSystem} 
                    onValueChange={setFilterBeltSystem}
                    disabled={filterStyle === "all"}
                  >
                    <SelectTrigger data-testid="select-filter-belt-system">
                      <SelectValue placeholder="All Systems" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Systems</SelectItem>
                      {beltSystems.map(system => (
                        <SelectItem key={system.id} value={system.id}>{system.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Current Belt</Label>
                  <Select 
                    value={filterCurrentBelt} 
                    onValueChange={setFilterCurrentBelt}
                    disabled={filterBeltSystem === "all"}
                  >
                    <SelectTrigger data-testid="select-filter-current-belt">
                      <SelectValue placeholder="All Belts" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Belts</SelectItem>
                      {beltRanks.map(belt => (
                        <SelectItem key={belt.id} value={belt.id}>{belt.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="w-5 h-5" />
                    Students
                  </CardTitle>
                  <CardDescription>
                    {selectedStudents.size} of {filteredStudents.length} selected
                  </CardDescription>
                </div>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={toggleAllVisible}
                  data-testid="button-toggle-all"
                >
                  {selectedStudents.size === filteredStudents.length && filteredStudents.length > 0 
                    ? "Deselect All" 
                    : "Select All"}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : filteredStudents.length > 0 ? (
                <div className="max-h-96 overflow-y-auto overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">
                          <Checkbox
                            checked={selectedStudents.size === filteredStudents.length && filteredStudents.length > 0}
                            onCheckedChange={toggleAllVisible}
                            data-testid="checkbox-select-all"
                          />
                        </TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Current Belt</TableHead>
                        <TableHead className="hidden sm:table-cell">Style</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredStudents.map(student => (
                        <TableRow key={student.id} data-testid={`row-student-${student.id}`}>
                          <TableCell>
                            <Checkbox
                              checked={selectedStudents.has(student.id)}
                              onCheckedChange={() => toggleStudent(student.id)}
                              data-testid={`checkbox-student-${student.id}`}
                            />
                          </TableCell>
                          <TableCell className="font-medium">
                            {student.firstName} {student.lastName}
                          </TableCell>
                          <TableCell>
                            <Badge 
                              variant="outline" 
                              style={{ 
                                backgroundColor: student.beltColor || '#e5e5e5',
                                color: student.beltColor === 'white' || student.beltColor === 'yellow' ? '#000' : '#fff'
                              }}
                            >
                              {student.rank || "Unranked"}
                            </Badge>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            {styles.find(s => s.id === student.styleId)?.name || "Not assigned"}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openIndividualPromote(student)}
                              disabled={beltRanks.length === 0 || !getNextBelt(student.currentBeltId ?? null)}
                              data-testid={`button-promote-${student.id}`}
                            >
                              <ArrowUp className="w-3 h-3 mr-1" />
                              Promote
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg bg-muted/20">
                  <p>No students match the current filters.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowUp className="w-5 h-5" />
                Promote To
              </CardTitle>
              <CardDescription>Select the target belt for promotion</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Target Belt</Label>
                <Select 
                  value={targetBeltId} 
                  onValueChange={setTargetBeltId}
                  disabled={beltRanks.length === 0}
                >
                  <SelectTrigger data-testid="select-target-belt">
                    <SelectValue placeholder="Select belt..." />
                  </SelectTrigger>
                  <SelectContent>
                    {beltRanks.map(belt => (
                      <SelectItem key={belt.id} value={belt.id}>
                        <div className="flex items-center gap-2">
                          <div 
                            className="w-4 h-4 rounded-full border"
                            style={{ backgroundColor: belt.color }}
                          />
                          {belt.name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Notes (optional)</Label>
                <Input
                  placeholder="Promotion notes..."
                  value={promotionNotes}
                  onChange={(e) => setPromotionNotes(e.target.value)}
                  data-testid="input-promotion-notes"
                />
              </div>

              <Button 
                className="w-full" 
                disabled={selectedStudents.size === 0 || !targetBeltId}
                onClick={() => setIsConfirmOpen(true)}
                data-testid="button-promote"
              >
                <ArrowUp className="w-4 h-4 mr-2" />
                Promote to Selected Belt
              </Button>

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">Or</span>
                </div>
              </div>

              <Button 
                className="w-full" 
                variant="default"
                disabled={selectedStudents.size === 0 || beltRanks.length === 0}
                onClick={() => setBulkNextBeltOpen(true)}
                data-testid="button-promote-next"
              >
                <ArrowUp className="w-4 h-4 mr-2" />
                Promote All to Next Belt
              </Button>
              <p className="text-xs text-muted-foreground mt-2 text-center">
                {beltRanks.length === 0 
                  ? "Select a style and belt system first" 
                  : selectedStudents.size === 0 
                    ? "Select students to promote"
                    : "Each student will advance to their next belt in sequence"
                }
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Undo2 className="w-5 h-5" />
                Recent Promotions
              </CardTitle>
              <CardDescription>View and rollback recent bulk promotions</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingHistory ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : promotionHistory.length > 0 ? (
                <div className="space-y-3">
                  {promotionHistory.slice(0, 5).map((event: any) => (
                    <div 
                      key={event.promotionEventId} 
                      className="flex justify-between items-center p-3 border rounded-lg"
                      data-testid={`promotion-event-${event.promotionEventId}`}
                    >
                      <div>
                        <p className="text-sm font-medium">
                          {event.count} student{event.count !== 1 ? 's' : ''} promoted
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(event.promotedAt).toLocaleDateString()}
                        </p>
                      </div>
                      {!event.isRolledBack && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRollback(event.promotionEventId)}
                          data-testid={`button-rollback-${event.promotionEventId}`}
                        >
                          <Undo2 className="w-4 h-4 mr-1" />
                          Undo
                        </Button>
                      )}
                      {event.isRolledBack && (
                        <Badge variant="secondary">Rolled back</Badge>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No promotion history yet
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Bulk Promotion</DialogTitle>
            <DialogDescription>
              You are about to promote {selectedStudents.size} student{selectedStudents.size !== 1 ? 's' : ''} to {targetBelt?.name || 'the selected belt'}.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="flex items-center gap-2 p-4 bg-muted rounded-lg">
              <CheckCircle className="w-5 h-5 text-green-500" />
              <div>
                <p className="font-medium">{selectedStudents.size} students selected</p>
                <p className="text-sm text-muted-foreground">
                  Will be promoted to: {targetBelt?.name}
                </p>
              </div>
            </div>
            {promotionNotes && (
              <p className="text-sm text-muted-foreground mt-2">
                Notes: {promotionNotes}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsConfirmOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handlePromote} disabled={promoting} data-testid="button-confirm-promote">
              {promoting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ArrowUp className="w-4 h-4 mr-2" />}
              Confirm Promotion
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!individualPromotion} onOpenChange={(open) => { if (!open) setIndividualPromotion(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Promote Student</DialogTitle>
            <DialogDescription>
              Confirm promotion for {individualPromotion?.student.firstName} {individualPromotion?.student.lastName}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="flex items-center gap-4 p-4 bg-muted rounded-lg">
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">Current Belt</p>
                <Badge 
                  variant="outline" 
                  style={{ 
                    backgroundColor: individualPromotion?.student.beltColor || '#e5e5e5',
                    color: individualPromotion?.student.beltColor === 'white' || individualPromotion?.student.beltColor === 'yellow' ? '#000' : '#fff'
                  }}
                >
                  {individualPromotion?.student.rank || "Unranked"}
                </Badge>
              </div>
              <ArrowUp className="w-5 h-5 text-green-500" />
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">Promoting To</p>
                <Badge 
                  variant="outline" 
                  style={{ 
                    backgroundColor: individualPromotion?.nextBelt.color || '#e5e5e5',
                    color: individualPromotion?.nextBelt.color === 'white' || individualPromotion?.nextBelt.color === 'yellow' ? '#000' : '#fff'
                  }}
                >
                  {individualPromotion?.nextBelt.name}
                </Badge>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Notes (optional)</Label>
              <Input
                placeholder="Promotion notes..."
                value={individualNotes}
                onChange={(e) => setIndividualNotes(e.target.value)}
                data-testid="input-individual-notes"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIndividualPromotion(null)}>
              Cancel
            </Button>
            <Button onClick={handleIndividualPromote} disabled={promotingIndividual} data-testid="button-confirm-individual">
              {promotingIndividual ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ArrowUp className="w-4 h-4 mr-2" />}
              Confirm Promotion
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkNextBeltOpen} onOpenChange={setBulkNextBeltOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Promote All to Next Belt</DialogTitle>
            <DialogDescription>
              Each selected student will be promoted to their next belt in the sequence.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            {getEligibleForNextBelt().length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span className="font-medium">{getEligibleForNextBelt().length} student(s) will be promoted:</span>
                </div>
                <div className="max-h-48 overflow-y-auto overflow-x-auto border rounded-lg">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Current Belt</TableHead>
                        <TableHead></TableHead>
                        <TableHead>Next Belt</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {getEligibleForNextBelt().map(({ student, currentBelt, nextBelt }) => (
                        <TableRow key={student.id}>
                          <TableCell className="font-medium">
                            {student.firstName} {student.lastName}
                          </TableCell>
                          <TableCell>
                            <Badge 
                              variant="outline"
                              style={{ 
                                backgroundColor: currentBelt?.color || '#e5e5e5',
                                color: currentBelt?.color === 'white' || currentBelt?.color === 'yellow' ? '#000' : '#fff'
                              }}
                            >
                              {currentBelt?.name || "Unranked"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <ArrowUp className="w-4 h-4 text-green-500" />
                          </TableCell>
                          <TableCell>
                            <Badge 
                              variant="outline"
                              style={{ 
                                backgroundColor: nextBelt.color || '#e5e5e5',
                                color: nextBelt.color === 'white' || nextBelt.color === 'yellow' ? '#000' : '#fff'
                              }}
                            >
                              {nextBelt.name}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {getIneligibleStudents().length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                  <span className="font-medium text-amber-600">{getIneligibleStudents().length} student(s) cannot be promoted:</span>
                </div>
                <div className="text-sm text-muted-foreground pl-6">
                  {getIneligibleStudents().map(s => (
                    <p key={s.id}>{s.firstName} {s.lastName} - already at highest belt</p>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>Notes (optional)</Label>
              <Input
                placeholder="Promotion notes..."
                value={bulkNextBeltNotes}
                onChange={(e) => setBulkNextBeltNotes(e.target.value)}
                data-testid="input-bulk-next-notes"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkNextBeltOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleBulkNextBeltPromote} 
              disabled={promotingBulkNext || getEligibleForNextBelt().length === 0} 
              data-testid="button-confirm-bulk-next"
            >
              {promotingBulkNext ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ArrowUp className="w-4 h-4 mr-2" />}
              Promote {getEligibleForNextBelt().length} Student{getEligibleForNextBelt().length !== 1 ? 's' : ''}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
