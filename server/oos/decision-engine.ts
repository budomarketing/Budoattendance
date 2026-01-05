import { storage } from "../storage";
import type { Student, ClassSession, AttendanceRecord, OosInsight } from "@shared/schema";

export type ThresholdProfile = 'small' | 'standard' | 'advanced';
export type InsightCategory = 'critical' | 'important' | 'growth' | 'wins';

interface ThresholdConfig {
  churnRiskDaysAbsent: number;
  churnRiskConsecutiveMissed: number;
  overdueBeltWeeks: number;
  overdueBeltConsistencyMin: number;
  capacityAlertPercent: number;
  capacityAlertConsecutiveSessions: number;
  instructorConcernTrendWeeks: number;
}

const THRESHOLD_PROFILES: Record<ThresholdProfile, ThresholdConfig> = {
  small: {
    churnRiskDaysAbsent: 14,
    churnRiskConsecutiveMissed: 4,
    overdueBeltWeeks: 16,
    overdueBeltConsistencyMin: 70,
    capacityAlertPercent: 95,
    capacityAlertConsecutiveSessions: 3,
    instructorConcernTrendWeeks: 6,
  },
  standard: {
    churnRiskDaysAbsent: 10,
    churnRiskConsecutiveMissed: 3,
    overdueBeltWeeks: 12,
    overdueBeltConsistencyMin: 65,
    capacityAlertPercent: 90,
    capacityAlertConsecutiveSessions: 3,
    instructorConcernTrendWeeks: 5,
  },
  advanced: {
    churnRiskDaysAbsent: 7,
    churnRiskConsecutiveMissed: 2,
    overdueBeltWeeks: 10,
    overdueBeltConsistencyMin: 60,
    capacityAlertPercent: 85,
    capacityAlertConsecutiveSessions: 2,
    instructorConcernTrendWeeks: 4,
  },
};

export function getThresholds(profile: ThresholdProfile): ThresholdConfig {
  return THRESHOLD_PROFILES[profile] || THRESHOLD_PROFILES.small;
}

interface InsightData {
  category: InsightCategory;
  type: string;
  severity: number;
  confidence: number;
  title: string;
  summary: string;
  recommendedAction: string;
  recommendedPlaybookId?: string;
  relatedStudentIds?: string[];
  relatedClassIds?: string[];
}

export class DecisionEngine {
  private userId: string;
  private thresholds: ThresholdConfig;

  constructor(userId: string, profile: ThresholdProfile = 'small') {
    this.userId = userId;
    this.thresholds = getThresholds(profile);
  }

  async generateInsights(): Promise<InsightData[]> {
    const insights: InsightData[] = [];

    const students = await storage.getStudents(this.userId);
    const classes = await storage.getClasses(this.userId);
    const attendanceRecords = await storage.getAttendanceRecords(this.userId);

    const churnInsights = this.detectChurnRisks(students, attendanceRecords);
    const beltInsights = this.detectOverdueBelts(students, attendanceRecords);
    const capacityInsights = this.detectCapacityAlerts(classes);
    const winInsights = this.detectWins(students, attendanceRecords);

    insights.push(...churnInsights);
    insights.push(...beltInsights);
    insights.push(...capacityInsights);
    insights.push(...winInsights);

    return insights;
  }

  private detectChurnRisks(students: Student[], attendance: AttendanceRecord[]): InsightData[] {
    const insights: InsightData[] = [];
    const now = new Date();
    const activeStudents = students.filter(s => s.status === 'active');

    for (const student of activeStudents) {
      const studentAttendance = attendance.filter(a => a.studentId === student.id);
      
      if (studentAttendance.length === 0) continue;

      const lastAttendanceDate = studentAttendance
        .map(a => new Date(a.date))
        .sort((a, b) => b.getTime() - a.getTime())[0];

      const daysSinceLastAttendance = Math.floor(
        (now.getTime() - lastAttendanceDate.getTime()) / (1000 * 60 * 60 * 24)
      );

      if (daysSinceLastAttendance >= this.thresholds.churnRiskDaysAbsent) {
        insights.push({
          category: 'critical',
          type: 'churn_risk',
          severity: daysSinceLastAttendance >= this.thresholds.churnRiskDaysAbsent * 2 ? 5 : 4,
          confidence: 85,
          title: `${student.firstName} ${student.lastName} at risk of leaving`,
          summary: `Hasn't attended in ${daysSinceLastAttendance} days. Students who miss this many sessions rarely return without intervention.`,
          recommendedAction: 'Send a personal check-in message or make a quick phone call to understand their situation.',
          recommendedPlaybookId: 'retention_rescue',
          relatedStudentIds: [student.id],
        });
      }
    }

    return insights;
  }

  private detectOverdueBelts(students: Student[], attendance: AttendanceRecord[]): InsightData[] {
    const insights: InsightData[] = [];
    const now = new Date();
    const activeStudents = students.filter(s => s.status === 'active');

    for (const student of activeStudents) {
      const studentAttendance = attendance.filter(a => a.studentId === student.id);
      const totalClasses = studentAttendance.length;
      const presentClasses = studentAttendance.filter(a => a.status === 'present').length;
      const attendanceRate = totalClasses > 0 ? (presentClasses / totalClasses) * 100 : 0;

      const joinDate = new Date(student.joinDate);
      const weeksSinceJoin = Math.floor((now.getTime() - joinDate.getTime()) / (1000 * 60 * 60 * 24 * 7));

      if (weeksSinceJoin >= this.thresholds.overdueBeltWeeks && 
          attendanceRate >= this.thresholds.overdueBeltConsistencyMin) {
        insights.push({
          category: 'important',
          type: 'overdue_belt',
          severity: 3,
          confidence: 75,
          title: `${student.firstName} ${student.lastName} may be ready for advancement`,
          summary: `At current belt for ${weeksSinceJoin} weeks with ${Math.round(attendanceRate)}% attendance. Ready for evaluation.`,
          recommendedAction: 'Schedule a belt test evaluation or discuss progress with their instructor.',
          recommendedPlaybookId: 'belt_conversation',
          relatedStudentIds: [student.id],
        });
      }
    }

    return insights;
  }

  private detectCapacityAlerts(classes: (ClassSession & { studentIds: string[] })[]): InsightData[] {
    const insights: InsightData[] = [];

    for (const cls of classes) {
      const enrolledCount = cls.studentIds?.length || cls.enrolled || 0;
      const capacityPercent = cls.capacity > 0 ? (enrolledCount / cls.capacity) * 100 : 0;

      if (capacityPercent >= this.thresholds.capacityAlertPercent) {
        insights.push({
          category: 'growth',
          type: 'capacity_alert',
          severity: capacityPercent >= 100 ? 4 : 3,
          confidence: 95,
          title: `${cls.name} is ${capacityPercent >= 100 ? 'at' : 'near'} capacity`,
          summary: `${enrolledCount}/${cls.capacity} spots filled (${Math.round(capacityPercent)}%). Consider expanding or adding a second session.`,
          recommendedAction: capacityPercent >= 100 
            ? 'Add a waitlist or open a new session time to capture demand.'
            : 'Monitor enrollment and prepare to add capacity soon.',
          relatedClassIds: [cls.id],
        });
      }
    }

    return insights;
  }

  private detectWins(students: Student[], attendance: AttendanceRecord[]): InsightData[] {
    const insights: InsightData[] = [];
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const recentAttendance = attendance.filter(a => new Date(a.date) >= thirtyDaysAgo);
    const activeStudentsThisMonth = new Set(recentAttendance.map(a => a.studentId)).size;
    const totalActiveStudents = students.filter(s => s.status === 'active').length;

    if (totalActiveStudents > 0) {
      const engagementRate = (activeStudentsThisMonth / totalActiveStudents) * 100;
      
      if (engagementRate >= 80) {
        insights.push({
          category: 'wins',
          type: 'high_engagement',
          severity: 1,
          confidence: 90,
          title: 'Excellent student engagement this month',
          summary: `${Math.round(engagementRate)}% of active students attended at least one class in the past 30 days. Keep up the momentum!`,
          recommendedAction: 'Celebrate with your team and consider a small appreciation gesture for students.',
        });
      }
    }

    const consistentStudents = students.filter(s => {
      const rate = s.attendanceRate || 0;
      return s.status === 'active' && rate >= 90;
    });

    if (consistentStudents.length >= 3) {
      insights.push({
        category: 'wins',
        type: 'consistent_students',
        severity: 1,
        confidence: 95,
        title: `${consistentStudents.length} students with 90%+ attendance`,
        summary: 'These dedicated students are the backbone of your school. Recognition reinforces commitment.',
        recommendedAction: 'Acknowledge them publicly or with a small reward at the next class.',
        relatedStudentIds: consistentStudents.slice(0, 5).map(s => s.id),
      });
    }

    return insights;
  }
}

export async function generateAndSaveInsights(userId: string, profile: ThresholdProfile = 'small'): Promise<OosInsight[]> {
  await storage.clearOosInsights(userId);
  
  const engine = new DecisionEngine(userId, profile);
  const insightData = await engine.generateInsights();
  
  const savedInsights: OosInsight[] = [];
  
  for (const data of insightData) {
    const insight = await storage.createOosInsight(userId, {
      category: data.category,
      type: data.type,
      severity: data.severity,
      confidence: data.confidence,
      title: data.title,
      summary: data.summary,
      recommendedAction: data.recommendedAction,
      recommendedPlaybookId: data.recommendedPlaybookId,
      relatedStudentIds: data.relatedStudentIds || [],
      relatedClassIds: data.relatedClassIds || [],
      status: 'open',
    });
    savedInsights.push(insight);
  }
  
  return savedInsights;
}

export async function generateWeeklyScorecard(userId: string) {
  const students = await storage.getStudents(userId);
  const classes = await storage.getClasses(userId);
  const attendance = await storage.getAttendanceRecords(userId);
  
  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay() + 1);
  const weekStartDate = startOfWeek.toISOString().split('T')[0];

  const activeStudents = students.filter(s => s.status === 'active');
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const recentAttendance = attendance.filter(a => new Date(a.date) >= thirtyDaysAgo);
  const activeThisMonth = new Set(recentAttendance.map(a => a.studentId)).size;
  
  const retentionRate = activeStudents.length > 0 
    ? (activeThisMonth / activeStudents.length) * 100 
    : 100;
  
  const retentionHealth: 'green' | 'amber' | 'red' = 
    retentionRate >= 80 ? 'green' : retentionRate >= 60 ? 'amber' : 'red';

  const avgAttendanceRate = activeStudents.length > 0
    ? activeStudents.reduce((sum, s) => sum + (s.attendanceRate || 0), 0) / activeStudents.length
    : 0;
  
  const progressionFlow: 'green' | 'amber' | 'red' = 
    avgAttendanceRate >= 70 ? 'green' : avgAttendanceRate >= 50 ? 'amber' : 'red';

  let totalCapacity = 0;
  let totalEnrolled = 0;
  for (const cls of classes) {
    totalCapacity += cls.capacity;
    totalEnrolled += cls.studentIds?.length || cls.enrolled || 0;
  }
  const capacityEfficiency = totalCapacity > 0 
    ? Math.round((totalEnrolled / totalCapacity) * 100) 
    : 0;

  const instructorStability: 'green' | 'amber' | 'red' = 'green';

  const riskExposure: 'low' | 'medium' | 'high' = 
    retentionHealth === 'red' || progressionFlow === 'red' ? 'high' :
    retentionHealth === 'amber' || progressionFlow === 'amber' ? 'medium' : 'low';

  let nextWeekPrediction = '';
  if (riskExposure === 'low') {
    nextWeekPrediction = 'Stable outlook. Continue current engagement strategies.';
  } else if (riskExposure === 'medium') {
    nextWeekPrediction = 'Some attention needed. Focus on re-engaging absent students.';
  } else {
    nextWeekPrediction = 'Immediate action recommended. Multiple risk factors detected.';
  }

  return storage.createOosWeeklyScorecard(userId, {
    weekStartDate,
    retentionHealth,
    progressionFlow,
    capacityEfficiency,
    instructorStability,
    riskExposure,
    nextWeekPrediction,
    rawMetrics: JSON.stringify({
      retentionRate: Math.round(retentionRate),
      avgAttendanceRate: Math.round(avgAttendanceRate),
      totalStudents: students.length,
      activeStudents: activeStudents.length,
      totalClasses: classes.length,
    }),
  });
}
