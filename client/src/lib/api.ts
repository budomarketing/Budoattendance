// API Client for Budo Attendance Backend

export interface Student {
  id: string;
  firstName: string;
  lastName: string;
  enrollmentNumber: string;
  role: string;
  rank: string;
  beltColor: string;
  beltStripe?: string | null;
  stripeCount?: number;
  status: string;
  joinDate: string;
  dateOfBirth?: string | null;
  email: string;
  country: string;
  school: string;
  attendanceRate: number;
  lastAttendance?: string | null;
  photoUrl?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  postalCode?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyContactRelation?: string | null;
  medicalConditions?: string | null;
  allergies?: string | null;
  medications?: string | null;
  medicalNotes?: string | null;
  physicianName?: string | null;
  physicianPhone?: string | null;
  eligibilityOverride?: number | null;
  overrideReason?: string | null;
  overrideBy?: string | null;
  overrideDate?: string | null;
}

export interface ClassSession {
  id: string;
  name: string;
  instructor: string;
  day: string;
  time: string;
  duration: number;
  capacity: number;
  enrolled: number;
  studentIds: string[];
  location: string;
  level: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  classId: string;
  className: string;
  date: string;
  status: string;
  instructor: string;
  sessionId?: string | null;
  isCatchUp?: number | null;
}

export interface AttendanceSessionData {
  id: string;
  classId: string;
  className: string;
  date: string;
  startTime: string;
  createdAt: string;
  instructor: string;
}

export interface Location {
  id: string;
  name: string;
  address?: string | null;
  country?: string | null;
  logo?: string | null;
  email?: string | null;
  phone?: string | null;
  schedule?: LocationSchedule[] | null;
}

export interface LocationSchedule {
  day: string;
  time: string;
  activity: string;
}

const API_BASE = "/api";

// Helper to include credentials with all requests
const fetchWithCredentials = (url: string, options: RequestInit = {}) => {
  return fetch(url, {
    ...options,
    credentials: 'include',
  });
};

// Generic API request helper for use with react-query mutations
export async function apiRequest(method: string, url: string, body?: unknown): Promise<Response> {
  const options: RequestInit = {
    method,
    credentials: 'include',
  };
  if (body !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }
  const res = await fetch(url, options);
  if (!res.ok) {
    throw new Error(`API request failed: ${res.status}`);
  }
  return res;
}

export const studentsApi = {
  getAll: async (): Promise<Student[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/students`);
    if (!res.ok) throw new Error("Failed to fetch students");
    return res.json();
  },

  getById: async (id: string): Promise<Student> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${id}`);
    if (!res.ok) throw new Error("Failed to fetch student");
    return res.json();
  },

  create: async (student: Omit<Student, "id">): Promise<Student> => {
    const res = await fetchWithCredentials(`${API_BASE}/students`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(student),
    });
    if (!res.ok) throw new Error("Failed to create student");
    return res.json();
  },

  update: async (id: string, data: Partial<Student>): Promise<Student> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update student");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete student");
  },
};

export const classesApi = {
  getAll: async (): Promise<ClassSession[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/classes`);
    if (!res.ok) throw new Error("Failed to fetch classes");
    return res.json();
  },

  getById: async (id: string): Promise<ClassSession> => {
    const res = await fetchWithCredentials(`${API_BASE}/classes/${id}`);
    if (!res.ok) throw new Error("Failed to fetch class");
    return res.json();
  },

  create: async (cls: Omit<ClassSession, "id" | "studentIds" | "enrolled">): Promise<ClassSession> => {
    const res = await fetchWithCredentials(`${API_BASE}/classes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cls),
    });
    if (!res.ok) throw new Error("Failed to create class");
    return res.json();
  },

  update: async (id: string, data: Partial<ClassSession>): Promise<ClassSession> => {
    const res = await fetchWithCredentials(`${API_BASE}/classes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update class");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/classes/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete class");
  },

  enroll: async (classId: string, studentId: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/classes/${classId}/enroll/${studentId}`, {
      method: "POST",
    });
    if (!res.ok) throw new Error("Failed to enroll student");
  },

  unenroll: async (classId: string, studentId: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/classes/${classId}/enroll/${studentId}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to unenroll student");
  },
};

export const attendanceApi = {
  getAll: async (): Promise<AttendanceRecord[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/attendance`);
    if (!res.ok) throw new Error("Failed to fetch attendance");
    return res.json();
  },

  getByStudent: async (studentId: string): Promise<AttendanceRecord[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/attendance/student/${studentId}`);
    if (!res.ok) throw new Error("Failed to fetch student attendance");
    return res.json();
  },

  getByClass: async (classId: string, date: string): Promise<AttendanceRecord[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/attendance/class/${classId}/${date}`);
    if (!res.ok) throw new Error("Failed to fetch class attendance");
    return res.json();
  },

  create: async (record: Omit<AttendanceRecord, "id">): Promise<AttendanceRecord> => {
    const res = await fetchWithCredentials(`${API_BASE}/attendance`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(record),
    });
    if (!res.ok) throw new Error("Failed to create attendance record");
    return res.json();
  },

  createBatch: async (records: Omit<AttendanceRecord, "id">[]): Promise<AttendanceRecord[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/attendance/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ records }),
    });
    if (!res.ok) throw new Error("Failed to create attendance records");
    return res.json();
  },
};

export interface TrialBookingWithProspect {
  id: string;
  prospectId: string;
  classId: string | null;
  startAt: string;
  status: string;
  paidStatus: string;
  amountPaid: string | null;
  paymentLink: string | null;
  prospect: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string | null;
    email: string | null;
  };
}

export const trialBookingsApi = {
  getByClassAndDate: async (classId: string, date: string): Promise<TrialBookingWithProspect[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/trial-bookings/class/${classId}/date/${date}`);
    if (!res.ok) return [];
    return res.json();
  },
  getByClass: async (classId: string): Promise<TrialBookingWithProspect[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/trial-bookings/class/${classId}`);
    if (!res.ok) return [];
    return res.json();
  },
};

export const attendanceSessionsApi = {
  getByClass: async (classId: string): Promise<AttendanceSessionData[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/attendance-sessions/class/${classId}`);
    if (!res.ok) throw new Error("Failed to fetch attendance sessions");
    return res.json();
  },

  getByClassAndDate: async (classId: string, date: string): Promise<AttendanceSessionData | null> => {
    const res = await fetchWithCredentials(`${API_BASE}/attendance-sessions/class/${classId}/date/${date}`);
    if (!res.ok) throw new Error("Failed to fetch attendance session");
    return res.json();
  },

  get: async (id: string): Promise<AttendanceSessionData> => {
    const res = await fetchWithCredentials(`${API_BASE}/attendance-sessions/${id}`);
    if (!res.ok) throw new Error("Failed to fetch attendance session");
    return res.json();
  },

  getRecords: async (sessionId: string): Promise<AttendanceRecord[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/attendance-sessions/${sessionId}/records`);
    if (!res.ok) throw new Error("Failed to fetch session attendance records");
    return res.json();
  },

  create: async (data: Omit<AttendanceSessionData, "id" | "createdAt">): Promise<AttendanceSessionData> => {
    const res = await fetchWithCredentials(`${API_BASE}/attendance-sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.status === 409) {
      const error = await res.json();
      throw { code: 'SESSION_EXISTS', message: error.message, existingSession: error.existingSession };
    }
    if (!res.ok) throw new Error("Failed to create attendance session");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/attendance-sessions/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete attendance session");
  },
};

export const locationsApi = {
  getAll: async (): Promise<Location[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/locations`);
    if (!res.ok) throw new Error("Failed to fetch locations");
    return res.json();
  },

  getById: async (id: string): Promise<Location> => {
    const res = await fetchWithCredentials(`${API_BASE}/locations/${id}`);
    if (!res.ok) throw new Error("Failed to fetch location");
    return res.json();
  },

  create: async (location: Omit<Location, "id">): Promise<Location> => {
    const res = await fetchWithCredentials(`${API_BASE}/locations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(location),
    });
    if (!res.ok) throw new Error("Failed to create location");
    return res.json();
  },

  update: async (id: string, data: Partial<Location>): Promise<Location> => {
    const res = await fetchWithCredentials(`${API_BASE}/locations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update location");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/locations/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete location");
  },
};

// Award Types
export interface AwardType {
  id: string;
  name: string;
  pointValue: number;
  isActive: number;
  sortOrder?: number;
}

// Student Awards
export interface StudentAward {
  id: string;
  studentId: string;
  awardTypeId: string;
  awardTypeName: string;
  pointsAwarded: number;
  awardedAt: string;
  note?: string | null;
}

// Award Settings
export interface AwardSettings {
  id?: string;
  accumulationPeriod: string;
  periodStartDate?: string | null;
}

export const awardTypesApi = {
  getAll: async (): Promise<AwardType[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/award-types`);
    if (!res.ok) throw new Error("Failed to fetch award types");
    return res.json();
  },

  create: async (data: Omit<AwardType, "id">): Promise<AwardType> => {
    const res = await fetchWithCredentials(`${API_BASE}/award-types`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create award type");
    return res.json();
  },

  update: async (id: string, data: Partial<AwardType>): Promise<AwardType> => {
    const res = await fetchWithCredentials(`${API_BASE}/award-types/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update award type");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/award-types/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete award type");
  },
};

export const studentAwardsApi = {
  getByStudent: async (studentId: string): Promise<StudentAward[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/awards`);
    if (!res.ok) throw new Error("Failed to fetch student awards");
    return res.json();
  },

  getPoints: async (studentId: string, since?: string): Promise<{ totalPoints: number }> => {
    const url = since 
      ? `${API_BASE}/students/${studentId}/points?since=${encodeURIComponent(since)}`
      : `${API_BASE}/students/${studentId}/points`;
    const res = await fetchWithCredentials(url);
    if (!res.ok) throw new Error("Failed to fetch student points");
    return res.json();
  },

  create: async (studentId: string, data: { awardTypeId: string; note?: string }): Promise<StudentAward> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/awards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create student award");
    return res.json();
  },

  exportCsv: async (since?: string): Promise<Blob> => {
    const url = since 
      ? `${API_BASE}/students/points/export?since=${encodeURIComponent(since)}`
      : `${API_BASE}/students/points/export`;
    const res = await fetchWithCredentials(url);
    if (!res.ok) throw new Error("Failed to export student points");
    return res.blob();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/awards/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete award");
  },
};

export const awardSettingsApi = {
  get: async (): Promise<AwardSettings> => {
    const res = await fetchWithCredentials(`${API_BASE}/award-settings`);
    if (!res.ok) throw new Error("Failed to fetch award settings");
    return res.json();
  },

  update: async (data: AwardSettings): Promise<AwardSettings> => {
    const res = await fetchWithCredentials(`${API_BASE}/award-settings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update award settings");
    return res.json();
  },
};

// Star Levels
export interface StarLevel {
  id: string;
  level: number;
  minPoints: number;
  color: string;
  label: string | null;
}

export const starLevelsApi = {
  getAll: async (): Promise<StarLevel[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/star-levels`);
    if (!res.ok) throw new Error("Failed to fetch star levels");
    return res.json();
  },

  update: async (levels: Omit<StarLevel, 'id'>[]): Promise<StarLevel[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/star-levels`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ levels }),
    });
    if (!res.ok) throw new Error("Failed to update star levels");
    return res.json();
  },
};

// Star Rewards (physical rewards at star levels)
export interface StarReward {
  id: string;
  starLevelId: string;
  name: string;
  description: string | null;
}

export const starRewardsApi = {
  getAll: async (): Promise<StarReward[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/star-rewards`);
    if (!res.ok) throw new Error("Failed to fetch star rewards");
    return res.json();
  },

  create: async (data: Omit<StarReward, "id">): Promise<StarReward> => {
    const res = await fetchWithCredentials(`${API_BASE}/star-rewards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create star reward");
    return res.json();
  },

  update: async (id: string, data: Partial<StarReward>): Promise<StarReward> => {
    const res = await fetchWithCredentials(`${API_BASE}/star-rewards/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update star reward");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/star-rewards/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete star reward");
  },
};

// Pending Rewards (students eligible for rewards)
export interface PendingReward {
  studentId: string;
  studentName: string;
  studentPhotoUrl: string | null;
  starLevelId: string;
  starLevelLabel: string | null;
  starLevelColor: string;
  starLevelMinPoints: number;
  studentPoints: number;
  reward: StarReward;
}

export const pendingRewardsApi = {
  getAll: async (): Promise<PendingReward[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/pending-rewards`);
    if (!res.ok) throw new Error("Failed to fetch pending rewards");
    return res.json();
  },

  issue: async (data: {
    studentId: string;
    starRewardId: string;
    starLevelId: string;
    rewardName: string;
    notes?: string;
  }): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/student-rewards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to issue reward");
  },
};

// Leaderboard
export interface LeaderboardEntry {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  photoUrl: string | null;
  locationId: string | null;
  points: number;
  starLevel: {
    level: number;
    color: string;
    label: string | null;
  } | null;
}

export const leaderboardApi = {
  getAll: async (since?: string): Promise<LeaderboardEntry[]> => {
    const url = since 
      ? `${API_BASE}/leaderboard?since=${encodeURIComponent(since)}`
      : `${API_BASE}/leaderboard`;
    const res = await fetchWithCredentials(url);
    if (!res.ok) throw new Error("Failed to fetch leaderboard");
    return res.json();
  },
};

// Programme Sections
export interface ProgrammeSection {
  id: string;
  name: string;
  sortOrder: number | null;
}

export const programmeSectionsApi = {
  getAll: async (): Promise<ProgrammeSection[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/programme-sections`);
    if (!res.ok) throw new Error("Failed to fetch programme sections");
    return res.json();
  },
  create: async (data: { name: string; sortOrder?: number }): Promise<ProgrammeSection> => {
    const res = await fetchWithCredentials(`${API_BASE}/programme-sections`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create programme section");
    return res.json();
  },
  update: async (id: string, data: Partial<ProgrammeSection>): Promise<ProgrammeSection> => {
    const res = await fetchWithCredentials(`${API_BASE}/programme-sections/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update programme section");
    return res.json();
  },
  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/programme-sections/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete programme section");
  },
  reorder: async (orderedIds: string[]): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/programme-sections/reorder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds }),
    });
    if (!res.ok) throw new Error("Failed to reorder programme sections");
  },
};

// Programmes
export interface Programme {
  id: string;
  name: string;
  description?: string | null;
  sectionId?: string | null;
  sortOrder?: number | null;
  billingType: string;
  billingDuration?: number | null;
  amount: number;
  currency: string;
  freeTrialEnabled: number;
  freeTrialDays?: number | null;
  isActive: number;
  createdAt?: string;
}

export const programmesApi = {
  getAll: async (): Promise<Programme[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/programmes`);
    if (!res.ok) throw new Error("Failed to fetch programmes");
    return res.json();
  },

  create: async (data: Omit<Programme, "id" | "createdAt">): Promise<Programme> => {
    const res = await fetchWithCredentials(`${API_BASE}/programmes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create programme");
    return res.json();
  },

  update: async (id: string, data: Partial<Programme>): Promise<Programme> => {
    const res = await fetchWithCredentials(`${API_BASE}/programmes/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update programme");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/programmes/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete programme");
  },
  reorder: async (updates: { id: string; sectionId: string | null; sortOrder: number }[]): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/programmes/reorder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ updates }),
    });
    if (!res.ok) throw new Error("Failed to reorder programmes");
  },
};

export interface PaymentLink {
  id: string;
  name: string;
  url: string;
  programmeId: string | null;
  description: string | null;
  isActive: number;
  createdAt: string | null;
}

export interface StudentProgramme {
  id: string;
  studentId: string;
  programmeId: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  paymentLinkId: string | null;
  paymentLink: string | null; // deprecated
  goCardlessMandateId: string | null;
  goCardlessSubscriptionId: string | null;
  goCardlessCustomerId: string | null;
  paymentStatus: string;
  createdAt: string | null;
  programme?: Programme;
}

export const studentProgrammesApi = {
  getForStudent: async (studentId: string): Promise<StudentProgramme[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/programmes`);
    if (!res.ok) throw new Error("Failed to fetch student programmes");
    return res.json();
  },

  enroll: async (studentId: string, programmeId: string, startDate?: string): Promise<StudentProgramme> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/programmes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ programmeId, startDate }),
    });
    if (!res.ok) throw new Error("Failed to enroll student in programme");
    return res.json();
  },

  update: async (id: string, data: Partial<StudentProgramme>): Promise<StudentProgramme> => {
    const res = await fetchWithCredentials(`${API_BASE}/student-programmes/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update student programme");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/student-programmes/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to remove student from programme");
  },

  updatePaymentLink: async (id: string, paymentLinkId: string | null): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/student-programmes/${id}/payment-link`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentLinkId }),
    });
    if (!res.ok) throw new Error("Failed to update payment link");
  },
};

export const paymentLinksApi = {
  getAll: async (): Promise<PaymentLink[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/payment-links`);
    if (!res.ok) throw new Error("Failed to fetch payment links");
    return res.json();
  },

  create: async (data: Omit<PaymentLink, "id" | "createdAt">): Promise<PaymentLink> => {
    const res = await fetchWithCredentials(`${API_BASE}/payment-links`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create payment link");
    return res.json();
  },

  update: async (id: string, data: Partial<PaymentLink>): Promise<PaymentLink> => {
    const res = await fetchWithCredentials(`${API_BASE}/payment-links/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update payment link");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/payment-links/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete payment link");
  },
};

export async function uploadImageToObjectStorage(file: File): Promise<string> {
  const res = await fetchWithCredentials(`${API_BASE}/uploads/request-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: file.name,
      size: file.size,
      contentType: file.type,
    }),
  });

  if (!res.ok) throw new Error("Failed to get upload URL");

  const { uploadURL, objectPath } = await res.json();

  const uploadRes = await fetch(uploadURL, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": file.type },
  });

  if (!uploadRes.ok) throw new Error("Failed to upload file");

  return objectPath;
}

export interface BeltRank {
  id: string;
  name: string;
  color: string;
  secondaryColor?: string | null;
  beltDisplayType?: string | null;
  stripe?: string | null;
  stripeCount?: number | null;
  endStripeColor?: string | null;
  sortOrder: number;
  beltSystemId?: string | null;
}

export const beltRanksApi = {
  getAll: async (): Promise<BeltRank[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-ranks`);
    if (!res.ok) throw new Error("Failed to fetch belt ranks");
    return res.json();
  },
  create: async (data: Omit<BeltRank, 'id'>): Promise<BeltRank> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-ranks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create belt rank");
    return res.json();
  },
  update: async (id: string, data: Partial<Omit<BeltRank, 'id'>>): Promise<BeltRank> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-ranks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update belt rank");
    return res.json();
  },
  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-ranks/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete belt rank");
  },
  reorder: async (orderedIds: string[]): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-ranks/reorder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds }),
    });
    if (!res.ok) throw new Error("Failed to reorder belt ranks");
  },
};

export interface BeltRequirement {
  id: string;
  beltRankId: string;
  requiredAttendanceCount: number;
  requiredWorkshopCount: number;
  attendanceWindowDays: number;
  workshopWindowDays: number;
  nearlyReadyThreshold: number;
}

export interface BeltHistory {
  id: string;
  studentId: string;
  beltRankId: string;
  beltName: string;
  datePassed: string;
  notes?: string | null;
  lastModifiedBy?: string | null;
  lastModifiedAt?: string | null;
}

export interface WorkshopRecord {
  id: string;
  studentId: string;
  workshopName: string;
  date: string;
  notes?: string | null;
}

export interface TestingCandidate {
  id: string;
  firstName: string;
  lastName: string;
  rank: string;
  beltColor: string;
  school: string;
  photoUrl?: string | null;
  eligibilityOverride?: number;
  overrideReason?: string | null;
  styleName: string;
  styleId: string | null;
  nextBelt: {
    id: string;
    name: string;
    color: string;
  } | null;
  eligibilityStatus: 'ready' | 'nearly_ready' | 'not_ready' | 'override' | 'highest_rank';
  attendanceCount: number;
  requiredAttendance: number;
  workshopCount: number;
  requiredWorkshops: number;
  attendancePercentage: number;
  workshopPercentage: number;
}

export const beltRequirementsApi = {
  getAll: async (beltSystemId?: string): Promise<BeltRequirement[]> => {
    const params = beltSystemId ? `?beltSystemId=${beltSystemId}` : '';
    const res = await fetchWithCredentials(`${API_BASE}/belt-requirements${params}`);
    if (!res.ok) throw new Error("Failed to fetch belt requirements");
    return res.json();
  },

  create: async (data: Omit<BeltRequirement, "id">): Promise<BeltRequirement> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-requirements`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create belt requirement");
    return res.json();
  },

  update: async (id: string, data: Partial<BeltRequirement>): Promise<BeltRequirement> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-requirements/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update belt requirement");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-requirements/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete belt requirement");
  },
};

export const beltHistoryApi = {
  getForStudent: async (studentId: string): Promise<BeltHistory[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/belt-history`);
    if (!res.ok) throw new Error("Failed to fetch belt history");
    return res.json();
  },

  create: async (studentId: string, data: Omit<BeltHistory, "id" | "studentId">): Promise<BeltHistory> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/belt-history`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create belt history");
    return res.json();
  },

  update: async (id: string, data: Partial<BeltHistory>): Promise<BeltHistory> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-history/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update belt history");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-history/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete belt history");
  },
};

export const workshopRecordsApi = {
  getAll: async (): Promise<WorkshopRecord[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/workshop-records`);
    if (!res.ok) throw new Error("Failed to fetch workshop records");
    return res.json();
  },

  getForStudent: async (studentId: string): Promise<WorkshopRecord[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/workshop-records`);
    if (!res.ok) throw new Error("Failed to fetch workshop records");
    return res.json();
  },

  create: async (data: Omit<WorkshopRecord, "id">): Promise<WorkshopRecord> => {
    const res = await fetchWithCredentials(`${API_BASE}/workshop-records`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create workshop record");
    return res.json();
  },

  update: async (id: string, data: Partial<WorkshopRecord>): Promise<WorkshopRecord> => {
    const res = await fetchWithCredentials(`${API_BASE}/workshop-records/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update workshop record");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/workshop-records/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete workshop record");
  },
};

export const eligibilityApi = {
  updateOverride: async (studentId: string, data: { eligibilityOverride: boolean; overrideReason?: string }): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/eligibility-override`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update eligibility override");
  },

  markBeltPassed: async (studentId: string, data: { beltRankId: string; beltName: string; beltColor: string; datePassed?: string; notes?: string }): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/mark-belt-passed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to mark belt passed");
  },

  getTestingCandidates: async (filters?: { beltFilter?: string; locationFilter?: string; styleFilter?: string }): Promise<TestingCandidate[]> => {
    const params = new URLSearchParams();
    if (filters?.beltFilter) params.append('beltFilter', filters.beltFilter);
    if (filters?.locationFilter) params.append('locationFilter', filters.locationFilter);
    if (filters?.styleFilter) params.append('styleFilter', filters.styleFilter);
    const res = await fetchWithCredentials(`${API_BASE}/testing-candidates?${params.toString()}`);
    if (!res.ok) throw new Error("Failed to fetch testing candidates");
    return res.json();
  },
};

// Martial Arts Styles
export interface Style {
  id: string;
  name: string;
  isActive: number;
  isDefault: number;
  sortOrder: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export const stylesApi = {
  getAll: async (): Promise<Style[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/styles`);
    if (!res.ok) throw new Error("Failed to fetch styles");
    return res.json();
  },
  get: async (id: string): Promise<Style> => {
    const res = await fetchWithCredentials(`${API_BASE}/styles/${id}`);
    if (!res.ok) throw new Error("Failed to fetch style");
    return res.json();
  },
  create: async (data: Omit<Style, 'id' | 'createdAt' | 'updatedAt'>): Promise<Style> => {
    const res = await fetchWithCredentials(`${API_BASE}/styles`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create style");
    return res.json();
  },
  update: async (id: string, data: Partial<Omit<Style, 'id' | 'createdAt' | 'updatedAt'>>): Promise<Style> => {
    const res = await fetchWithCredentials(`${API_BASE}/styles/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update style");
    return res.json();
  },
  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/styles/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const error = await res.json().catch(() => ({ message: "Failed to delete style" }));
      throw new Error(error.message);
    }
  },
  setDefault: async (id: string): Promise<Style> => {
    const res = await fetchWithCredentials(`${API_BASE}/styles/${id}/set-default`, {
      method: "POST",
    });
    if (!res.ok) throw new Error("Failed to set default style");
    return res.json();
  },
  getDefaultBeltSystem: async (styleId: string): Promise<BeltSystem> => {
    const res = await fetchWithCredentials(`${API_BASE}/styles/${styleId}/default-belt-system`);
    if (!res.ok) throw new Error("Failed to get default belt system");
    return res.json();
  },
};

// Student Styles (cross-training support)
export interface StudentStyle {
  id: string;
  studentId: string;
  styleId: string;
  beltSystemId: string | null;
  beltRankId: string | null;
  isPrimary: number;
  startedAt: string | null;
  notes: string | null;
  beltColor: string | null;
  beltName: string | null;
  stripeCount: number | null;
  lastPromotedAt: string | null;
}

export const studentStylesApi = {
  getByStudent: async (studentId: string): Promise<StudentStyle[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/styles`);
    if (!res.ok) throw new Error("Failed to fetch student styles");
    return res.json();
  },
  create: async (studentId: string, data: Partial<StudentStyle>): Promise<StudentStyle> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/styles`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to add style to student");
    return res.json();
  },
  update: async (studentId: string, styleRecordId: string, data: Partial<StudentStyle>): Promise<StudentStyle> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/styles/${styleRecordId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update student style");
    return res.json();
  },
  delete: async (studentId: string, styleRecordId: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/styles/${styleRecordId}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to remove style from student");
  },
  setPrimary: async (studentId: string, styleRecordId: string, styleId: string): Promise<StudentStyle> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/styles/${styleRecordId}/primary`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ styleId }),
    });
    if (!res.ok) throw new Error("Failed to set primary style");
    return res.json();
  },
};

// Student Instructors (cross-training instructor assignments)
export interface StudentInstructor {
  id: string;
  studentId: string;
  staffId: string;
  styleId: string | null;
  isPrimary: number;
  assignedAt: string | null;
  notes: string | null;
}

export const studentInstructorsApi = {
  getByStudent: async (studentId: string): Promise<StudentInstructor[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/instructors`);
    if (!res.ok) throw new Error("Failed to fetch student instructors");
    return res.json();
  },
  create: async (studentId: string, data: Partial<StudentInstructor>): Promise<StudentInstructor> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/instructors`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to add instructor to student");
    return res.json();
  },
  update: async (studentId: string, instructorRecordId: string, data: Partial<StudentInstructor>): Promise<StudentInstructor> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/instructors/${instructorRecordId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update student instructor");
    return res.json();
  },
  delete: async (studentId: string, instructorRecordId: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/instructors/${instructorRecordId}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to remove instructor from student");
  },
  setPrimary: async (studentId: string, instructorRecordId: string): Promise<StudentInstructor> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/instructors/${instructorRecordId}/primary`, {
      method: "POST",
    });
    if (!res.ok) throw new Error("Failed to set primary instructor");
    return res.json();
  },
};

// Belt Systems
export interface BeltSystem {
  id: string;
  styleId: string;
  name: string;
  isDefaultForStyle: number;
  isActive: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export const beltSystemsApi = {
  getAll: async (styleId?: string): Promise<BeltSystem[]> => {
    const params = styleId ? `?styleId=${styleId}` : '';
    const res = await fetchWithCredentials(`${API_BASE}/belt-systems${params}`);
    if (!res.ok) throw new Error("Failed to fetch belt systems");
    return res.json();
  },
  get: async (id: string): Promise<BeltSystem> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-systems/${id}`);
    if (!res.ok) throw new Error("Failed to fetch belt system");
    return res.json();
  },
  create: async (data: Omit<BeltSystem, 'id' | 'createdAt' | 'updatedAt'>): Promise<BeltSystem> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-systems`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create belt system");
    return res.json();
  },
  update: async (id: string, data: Partial<Omit<BeltSystem, 'id' | 'createdAt' | 'updatedAt'>>): Promise<BeltSystem> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-systems/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update belt system");
    return res.json();
  },
  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-systems/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const error = await res.json().catch(() => ({ message: "Failed to delete belt system" }));
      throw new Error(error.message);
    }
  },
  setDefault: async (id: string, styleId: string): Promise<BeltSystem> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-systems/${id}/set-default`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ styleId }),
    });
    if (!res.ok) throw new Error("Failed to set default belt system");
    return res.json();
  },
  getBeltRanks: async (beltSystemId: string): Promise<BeltRank[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-systems/${beltSystemId}/belt-ranks`);
    if (!res.ok) throw new Error("Failed to fetch belt ranks for system");
    return res.json();
  },
  createBeltRank: async (beltSystemId: string, data: Omit<BeltRank, 'id' | 'userId' | 'beltSystemId'>): Promise<BeltRank> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-systems/${beltSystemId}/belt-ranks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create belt rank");
    return res.json();
  },
  updateBeltRank: async (beltSystemId: string, id: string, data: Partial<Omit<BeltRank, 'id' | 'userId' | 'beltSystemId'>>): Promise<BeltRank> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-systems/${beltSystemId}/belt-ranks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update belt rank");
    return res.json();
  },
  deleteBeltRank: async (beltSystemId: string, id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-systems/${beltSystemId}/belt-ranks/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete belt rank");
  },
  reorderBeltRanks: async (beltSystemId: string, orderedIds: string[]): Promise<BeltRank[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/belt-systems/${beltSystemId}/belt-ranks/reorder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds }),
    });
    if (!res.ok) throw new Error("Failed to reorder belt ranks");
    return res.json();
  },
};

// Promotion History
export interface PromotionHistory {
  id: string;
  studentId: string;
  styleId: string | null;
  beltSystemId: string | null;
  fromBeltId: string | null;
  toBeltId: string;
  fromBeltName: string | null;
  toBeltName: string;
  promotedAt: string;
  promotedByUserId: string;
  promotedByName: string | null;
  promotionEventId: string | null;
  notes: string | null;
  rollbackOfHistoryId: string | null;
  isRolledBack: number;
}

export interface StudentPromotion {
  studentId: string;
  fromBeltId: string | null;
  toBeltId: string;
  fromBeltName: string | null;
  toBeltName: string;
  styleId?: string;
  beltSystemId?: string;
}

export const promotionsApi = {
  getHistory: async (studentId?: string, eventId?: string): Promise<PromotionHistory[]> => {
    const params = new URLSearchParams();
    if (studentId) params.append('studentId', studentId);
    if (eventId) params.append('eventId', eventId);
    const res = await fetchWithCredentials(`${API_BASE}/promotion-history?${params.toString()}`);
    if (!res.ok) throw new Error("Failed to fetch promotion history");
    return res.json();
  },
  getEvent: async (eventId: string): Promise<PromotionHistory[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/promotion-history/event/${eventId}`);
    if (!res.ok) throw new Error("Failed to fetch promotion event");
    return res.json();
  },
  bulkPromote: async (studentPromotions: StudentPromotion[], notes?: string): Promise<{ message: string; promotionEventId: string; promotions: PromotionHistory[] }> => {
    const res = await fetchWithCredentials(`${API_BASE}/promotions/bulk`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentPromotions, notes }),
    });
    if (!res.ok) throw new Error("Failed to process bulk promotions");
    return res.json();
  },
  rollback: async (historyId: string): Promise<PromotionHistory> => {
    const res = await fetchWithCredentials(`${API_BASE}/promotions/${historyId}/rollback`, {
      method: "POST",
    });
    if (!res.ok) {
      const error = await res.json().catch(() => ({ message: "Failed to rollback promotion" }));
      throw new Error(error.message);
    }
    return res.json();
  },
  rollbackBatch: async (eventId: string): Promise<{ message: string; rollbacks: PromotionHistory[] }> => {
    const res = await fetchWithCredentials(`${API_BASE}/promotions/event/${eventId}/rollback`, {
      method: "POST",
    });
    if (!res.ok) {
      const error = await res.json().catch(() => ({ message: "Failed to rollback promotion batch" }));
      throw new Error(error.message);
    }
    return res.json();
  },
  getNextBelt: async (studentId: string): Promise<{ nextBelt: BeltRank | null; message?: string }> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/next-belt`);
    if (!res.ok) throw new Error("Failed to get next belt");
    return res.json();
  },
};

// Role Labels (Owner Operating System)
export interface RoleLabel {
  id: string;
  userId: string;
  roleKey: string;
  displayName: string;
  updatedAt: string | null;
  updatedByUserId: string | null;
}

export const roleLabelsApi = {
  getAll: async (): Promise<RoleLabel[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/schools/me/role-labels`);
    if (!res.ok) throw new Error("Failed to fetch role labels");
    return res.json();
  },
  updateBulk: async (labels: Array<{ roleKey: string; displayName: string }>): Promise<RoleLabel[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/schools/me/role-labels`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ labels }),
    });
    if (!res.ok) throw new Error("Failed to update role labels");
    return res.json();
  },
  update: async (roleKey: string, displayName: string): Promise<RoleLabel[]> => {
    return roleLabelsApi.updateBulk([{ roleKey, displayName }]);
  },
};

// Leadership Members
export interface LeadershipMember {
  id: string;
  userId: string;
  memberType: string;
  staffMemberId: string | null;
  studentId: string | null;
  title: string | null;
  status: string;
  mentorStaffId: string | null;
  startDate: string | null;
  notes: string | null;
  sortOrder: number;
  isActive: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface StaffMember {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  role: string;
  status: string;
  locations: string[];
}

export interface LeadershipSummary {
  totalActive: number;
  staffCount: number;
  studentCount: number;
  levelsCount: number;
}

export interface LeadershipLevel {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  requirements: string | null;
  minMonths: number | null;
  colour: string | null;
  badgeLabel: string | null;
  sortOrder: number;
  isActive: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export const leadershipLevelsApi = {
  getAll: async (): Promise<LeadershipLevel[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/leadership/levels`);
    if (!res.ok) {
      if (res.status === 403) return [];
      throw new Error("Failed to fetch leadership levels");
    }
    return res.json();
  },
  create: async (data: { name: string; description?: string; requirements?: string; minMonths?: number; colour?: string; badgeLabel?: string }): Promise<LeadershipLevel> => {
    const res = await fetchWithCredentials(`${API_BASE}/leadership/levels`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create leadership level");
    return res.json();
  },
  update: async (id: string, data: { name?: string; description?: string; requirements?: string; minMonths?: number; colour?: string; badgeLabel?: string }): Promise<LeadershipLevel> => {
    const res = await fetchWithCredentials(`${API_BASE}/leadership/levels/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update leadership level");
    return res.json();
  },
  archive: async (id: string): Promise<LeadershipLevel> => {
    const res = await fetchWithCredentials(`${API_BASE}/leadership/levels/${id}/archive`, {
      method: "POST",
    });
    if (!res.ok) throw new Error("Failed to archive leadership level");
    return res.json();
  },
  reorder: async (orderedIds: string[]): Promise<LeadershipLevel[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/leadership/levels/reorder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds }),
    });
    if (!res.ok) throw new Error("Failed to reorder leadership levels");
    return res.json();
  },
};

export const leadershipMembersApi = {
  getAll: async (): Promise<LeadershipMember[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/leadership/members`);
    if (!res.ok) {
      if (res.status === 403) return [];
      throw new Error("Failed to fetch leadership members");
    }
    return res.json();
  },
  create: async (data: { staffMemberId: string; title?: string; mentorStaffId?: string; notes?: string }): Promise<LeadershipMember> => {
    const res = await fetchWithCredentials(`${API_BASE}/leadership/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const error = await res.json().catch(() => ({ message: "Failed to create leadership member" }));
      throw new Error(error.message);
    }
    return res.json();
  },
  updateMentor: async (id: string, mentorStaffId: string | null): Promise<LeadershipMember> => {
    const res = await fetchWithCredentials(`${API_BASE}/leadership/members/${id}/mentor`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mentorStaffId }),
    });
    if (!res.ok) throw new Error("Failed to update mentor");
    return res.json();
  },
  archive: async (id: string): Promise<LeadershipMember> => {
    const res = await fetchWithCredentials(`${API_BASE}/leadership/members/${id}/archive`, {
      method: "POST",
    });
    if (!res.ok) throw new Error("Failed to archive leadership member");
    return res.json();
  },
};

export const leadershipApi = {
  getSummary: async (): Promise<LeadershipSummary | null> => {
    const res = await fetchWithCredentials(`${API_BASE}/leadership/summary`);
    if (!res.ok) {
      if (res.status === 403) return null; // Feature disabled
      throw new Error("Failed to fetch leadership summary");
    }
    return res.json();
  },
  getStudentLeadership: async (studentId: string): Promise<LeadershipMember | null> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/leadership`);
    if (!res.ok) throw new Error("Failed to fetch leadership status");
    return res.json();
  },
  enableLeadership: async (studentId: string, data: {
    leadershipLevelId?: string;
    mentorStaffId?: string;
    startDate?: string;
    notes?: string;
  }): Promise<LeadershipMember> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/leadership/enable`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const error = await res.json().catch(() => ({ message: "Failed to enable leadership" }));
      throw new Error(error.message);
    }
    return res.json();
  },
  disableLeadership: async (studentId: string): Promise<LeadershipMember> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/leadership/disable`, {
      method: "POST",
    });
    if (!res.ok) {
      const error = await res.json().catch(() => ({ message: "Failed to disable leadership" }));
      throw new Error(error.message);
    }
    return res.json();
  },
};

export const staffApi = {
  getAll: async (): Promise<StaffMember[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/staff`);
    if (!res.ok) throw new Error("Failed to fetch staff members");
    return res.json();
  },
};

// Training Items (Content Library)
export interface TrainingItem {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  contentType: string;
  contentUrl: string | null;
  contentText: string | null;
  isActive: number;
  createdAt: string | null;
  updatedAt: string | null;
  createdByUserId: string | null;
}

export interface TrainingAssignment {
  id: string;
  userId: string;
  studentId: string;
  trainingItemId: string | null;
  customTitle: string | null;
  customMessage: string | null;
  dueDate: string | null;
  status: string;
  assignedAt: string | null;
  assignedByUserId: string | null;
  viewedAt: string | null;
  completedAt: string | null;
}

export const trainingItemsApi = {
  getAll: async (includeArchived: boolean = false): Promise<TrainingItem[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/training-items${includeArchived ? '?includeArchived=true' : ''}`);
    if (!res.ok) throw new Error("Failed to fetch training items");
    return res.json();
  },
};

export const trainingAssignmentsApi = {
  getForStudent: async (studentId: string): Promise<TrainingAssignment[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/training`);
    if (!res.ok) throw new Error("Failed to fetch training assignments");
    return res.json();
  },
  assign: async (studentId: string, data: {
    trainingItemId?: string;
    customTitle?: string;
    customMessage?: string;
    dueDate?: string;
  }): Promise<TrainingAssignment> => {
    const res = await fetchWithCredentials(`${API_BASE}/students/${studentId}/training/assign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const error = await res.json().catch(() => ({ message: "Failed to assign training" }));
      throw new Error(error.message);
    }
    return res.json();
  },
};

// Extended assignment type with training item details for student inbox
export interface TrainingAssignmentWithItem extends TrainingAssignment {
  trainingItem?: TrainingItem | null;
}

// Student self-access endpoints
export const myTrainingApi = {
  getAll: async (): Promise<TrainingAssignmentWithItem[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/me/training`);
    if (!res.ok) {
      const error = await res.json().catch(() => ({ message: "Failed to fetch training" }));
      throw new Error(error.message);
    }
    return res.json();
  },
  markViewed: async (assignmentId: string): Promise<TrainingAssignment> => {
    const res = await fetchWithCredentials(`${API_BASE}/me/training/${assignmentId}/viewed`, {
      method: "POST",
    });
    if (!res.ok) {
      const error = await res.json().catch(() => ({ message: "Failed to mark as viewed" }));
      throw new Error(error.message);
    }
    return res.json();
  },
  markCompleted: async (assignmentId: string): Promise<TrainingAssignment> => {
    const res = await fetchWithCredentials(`${API_BASE}/me/training/${assignmentId}/completed`, {
      method: "POST",
    });
    if (!res.ok) {
      const error = await res.json().catch(() => ({ message: "Failed to mark as completed" }));
      throw new Error(error.message);
    }
    return res.json();
  },
};

// Leadership Documents
export interface LeadershipDocument {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  fileType: string;
  fileName: string;
  filePath: string;
  fileSize: number | null;
  mimeType: string | null;
  levelId: string | null;
  accessLevel: string;
  isActive: number;
  createdAt: string | null;
  updatedAt: string | null;
  uploadedByUserId: string | null;
}

export const leadershipDocumentsApi = {
  getAll: async (levelId?: string): Promise<LeadershipDocument[]> => {
    const url = levelId 
      ? `${API_BASE}/leadership-documents?levelId=${levelId}` 
      : `${API_BASE}/leadership-documents`;
    const res = await fetchWithCredentials(url);
    if (!res.ok) throw new Error("Failed to fetch leadership documents");
    return res.json();
  },

  get: async (id: string): Promise<LeadershipDocument> => {
    const res = await fetchWithCredentials(`${API_BASE}/leadership-documents/${id}`);
    if (!res.ok) throw new Error("Failed to fetch document");
    return res.json();
  },

  requestUploadUrl: async (data: { fileName: string; contentType: string; fileSize?: number }): Promise<{
    uploadURL: string;
    objectPath: string;
    metadata: { fileName: string; contentType: string; fileSize?: number };
  }> => {
    const res = await fetchWithCredentials(`${API_BASE}/leadership-documents/upload-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to get upload URL");
    return res.json();
  },

  create: async (data: {
    title: string;
    description?: string;
    fileType: string;
    fileName: string;
    filePath: string;
    fileSize?: number;
    mimeType?: string;
    levelId?: string;
    accessLevel?: string;
  }): Promise<LeadershipDocument> => {
    const res = await fetchWithCredentials(`${API_BASE}/leadership-documents`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const error = await res.json().catch(() => ({ message: "Failed to create document" }));
      throw new Error(error.message);
    }
    return res.json();
  },

  update: async (id: string, data: Partial<Omit<LeadershipDocument, 'id' | 'userId' | 'createdAt'>>): Promise<LeadershipDocument> => {
    const res = await fetchWithCredentials(`${API_BASE}/leadership-documents/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update document");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/leadership-documents/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete document");
  },

  getDownloadUrl: (id: string): string => {
    return `${API_BASE}/leadership-documents/${id}/download`;
  },
};

// ========== Finance Module ==========

export interface FinanceCategory {
  id: string;
  userId: string;
  type: string;
  name: string;
  isDefault: number;
  isArchived: number;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface FinanceTransaction {
  id: string;
  userId: string;
  locationId?: string | null;
  type: string;
  categoryId: string;
  date: string;
  amountCents: number;
  description: string;
  vendor?: string | null;
  notes?: string | null;
  isRecurringInstance: number;
  recurringRuleId?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface FinanceRecurringRule {
  id: string;
  userId: string;
  locationId?: string | null;
  type: string;
  categoryId: string;
  amountCents: number;
  description: string;
  vendor?: string | null;
  notes?: string | null;
  frequency: string;
  dayOfMonth?: number | null;
  dayOfWeek?: number | null;
  startDate: string;
  endDate?: string | null;
  nextRunDate: string;
  isActive: number;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface FinanceDashboard {
  totalIncome: number;
  totalExpenses: number;
  netProfit: number;
  transactionCount: number;
  categoryBreakdown: Record<string, { type: string; total: number }>;
  period: { startDate: string; endDate: string };
}

export const financeCategoriesApi = {
  getAll: async (): Promise<FinanceCategory[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/finance/categories`);
    if (!res.ok) throw new Error("Failed to fetch finance categories");
    return res.json();
  },
  create: async (data: { type: string; name: string }): Promise<FinanceCategory> => {
    const res = await fetchWithCredentials(`${API_BASE}/finance/categories`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create finance category");
    return res.json();
  },
  update: async (id: string, data: Partial<{ name: string; type: string }>): Promise<FinanceCategory> => {
    const res = await fetchWithCredentials(`${API_BASE}/finance/categories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update finance category");
    return res.json();
  },
  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/finance/categories/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete finance category");
  },
};

export const financeTransactionsApi = {
  getAll: async (filters?: { type?: string; categoryId?: string; locationId?: string; startDate?: string; endDate?: string }): Promise<FinanceTransaction[]> => {
    const params = new URLSearchParams();
    if (filters?.type) params.set("type", filters.type);
    if (filters?.categoryId) params.set("categoryId", filters.categoryId);
    if (filters?.locationId) params.set("locationId", filters.locationId);
    if (filters?.startDate) params.set("startDate", filters.startDate);
    if (filters?.endDate) params.set("endDate", filters.endDate);
    const query = params.toString();
    const res = await fetchWithCredentials(`${API_BASE}/finance/transactions${query ? `?${query}` : ""}`);
    if (!res.ok) throw new Error("Failed to fetch transactions");
    return res.json();
  },
  create: async (data: Omit<FinanceTransaction, "id" | "userId" | "createdAt" | "updatedAt">): Promise<FinanceTransaction> => {
    const res = await fetchWithCredentials(`${API_BASE}/finance/transactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create transaction");
    return res.json();
  },
  update: async (id: string, data: Partial<Omit<FinanceTransaction, "id" | "userId" | "createdAt" | "updatedAt">>): Promise<FinanceTransaction> => {
    const res = await fetchWithCredentials(`${API_BASE}/finance/transactions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update transaction");
    return res.json();
  },
  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/finance/transactions/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete transaction");
  },
};

export const financeRecurringApi = {
  getAll: async (): Promise<FinanceRecurringRule[]> => {
    const res = await fetchWithCredentials(`${API_BASE}/finance/recurring`);
    if (!res.ok) throw new Error("Failed to fetch recurring rules");
    return res.json();
  },
  create: async (data: Omit<FinanceRecurringRule, "id" | "userId" | "createdAt" | "updatedAt">): Promise<FinanceRecurringRule> => {
    const res = await fetchWithCredentials(`${API_BASE}/finance/recurring`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to create recurring rule");
    return res.json();
  },
  update: async (id: string, data: Partial<Omit<FinanceRecurringRule, "id" | "userId" | "createdAt" | "updatedAt">>): Promise<FinanceRecurringRule> => {
    const res = await fetchWithCredentials(`${API_BASE}/finance/recurring/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update recurring rule");
    return res.json();
  },
  delete: async (id: string): Promise<void> => {
    const res = await fetchWithCredentials(`${API_BASE}/finance/recurring/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete recurring rule");
  },
};

export const financeDashboardApi = {
  getSummary: async (filters?: { startDate?: string; endDate?: string; locationId?: string }): Promise<FinanceDashboard> => {
    const params = new URLSearchParams();
    if (filters?.startDate) params.set("startDate", filters.startDate);
    if (filters?.endDate) params.set("endDate", filters.endDate);
    if (filters?.locationId) params.set("locationId", filters.locationId);
    const query = params.toString();
    const res = await fetchWithCredentials(`${API_BASE}/finance/dashboard${query ? `?${query}` : ""}`);
    if (!res.ok) throw new Error("Failed to fetch finance dashboard");
    return res.json();
  },
};

export type TaxSummary = {
  taxYear: string;
  period: { startDate: string; endDate: string };
  totalIncome: number;
  totalExpenses: number;
  netProfit: number;
  transactionCount: number;
  incomeByCategory: Record<string, number>;
  expensesByCategory: Record<string, number>;
  monthlyBreakdown: { month: string; label: string; income: number; expenses: number; net: number }[];
};

export const financeTaxApi = {
  getSummary: async (startDate: string, endDate: string): Promise<TaxSummary> => {
    const res = await fetchWithCredentials(`${API_BASE}/finance/tax-summary?startDate=${startDate}&endDate=${endDate}`);
    if (!res.ok) throw new Error("Failed to fetch tax summary");
    return res.json();
  },
  exportCsv: (filters?: { startDate?: string; endDate?: string; locationId?: string }) => {
    const params = new URLSearchParams();
    if (filters?.startDate) params.set("startDate", filters.startDate);
    if (filters?.endDate) params.set("endDate", filters.endDate);
    if (filters?.locationId) params.set("locationId", filters.locationId);
    const query = params.toString();
    window.open(`${API_BASE}/finance/export-csv${query ? `?${query}` : ""}`, "_blank");
  },
};

export const financeGoCardlessApi = {
  sync: async (filters?: { startDate?: string; endDate?: string }): Promise<{ message: string; synced: number; skipped: number; total: number }> => {
    const res = await fetchWithCredentials(`${API_BASE}/finance/gocardless-sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(filters || {}),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: "Failed to sync GoCardless payments" }));
      throw new Error(err.message);
    }
    return res.json();
  },
};

export const financeStripeApi = {
  sync: async (filters?: { startDate?: string; endDate?: string }): Promise<{ message: string; synced: number; skipped: number; total: number }> => {
    const res = await fetchWithCredentials(`${API_BASE}/finance/stripe-sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(filters || {}),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: "Failed to sync Stripe payments" }));
      throw new Error(err.message);
    }
    return res.json();
  },
};

export const financeSumUpApi = {
  sync: async (filters?: { startDate?: string; endDate?: string }): Promise<{ message: string; synced: number; skipped: number; total: number }> => {
    const res = await fetchWithCredentials(`${API_BASE}/finance/sumup-sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(filters || {}),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: "Failed to sync SumUp payments" }));
      throw new Error(err.message);
    }
    return res.json();
  },
};
