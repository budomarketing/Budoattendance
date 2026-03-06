import Layout from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { leaderboardApi, type LeaderboardEntry } from "@/lib/api";
import { useState, useEffect } from "react";
import { Star, Trophy, Medal, Award, Loader2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

export default function Leaderboard() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLeaderboard();
  }, []);

  const loadLeaderboard = async () => {
    setLoading(true);
    try {
      const data = await leaderboardApi.getAll();
      setLeaderboard(data);
    } catch (error) {
      console.error("Failed to load leaderboard:", error);
    } finally {
      setLoading(false);
    }
  };

  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Trophy className="w-6 h-6 text-yellow-500" />;
    if (rank === 2) return <Medal className="w-6 h-6 text-gray-400" />;
    if (rank === 3) return <Award className="w-6 h-6 text-amber-600" />;
    return <span className="w-6 h-6 flex items-center justify-center text-muted-foreground font-bold">{rank}</span>;
  };

  const getRankBg = (rank: number) => {
    if (rank === 1) return "bg-yellow-50 border-yellow-200";
    if (rank === 2) return "bg-gray-50 border-gray-200";
    if (rank === 3) return "bg-amber-50 border-amber-200";
    return "bg-background border-border";
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => window.history.back()} data-testid="button-back"><ArrowLeft className="h-5 w-5" /></Button>
            <h1 className="text-3xl font-oswald font-bold tracking-tight">Star Rankings</h1>
          </div>
          <p className="text-muted-foreground">See who's earning the most points and climbing the ranks</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-yellow-500" />
              Points Leaderboard
            </CardTitle>
            <CardDescription>Students ranked by total points earned</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin" />
              </div>
            ) : leaderboard.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Star className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No students with points yet</p>
                <p className="text-sm">Award points to students to see them on the leaderboard</p>
              </div>
            ) : (
              <div className="space-y-2">
                {leaderboard.map((entry, index) => {
                  const rank = index + 1;
                  return (
                    <Link
                      key={entry.id}
                      href={`/students/${entry.id}`}
                      className="block"
                      data-testid={`link-student-${entry.id}`}
                    >
                      <div
                        className={`flex items-center gap-4 p-4 rounded-lg border transition-colors hover:bg-muted/50 ${getRankBg(rank)}`}
                        data-testid={`leaderboard-entry-${entry.id}`}
                      >
                        <div className="flex items-center justify-center w-10">
                          {getRankIcon(rank)}
                        </div>
                        
                        <Avatar className="h-12 w-12">
                          <AvatarImage src={entry.photoUrl || undefined} alt={`${entry.firstName} ${entry.lastName}`} />
                          <AvatarFallback className="bg-primary/10 text-primary font-medium">
                            {entry.firstName?.[0]}{entry.lastName?.[0]}
                          </AvatarFallback>
                        </Avatar>

                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">
                            {entry.firstName} {entry.lastName}
                          </p>
                          {entry.starLevel && (
                            <p className="text-sm text-muted-foreground flex items-center gap-1">
                              <Star 
                                className="w-4 h-4" 
                                style={{ color: entry.starLevel.color, fill: entry.starLevel.color }} 
                              />
                              {entry.starLevel.label}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {entry.starLevel && (
                            <Star 
                              className="w-8 h-8" 
                              style={{ color: entry.starLevel.color, fill: entry.starLevel.color }} 
                            />
                          )}
                          <div className="text-right">
                            <p className="text-2xl font-bold" data-testid={`points-${entry.id}`}>
                              {entry.points}
                            </p>
                            <p className="text-xs text-muted-foreground uppercase">points</p>
                          </div>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
