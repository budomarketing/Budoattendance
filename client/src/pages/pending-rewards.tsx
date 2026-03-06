import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { pendingRewardsApi, type PendingReward } from "@/lib/api";
import { Award, Star, Loader2, CheckCircle2, Gift, ArrowLeft } from "lucide-react";

export default function PendingRewards() {
  const { toast } = useToast();
  const [pendingRewards, setPendingRewards] = useState<PendingReward[]>([]);
  const [loading, setLoading] = useState(true);
  const [issuing, setIssuing] = useState(false);
  const [selectedReward, setSelectedReward] = useState<PendingReward | null>(null);
  const [notes, setNotes] = useState("");

  const fetchPendingRewards = async () => {
    setLoading(true);
    try {
      const rewards = await pendingRewardsApi.getAll();
      setPendingRewards(rewards);
    } catch (error) {
      toast({ title: "Error", description: "Failed to fetch pending rewards", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPendingRewards();
  }, []);

  const issueReward = async () => {
    if (!selectedReward) return;
    
    setIssuing(true);
    try {
      await pendingRewardsApi.issue({
        studentId: selectedReward.studentId,
        starRewardId: selectedReward.reward.id,
        starLevelId: selectedReward.starLevelId,
        rewardName: selectedReward.reward.name,
        notes: notes || undefined,
      });
      
      toast({ title: "Reward Issued", description: `${selectedReward.reward.name} issued to ${selectedReward.studentName}` });
      setSelectedReward(null);
      setNotes("");
      await fetchPendingRewards();
    } catch (error) {
      toast({ title: "Error", description: "Failed to issue reward", variant: "destructive" });
    } finally {
      setIssuing(false);
    }
  };

  const groupedByStudent = pendingRewards.reduce((acc, reward) => {
    if (!acc[reward.studentId]) {
      acc[reward.studentId] = {
        studentId: reward.studentId,
        studentName: reward.studentName,
        studentPhotoUrl: reward.studentPhotoUrl,
        studentPoints: reward.studentPoints,
        rewards: [],
      };
    }
    acc[reward.studentId].rewards.push(reward);
    return acc;
  }, {} as Record<string, { studentId: string; studentName: string; studentPhotoUrl: string | null; studentPoints: number; rewards: PendingReward[] }>);

  const studentList = Object.values(groupedByStudent).sort((a, b) => b.studentPoints - a.studentPoints);

  return (
    <Layout>
      <div className="p-8 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
            <div>
              <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                <Gift className="w-8 h-8" />
                Pending Rewards
              </h1>
              <p className="text-muted-foreground mt-1">
                Students who have earned physical rewards based on their star level progress.
              </p>
            </div>
          </div>
          <Badge variant="outline" className="text-lg px-4 py-2">
            {pendingRewards.length} Pending
          </Badge>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : pendingRewards.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-green-500" />
              <h3 className="text-lg font-semibold">All Caught Up!</h3>
              <p className="text-muted-foreground mt-2">
                No pending rewards to issue. Students will appear here when they reach new star levels.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {studentList.map((student) => (
              <Card key={student.studentId} data-testid={`card-student-rewards-${student.studentId}`}>
                <CardHeader className="pb-2">
                  <div className="flex items-center gap-4">
                    <Avatar className="w-12 h-12">
                      <AvatarImage src={student.studentPhotoUrl || undefined} />
                      <AvatarFallback>
                        {student.studentName.split(' ').map(n => n[0]).join('').toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <CardTitle className="text-lg">{student.studentName}</CardTitle>
                      <CardDescription>{student.studentPoints} total points</CardDescription>
                    </div>
                    <Badge variant="secondary" className="text-base">
                      {student.rewards.length} reward{student.rewards.length !== 1 ? 's' : ''} pending
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Star Level</TableHead>
                        <TableHead>Reward</TableHead>
                        <TableHead className="hidden sm:table-cell">Min Points</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {student.rewards.map((reward, index) => (
                        <TableRow key={`${reward.studentId}-${reward.reward.id}`} data-testid={`row-pending-reward-${index}`}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Star className="w-5 h-5" style={{ color: reward.starLevelColor, fill: reward.starLevelColor }} />
                              <span>{reward.starLevelLabel || `Level`}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Award className="w-4 h-4 text-primary" />
                              <span className="font-medium">{reward.reward.name}</span>
                            </div>
                            {reward.reward.description && (
                              <p className="text-xs text-muted-foreground mt-1">{reward.reward.description}</p>
                            )}
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <Badge variant="outline">{reward.starLevelMinPoints} pts</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              onClick={() => setSelectedReward(reward)}
                              data-testid={`button-issue-reward-${index}`}
                            >
                              <CheckCircle2 className="w-4 h-4 mr-2" />
                              Mark as Issued
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!selectedReward} onOpenChange={(open) => !open && setSelectedReward(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Issue Reward</DialogTitle>
            <DialogDescription>
              Confirm that you have given this reward to the student.
            </DialogDescription>
          </DialogHeader>
          {selectedReward && (
            <div className="space-y-4 py-4">
              <div className="flex items-center gap-4 p-4 bg-muted rounded-lg">
                <Avatar className="w-10 h-10">
                  <AvatarImage src={selectedReward.studentPhotoUrl || undefined} />
                  <AvatarFallback>
                    {selectedReward.studentName.split(' ').map(n => n[0]).join('').toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-semibold">{selectedReward.studentName}</p>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Star className="w-4 h-4" style={{ color: selectedReward.starLevelColor, fill: selectedReward.starLevelColor }} />
                    <span>{selectedReward.starLevelLabel || 'Star Level'}</span>
                    <span>-</span>
                    <Award className="w-4 h-4" />
                    <span>{selectedReward.reward.name}</span>
                  </div>
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="notes">Notes (optional)</Label>
                <Textarea
                  id="notes"
                  placeholder="Add any notes about the reward issuance..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  data-testid="textarea-reward-notes"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedReward(null)}>Cancel</Button>
            <Button onClick={issueReward} disabled={issuing} data-testid="button-confirm-issue">
              {issuing ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
              Confirm Issued
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
