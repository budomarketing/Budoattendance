import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { 
  Plus, 
  Edit, 
  Trash2, 
  Medal, 
  Trophy, 
  Star, 
  Target, 
  Zap, 
  Crown, 
  Flame, 
  Award,
  GraduationCap,
  Calendar,
  CheckCircle,
  Loader2,
  Users,
  Gift,
  ArrowLeft
} from "lucide-react";

interface BadgeType {
  id: string;
  name: string;
  description: string | null;
  iconName: string;
  iconColor: string;
  badgeType: string;
  criteria: string | null;
  pointsValue: number;
  sortOrder: number;
  isActive: number;
}

interface Student {
  id: string;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
}

interface StudentBadgeAward {
  id: string;
  studentId: string;
  badgeId: string;
  earnedAt: string;
  studentName: string;
  studentPhotoUrl: string | null;
}

const BADGE_ICONS = [
  { name: 'award', label: 'Award', icon: Award },
  { name: 'trophy', label: 'Trophy', icon: Trophy },
  { name: 'star', label: 'Star', icon: Star },
  { name: 'medal', label: 'Medal', icon: Medal },
  { name: 'target', label: 'Target', icon: Target },
  { name: 'zap', label: 'Lightning', icon: Zap },
  { name: 'crown', label: 'Crown', icon: Crown },
  { name: 'flame', label: 'Flame', icon: Flame },
  { name: 'graduation-cap', label: 'Graduation', icon: GraduationCap },
  { name: 'calendar', label: 'Calendar', icon: Calendar },
  { name: 'check-circle', label: 'Check', icon: CheckCircle },
];

const BADGE_COLORS = [
  { name: '#FFD700', label: 'Gold' },
  { name: '#C0C0C0', label: 'Silver' },
  { name: '#CD7F32', label: 'Bronze' },
  { name: '#3B82F6', label: 'Blue' },
  { name: '#10B981', label: 'Green' },
  { name: '#8B5CF6', label: 'Purple' },
  { name: '#EF4444', label: 'Red' },
  { name: '#F59E0B', label: 'Orange' },
  { name: '#EC4899', label: 'Pink' },
];

const BADGE_TYPES = [
  { value: 'achievement', label: 'Achievement' },
  { value: 'attendance', label: 'Attendance' },
  { value: 'training', label: 'Training' },
  { value: 'milestone', label: 'Milestone' },
  { value: 'special', label: 'Special' },
];

export default function Badges() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [awardDialogOpen, setAwardDialogOpen] = useState(false);
  const [viewAwardsDialogOpen, setViewAwardsDialogOpen] = useState(false);
  const [selectedBadge, setSelectedBadge] = useState<BadgeType | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    iconName: 'award',
    iconColor: '#FFD700',
    badgeType: 'achievement',
    criteria: '',
    pointsValue: 10,
    isActive: true,
  });
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [studentSearch, setStudentSearch] = useState('');

  const { data: badges = [], isLoading } = useQuery<BadgeType[]>({
    queryKey: ['/api/admin/badges'],
  });

  const { data: students = [] } = useQuery<Student[]>({
    queryKey: ['/api/students'],
  });

  const { data: badgeAwards = [] } = useQuery<StudentBadgeAward[]>({
    queryKey: ['/api/admin/badges', selectedBadge?.id, 'awards'],
    enabled: !!selectedBadge && viewAwardsDialogOpen,
    queryFn: async () => {
      if (!selectedBadge) return [];
      const res = await fetch(`/api/admin/badges/${selectedBadge.id}/awards`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch awards');
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const res = await fetch('/api/admin/badges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          ...data,
          isActive: data.isActive ? 1 : 0,
        }),
      });
      if (!res.ok) throw new Error('Failed to create badge');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/badges'] });
      toast({ title: "Badge Created", description: "The badge has been created successfully." });
      setEditDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create badge.", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof formData }) => {
      const res = await fetch(`/api/admin/badges/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          ...data,
          isActive: data.isActive ? 1 : 0,
        }),
      });
      if (!res.ok) throw new Error('Failed to update badge');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/badges'] });
      toast({ title: "Badge Updated", description: "The badge has been updated successfully." });
      setEditDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update badge.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/badges/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to delete badge');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/badges'] });
      toast({ title: "Badge Deleted", description: "The badge has been deleted." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete badge.", variant: "destructive" });
    },
  });

  const awardMutation = useMutation({
    mutationFn: async ({ badgeId, studentId }: { badgeId: string; studentId: string }) => {
      const res = await fetch(`/api/admin/badges/${badgeId}/award`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ studentId }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || 'Failed to award badge');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/badges'] });
      toast({ title: "Badge Awarded", description: "The badge has been awarded to the student." });
      setAwardDialogOpen(false);
      setSelectedStudentId('');
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      iconName: 'award',
      iconColor: '#FFD700',
      badgeType: 'achievement',
      criteria: '',
      pointsValue: 10,
      isActive: true,
    });
    setSelectedBadge(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setEditDialogOpen(true);
  };

  const openEditDialog = (badge: BadgeType) => {
    setSelectedBadge(badge);
    setFormData({
      name: badge.name,
      description: badge.description || '',
      iconName: badge.iconName,
      iconColor: badge.iconColor,
      badgeType: badge.badgeType,
      criteria: badge.criteria || '',
      pointsValue: badge.pointsValue,
      isActive: badge.isActive === 1,
    });
    setEditDialogOpen(true);
  };

  const openAwardDialog = (badge: BadgeType) => {
    setSelectedBadge(badge);
    setSelectedStudentId('');
    setStudentSearch('');
    setAwardDialogOpen(true);
  };

  const openViewAwardsDialog = (badge: BadgeType) => {
    setSelectedBadge(badge);
    setViewAwardsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.name.trim()) {
      toast({ title: "Error", description: "Badge name is required.", variant: "destructive" });
      return;
    }
    
    if (selectedBadge) {
      updateMutation.mutate({ id: selectedBadge.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleAward = () => {
    if (!selectedBadge || !selectedStudentId) return;
    awardMutation.mutate({ badgeId: selectedBadge.id, studentId: selectedStudentId });
  };

  const getBadgeIcon = (iconName: string, color: string, size: string = "w-6 h-6") => {
    const iconDef = BADGE_ICONS.find(i => i.name === iconName);
    const IconComponent = iconDef?.icon || Award;
    return <IconComponent className={size} style={{ color }} />;
  };

  const filteredStudents = students.filter(s => 
    `${s.firstName} ${s.lastName}`.toLowerCase().includes(studentSearch.toLowerCase())
  );

  if (isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
              <h1 className="text-3xl font-bold font-oswald">Badges</h1>
            </div>
            <p className="text-muted-foreground">Create and manage achievement badges for students</p>
          </div>
          <Button onClick={openCreateDialog} data-testid="button-create-badge">
            <Plus className="w-4 h-4 mr-2" />
            Create Badge
          </Button>
        </div>

        {badges.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Medal className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <h2 className="text-xl font-semibold mb-2">No Badges Yet</h2>
              <p className="text-muted-foreground mb-4">
                Create your first badge to start recognising student achievements.
              </p>
              <Button onClick={openCreateDialog}>
                <Plus className="w-4 h-4 mr-2" />
                Create Your First Badge
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {badges.map((badge) => (
              <Card key={badge.id} className={badge.isActive === 0 ? 'opacity-60' : ''} data-testid={`badge-card-${badge.id}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div 
                        className="w-12 h-12 rounded-full flex items-center justify-center"
                        style={{ backgroundColor: `${badge.iconColor}20` }}
                      >
                        {getBadgeIcon(badge.iconName, badge.iconColor, "w-6 h-6")}
                      </div>
                      <div>
                        <CardTitle className="text-lg">{badge.name}</CardTitle>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {BADGE_TYPES.find(t => t.value === badge.badgeType)?.label || badge.badgeType}
                          </Badge>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Star className="w-3 h-3" />
                            {badge.pointsValue} pts
                          </span>
                        </div>
                      </div>
                    </div>
                    {badge.isActive === 0 && (
                      <Badge variant="secondary">Inactive</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {badge.description && (
                    <p className="text-sm text-muted-foreground mb-3">{badge.description}</p>
                  )}
                  {badge.criteria && (
                    <p className="text-xs text-muted-foreground italic mb-3">Criteria: {badge.criteria}</p>
                  )}
                  <div className="flex items-center gap-2 pt-2 border-t">
                    <Button 
                      size="sm" 
                      variant="outline" 
                      onClick={() => openAwardDialog(badge)}
                      data-testid={`button-award-badge-${badge.id}`}
                    >
                      <Gift className="w-4 h-4 mr-1" />
                      Award
                    </Button>
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      onClick={() => openViewAwardsDialog(badge)}
                      data-testid={`button-view-awards-${badge.id}`}
                    >
                      <Users className="w-4 h-4 mr-1" />
                      View
                    </Button>
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      onClick={() => openEditDialog(badge)}
                      data-testid={`button-edit-badge-${badge.id}`}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      className="text-destructive hover:text-destructive"
                      onClick={() => deleteMutation.mutate(badge.id)}
                      data-testid={`button-delete-badge-${badge.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Create/Edit Badge Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{selectedBadge ? 'Edit Badge' : 'Create Badge'}</DialogTitle>
              <DialogDescription>
                {selectedBadge ? 'Update the badge details.' : 'Create a new achievement badge for students.'}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Perfect Attendance"
                  data-testid="input-badge-name"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="What this badge recognises..."
                  data-testid="input-badge-description"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Icon</Label>
                  <Select value={formData.iconName} onValueChange={(v) => setFormData({ ...formData, iconName: v })}>
                    <SelectTrigger data-testid="select-badge-icon">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BADGE_ICONS.map((icon) => (
                        <SelectItem key={icon.name} value={icon.name}>
                          <div className="flex items-center gap-2">
                            <icon.icon className="w-4 h-4" />
                            {icon.label}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Colour</Label>
                  <Select value={formData.iconColor} onValueChange={(v) => setFormData({ ...formData, iconColor: v })}>
                    <SelectTrigger data-testid="select-badge-color">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BADGE_COLORS.map((color) => (
                        <SelectItem key={color.name} value={color.name}>
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded-full" style={{ backgroundColor: color.name }} />
                            {color.label}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select value={formData.badgeType} onValueChange={(v) => setFormData({ ...formData, badgeType: v })}>
                    <SelectTrigger data-testid="select-badge-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BADGE_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="points">Points Value</Label>
                  <Input
                    id="points"
                    type="number"
                    min={0}
                    value={formData.pointsValue}
                    onChange={(e) => setFormData({ ...formData, pointsValue: parseInt(e.target.value) || 0 })}
                    data-testid="input-badge-points"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="criteria">Criteria (Optional)</Label>
                <Input
                  id="criteria"
                  value={formData.criteria}
                  onChange={(e) => setFormData({ ...formData, criteria: e.target.value })}
                  placeholder="e.g., Attend 10 classes in a row"
                  data-testid="input-badge-criteria"
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="active">Active</Label>
                <Switch
                  id="active"
                  checked={formData.isActive}
                  onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                  data-testid="switch-badge-active"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleSubmit} 
                disabled={createMutation.isPending || updateMutation.isPending}
                data-testid="button-save-badge"
              >
                {(createMutation.isPending || updateMutation.isPending) && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                {selectedBadge ? 'Update' : 'Create'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Award Badge Dialog */}
        <Dialog open={awardDialogOpen} onOpenChange={setAwardDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {selectedBadge && getBadgeIcon(selectedBadge.iconName, selectedBadge.iconColor, "w-5 h-5")}
                Award: {selectedBadge?.name}
              </DialogTitle>
              <DialogDescription>
                Select a student to award this badge to.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Search Student</Label>
                <Input
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Type to search..."
                  data-testid="input-search-student"
                />
              </div>
              
              <div className="max-h-60 overflow-y-auto border rounded-lg">
                {filteredStudents.length === 0 ? (
                  <div className="p-4 text-center text-muted-foreground">
                    No students found
                  </div>
                ) : (
                  filteredStudents.slice(0, 20).map((student) => (
                    <div
                      key={student.id}
                      className={`flex items-center gap-3 p-3 cursor-pointer hover:bg-muted ${
                        selectedStudentId === student.id ? 'bg-primary/10' : ''
                      }`}
                      onClick={() => setSelectedStudentId(student.id)}
                      data-testid={`student-option-${student.id}`}
                    >
                      <Avatar className="w-8 h-8">
                        <AvatarImage src={student.photoUrl || undefined} />
                        <AvatarFallback className="text-xs">
                          {student.firstName[0]}{student.lastName[0]}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium">{student.firstName} {student.lastName}</span>
                      {selectedStudentId === student.id && (
                        <CheckCircle className="w-4 h-4 text-primary ml-auto" />
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAwardDialogOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleAward} 
                disabled={!selectedStudentId || awardMutation.isPending}
                data-testid="button-confirm-award"
              >
                {awardMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Award Badge
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* View Awards Dialog */}
        <Dialog open={viewAwardsDialogOpen} onOpenChange={setViewAwardsDialogOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {selectedBadge && getBadgeIcon(selectedBadge.iconName, selectedBadge.iconColor, "w-5 h-5")}
                {selectedBadge?.name} - Awards
              </DialogTitle>
              <DialogDescription>
                Students who have earned this badge.
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              {badgeAwards.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Medal className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No students have earned this badge yet.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Awarded</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {badgeAwards.map((award) => (
                      <TableRow key={award.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Avatar className="w-8 h-8">
                              <AvatarImage src={award.studentPhotoUrl || undefined} />
                              <AvatarFallback className="text-xs">
                                {award.studentName.split(' ').map(n => n[0]).join('')}
                              </AvatarFallback>
                            </Avatar>
                            {award.studentName}
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {new Date(award.earnedAt).toLocaleDateString()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button onClick={() => setViewAwardsDialogOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
