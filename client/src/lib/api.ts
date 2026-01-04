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
}

export interface Location {
  id: string;
  name: string;
  address?: string | null;
  country?: string | null;
  logo?: string | null;
  email?: string | null;
  phone?: string | null;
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

// Programmes
export interface Programme {
  id: string;
  name: string;
  description?: string | null;
  billingType: string;
  amount: number;
  currency: string;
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
