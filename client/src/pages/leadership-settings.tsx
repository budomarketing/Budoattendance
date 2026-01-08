import { useState, useEffect } from "react";
import { Link } from "wouter";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { leadershipLevelsApi, type LeadershipLevel } from "@/lib/api";
import { 
  Award, 
  ArrowLeft, 
  Plus,
  Pencil,
  Archive,
  ChevronUp,
  ChevronDown,
  Loader2,
  GripVertical,
  ClipboardList,
  Layers
} from "lucide-react";

interface Responsibility {
  id: string;
  name: string;
  description: string | null;
  isActive: number;
}

const STORAGE_KEY = "leadership_responsibilities";

function loadResponsibilitiesFromStorage(): Responsibility[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveResponsibilitiesToStorage(responsibilities: Responsibility[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(responsibilities));
}

export default function LeadershipSettings() {
  const { toast } = useToast();
  const [levels, setLevels] = useState<LeadershipLevel[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingLevel, setEditingLevel] = useState<LeadershipLevel | null>(null);
  const [archivingLevel, setArchivingLevel] = useState<LeadershipLevel | null>(null);
  
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");

  const [responsibilities, setResponsibilities] = useState<Responsibility[]>([]);
  const [showAddResponsibilityDialog, setShowAddResponsibilityDialog] = useState(false);
  const [editingResponsibility, setEditingResponsibility] = useState<Responsibility | null>(null);
  const [archivingResponsibility, setArchivingResponsibility] = useState<Responsibility | null>(null);
  const [respFormName, setRespFormName] = useState("");
  const [respFormDescription, setRespFormDescription] = useState("");

  useEffect(() => {
    loadLevels();
    setResponsibilities(loadResponsibilitiesFromStorage().filter(r => r.isActive === 1));
  }, []);

  const loadLevels = async () => {
    try {
      const data = await leadershipLevelsApi.getAll();
      setLevels(data.filter(l => l.isActive === 1));
    } catch (error) {
      toast({ title: "Error", description: "Failed to load leadership levels", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async () => {
    if (!formName.trim()) return;
    setSaving(true);
    try {
      await leadershipLevelsApi.create({ name: formName.trim(), description: formDescription.trim() || undefined });
      toast({ title: "Success", description: "Leadership level created" });
      setShowAddDialog(false);
      setFormName("");
      setFormDescription("");
      loadLevels();
    } catch (error) {
      toast({ title: "Error", description: "Failed to create level", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async () => {
    if (!editingLevel || !formName.trim()) return;
    setSaving(true);
    try {
      await leadershipLevelsApi.update(editingLevel.id, { name: formName.trim(), description: formDescription.trim() || undefined });
      toast({ title: "Success", description: "Leadership level updated" });
      setEditingLevel(null);
      setFormName("");
      setFormDescription("");
      loadLevels();
    } catch (error) {
      toast({ title: "Error", description: "Failed to update level", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archivingLevel) return;
    setSaving(true);
    try {
      await leadershipLevelsApi.archive(archivingLevel.id);
      toast({ title: "Success", description: "Leadership level archived" });
      setArchivingLevel(null);
      loadLevels();
    } catch (error) {
      toast({ title: "Error", description: "Failed to archive level", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleMoveUp = async (index: number) => {
    if (index === 0) return;
    const newLevels = [...levels];
    [newLevels[index - 1], newLevels[index]] = [newLevels[index], newLevels[index - 1]];
    setLevels(newLevels);
    try {
      await leadershipLevelsApi.reorder(newLevels.map(l => l.id));
    } catch (error) {
      toast({ title: "Error", description: "Failed to reorder levels", variant: "destructive" });
      loadLevels();
    }
  };

  const handleMoveDown = async (index: number) => {
    if (index === levels.length - 1) return;
    const newLevels = [...levels];
    [newLevels[index], newLevels[index + 1]] = [newLevels[index + 1], newLevels[index]];
    setLevels(newLevels);
    try {
      await leadershipLevelsApi.reorder(newLevels.map(l => l.id));
    } catch (error) {
      toast({ title: "Error", description: "Failed to reorder levels", variant: "destructive" });
      loadLevels();
    }
  };

  const openEditDialog = (level: LeadershipLevel) => {
    setFormName(level.name);
    setFormDescription(level.description || "");
    setEditingLevel(level);
  };

  const closeDialogs = () => {
    setShowAddDialog(false);
    setEditingLevel(null);
    setFormName("");
    setFormDescription("");
  };

  const handleAddResponsibility = () => {
    if (!respFormName.trim()) return;
    const newResp: Responsibility = {
      id: crypto.randomUUID(),
      name: respFormName.trim(),
      description: respFormDescription.trim() || null,
      isActive: 1
    };
    const allResps = loadResponsibilitiesFromStorage();
    allResps.push(newResp);
    saveResponsibilitiesToStorage(allResps);
    setResponsibilities(allResps.filter(r => r.isActive === 1));
    setShowAddResponsibilityDialog(false);
    setRespFormName("");
    setRespFormDescription("");
    toast({ title: "Success", description: "Responsibility created" });
  };

  const handleEditResponsibility = () => {
    if (!editingResponsibility || !respFormName.trim()) return;
    const allResps = loadResponsibilitiesFromStorage();
    const idx = allResps.findIndex(r => r.id === editingResponsibility.id);
    if (idx !== -1) {
      allResps[idx] = {
        ...allResps[idx],
        name: respFormName.trim(),
        description: respFormDescription.trim() || null
      };
      saveResponsibilitiesToStorage(allResps);
      setResponsibilities(allResps.filter(r => r.isActive === 1));
    }
    setEditingResponsibility(null);
    setRespFormName("");
    setRespFormDescription("");
    toast({ title: "Success", description: "Responsibility updated" });
  };

  const handleArchiveResponsibility = () => {
    if (!archivingResponsibility) return;
    const allResps = loadResponsibilitiesFromStorage();
    const idx = allResps.findIndex(r => r.id === archivingResponsibility.id);
    if (idx !== -1) {
      allResps[idx].isActive = 0;
      saveResponsibilitiesToStorage(allResps);
      setResponsibilities(allResps.filter(r => r.isActive === 1));
    }
    setArchivingResponsibility(null);
    toast({ title: "Success", description: "Responsibility archived" });
  };

  const openEditResponsibilityDialog = (resp: Responsibility) => {
    setRespFormName(resp.name);
    setRespFormDescription(resp.description || "");
    setEditingResponsibility(resp);
  };

  const closeRespDialogs = () => {
    setShowAddResponsibilityDialog(false);
    setEditingResponsibility(null);
    setRespFormName("");
    setRespFormDescription("");
  };

  return (
    <Layout>
      <div className="container mx-auto py-6 space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" asChild data-testid="button-back-to-setup">
            <Link href="/leadership-setup">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Leadership Setup
            </Link>
          </Button>
        </div>

        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Award className="h-8 w-8" />
            Leadership Settings
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage levels and responsibilities for your leadership programme.
          </p>
        </div>

        <Tabs defaultValue="levels" className="space-y-6">
          <TabsList>
            <TabsTrigger value="levels" data-testid="tab-levels">
              <Layers className="h-4 w-4 mr-2" />
              Levels
            </TabsTrigger>
            <TabsTrigger value="responsibilities" data-testid="tab-responsibilities">
              <ClipboardList className="h-4 w-4 mr-2" />
              Responsibilities
            </TabsTrigger>
          </TabsList>

          <TabsContent value="levels" className="space-y-4">
            <div className="flex justify-end">
              <Button onClick={() => setShowAddDialog(true)} data-testid="button-add-level">
                <Plus className="h-4 w-4 mr-2" />
                Add Level
              </Button>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Leadership Levels</CardTitle>
                <CardDescription>
                  Drag to reorder or use the arrow buttons. Levels are displayed in this order when assigning to members.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : levels.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Award className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    <p>No leadership levels defined yet.</p>
                    <p className="text-sm">Click "Add Level" to create your first level.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {levels.map((level, index) => (
                      <div
                        key={level.id}
                        className="flex items-center gap-3 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                        data-testid={`row-level-${level.id}`}
                      >
                        <div className="flex flex-col gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => handleMoveUp(index)}
                            disabled={index === 0}
                            data-testid={`button-move-up-${level.id}`}
                          >
                            <ChevronUp className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => handleMoveDown(index)}
                            disabled={index === levels.length - 1}
                            data-testid={`button-move-down-${level.id}`}
                          >
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                        </div>
                        <GripVertical className="h-5 w-5 text-muted-foreground" />
                        <div className="flex-1">
                          <div className="font-medium">{level.name}</div>
                          {level.description && (
                            <div className="text-sm text-muted-foreground">{level.description}</div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditDialog(level)}
                            data-testid={`button-edit-${level.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setArchivingLevel(level)}
                            data-testid={`button-archive-${level.id}`}
                          >
                            <Archive className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="responsibilities" className="space-y-4">
            <div className="flex justify-end">
              <Button onClick={() => setShowAddResponsibilityDialog(true)} data-testid="button-add-responsibility">
                <Plus className="h-4 w-4 mr-2" />
                Add Responsibility
              </Button>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Responsibilities</CardTitle>
                <CardDescription>
                  Define tasks and duties that can be assigned to leadership members.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {responsibilities.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <ClipboardList className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    <p>No responsibilities defined yet.</p>
                    <p className="text-sm">Click "Add Responsibility" to create your first one.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {responsibilities.map((resp) => (
                      <div
                        key={resp.id}
                        className="flex items-center gap-3 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                        data-testid={`row-responsibility-${resp.id}`}
                      >
                        <ClipboardList className="h-5 w-5 text-muted-foreground" />
                        <div className="flex-1">
                          <div className="font-medium">{resp.name}</div>
                          {resp.description && (
                            <div className="text-sm text-muted-foreground">{resp.description}</div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditResponsibilityDialog(resp)}
                            data-testid={`button-edit-responsibility-${resp.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setArchivingResponsibility(resp)}
                            data-testid={`button-archive-responsibility-${resp.id}`}
                          >
                            <Archive className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Dialog open={showAddDialog} onOpenChange={(open) => !open && closeDialogs()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Leadership Level</DialogTitle>
              <DialogDescription>Create a new leadership level for your programme.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="level-name">Level Name</Label>
                <Input
                  id="level-name"
                  placeholder="e.g. Junior Leader, Senior Leader"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  data-testid="input-level-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="level-description">Description (optional)</Label>
                <Textarea
                  id="level-description"
                  placeholder="Describe this leadership level..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  data-testid="input-level-description"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeDialogs}>Cancel</Button>
              <Button onClick={handleAdd} disabled={!formName.trim() || saving} data-testid="button-save-level">
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Create Level
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!editingLevel} onOpenChange={(open) => !open && closeDialogs()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Leadership Level</DialogTitle>
              <DialogDescription>Update the level details.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-level-name">Level Name</Label>
                <Input
                  id="edit-level-name"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  data-testid="input-edit-level-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-level-description">Description (optional)</Label>
                <Textarea
                  id="edit-level-description"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  data-testid="input-edit-level-description"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeDialogs}>Cancel</Button>
              <Button onClick={handleEdit} disabled={!formName.trim() || saving} data-testid="button-update-level">
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Update Level
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={!!archivingLevel} onOpenChange={(open) => !open && setArchivingLevel(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Archive Leadership Level</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to archive "{archivingLevel?.name}"? This level will no longer appear in the list.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleArchive} disabled={saving} data-testid="button-confirm-archive">
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Archive
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog open={showAddResponsibilityDialog} onOpenChange={(open) => !open && closeRespDialogs()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Responsibility</DialogTitle>
              <DialogDescription>Create a new responsibility for your leadership programme.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="resp-name">Responsibility Name</Label>
                <Input
                  id="resp-name"
                  placeholder="e.g. Warm-up Leader, Equipment Setup"
                  value={respFormName}
                  onChange={(e) => setRespFormName(e.target.value)}
                  data-testid="input-responsibility-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="resp-description">Description (optional)</Label>
                <Textarea
                  id="resp-description"
                  placeholder="Describe this responsibility..."
                  value={respFormDescription}
                  onChange={(e) => setRespFormDescription(e.target.value)}
                  data-testid="input-responsibility-description"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeRespDialogs}>Cancel</Button>
              <Button onClick={handleAddResponsibility} disabled={!respFormName.trim()} data-testid="button-save-responsibility">
                Create Responsibility
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!editingResponsibility} onOpenChange={(open) => !open && closeRespDialogs()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Responsibility</DialogTitle>
              <DialogDescription>Update the responsibility details.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-resp-name">Responsibility Name</Label>
                <Input
                  id="edit-resp-name"
                  value={respFormName}
                  onChange={(e) => setRespFormName(e.target.value)}
                  data-testid="input-edit-responsibility-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-resp-description">Description (optional)</Label>
                <Textarea
                  id="edit-resp-description"
                  value={respFormDescription}
                  onChange={(e) => setRespFormDescription(e.target.value)}
                  data-testid="input-edit-responsibility-description"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeRespDialogs}>Cancel</Button>
              <Button onClick={handleEditResponsibility} disabled={!respFormName.trim()} data-testid="button-update-responsibility">
                Update Responsibility
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={!!archivingResponsibility} onOpenChange={(open) => !open && setArchivingResponsibility(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Archive Responsibility</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to archive "{archivingResponsibility?.name}"? This responsibility will no longer appear in the list.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleArchiveResponsibility} data-testid="button-confirm-archive-responsibility">
                Archive
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Layout>
  );
}
