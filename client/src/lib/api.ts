// API Client for Budo Attendance Backend

export interface Student {
  id: string;
  firstName: string;
  lastName: string;
  enrollmentNumber: string;
  role: string;
  rank: string;
  beltColor: string;
  beltStripe?: string;
  status: "active" | "inactive" | "suspended";
  joinDate: string;
  email: string;
  country: string;
  school: string;
  attendanceRate: number;
  lastAttendance: string;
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
  status: "present" | "absent" | "late" | "excused";
  instructor: string;
}

export interface Location {
  id: string;
  name: string;
  address?: string;
  country?: string;
  schedule?: LocationSchedule[];
  logo?: string;
}

export interface LocationSchedule {
  day: string;
  time: string;
  activity: string;
}

const API_BASE = "/api";

// Students API
export const studentsApi = {
  getAll: async (): Promise<Student[]> => {
    const res = await fetch(`${API_BASE}/students`);
    if (!res.ok) throw new Error("Failed to fetch students");
    return res.json();
  },

  getById: async (id: string): Promise<Student> => {
    const res = await fetch(`${API_BASE}/students/${id}`);
    if (!res.ok) throw new Error("Failed to fetch student");
    return res.json();
  },

  create: async (student: Omit<Student, "id">): Promise<Student> => {
    const res = await fetch(`${API_BASE}/students`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(student),
    });
    if (!res.ok) throw new Error("Failed to create student");
    return res.json();
  },

  update: async (id: string, data: Partial<Student>): Promise<Student> => {
    const res = await fetch(`${API_BASE}/students/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update student");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetch(`${API_BASE}/students/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete student");
  },
};

// Classes API
export const classesApi = {
  getAll: async (): Promise<ClassSession[]> => {
    const res = await fetch(`${API_BASE}/classes`);
    if (!res.ok) throw new Error("Failed to fetch classes");
    return res.json();
  },

  getById: async (id: string): Promise<ClassSession> => {
    const res = await fetch(`${API_BASE}/classes/${id}`);
    if (!res.ok) throw new Error("Failed to fetch class");
    return res.json();
  },

  create: async (cls: Omit<ClassSession, "id" | "studentIds" | "enrolled">): Promise<ClassSession> => {
    const res = await fetch(`${API_BASE}/classes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cls),
    });
    if (!res.ok) throw new Error("Failed to create class");
    return res.json();
  },

  update: async (id: string, data: Partial<ClassSession>): Promise<ClassSession> => {
    const res = await fetch(`${API_BASE}/classes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update class");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetch(`${API_BASE}/classes/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete class");
  },

  enroll: async (classId: string, studentId: string): Promise<void> => {
    const res = await fetch(`${API_BASE}/classes/${classId}/enroll/${studentId}`, {
      method: "POST",
    });
    if (!res.ok) throw new Error("Failed to enroll student");
  },

  unenroll: async (classId: string, studentId: string): Promise<void> => {
    const res = await fetch(`${API_BASE}/classes/${classId}/enroll/${studentId}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to unenroll student");
  },
};

// Attendance API
export const attendanceApi = {
  getAll: async (): Promise<AttendanceRecord[]> => {
    const res = await fetch(`${API_BASE}/attendance`);
    if (!res.ok) throw new Error("Failed to fetch attendance");
    return res.json();
  },

  getByStudent: async (studentId: string): Promise<AttendanceRecord[]> => {
    const res = await fetch(`${API_BASE}/attendance/student/${studentId}`);
    if (!res.ok) throw new Error("Failed to fetch student attendance");
    return res.json();
  },

  getByClass: async (classId: string, date: string): Promise<AttendanceRecord[]> => {
    const res = await fetch(`${API_BASE}/attendance/class/${classId}/${date}`);
    if (!res.ok) throw new Error("Failed to fetch class attendance");
    return res.json();
  },

  create: async (record: Omit<AttendanceRecord, "id">): Promise<AttendanceRecord> => {
    const res = await fetch(`${API_BASE}/attendance`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(record),
    });
    if (!res.ok) throw new Error("Failed to create attendance record");
    return res.json();
  },

  createBatch: async (records: Omit<AttendanceRecord, "id">[]): Promise<AttendanceRecord[]> => {
    const res = await fetch(`${API_BASE}/attendance/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ records }),
    });
    if (!res.ok) throw new Error("Failed to create attendance records");
    return res.json();
  },
};

// Locations API
export const locationsApi = {
  getAll: async (): Promise<Location[]> => {
    const res = await fetch(`${API_BASE}/locations`);
    if (!res.ok) throw new Error("Failed to fetch locations");
    return res.json();
  },

  getById: async (id: string): Promise<Location> => {
    const res = await fetch(`${API_BASE}/locations/${id}`);
    if (!res.ok) throw new Error("Failed to fetch location");
    return res.json();
  },

  create: async (location: Omit<Location, "id" | "schedule">): Promise<Location> => {
    const res = await fetch(`${API_BASE}/locations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(location),
    });
    if (!res.ok) throw new Error("Failed to create location");
    return res.json();
  },

  update: async (id: string, data: Partial<Location>): Promise<Location> => {
    const res = await fetch(`${API_BASE}/locations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update location");
    return res.json();
  },

  delete: async (id: string): Promise<void> => {
    const res = await fetch(`${API_BASE}/locations/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to delete location");
  },
};

// Users API
export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  role: string;
  status: "active" | "inactive";
  createdAt?: string;
}

export const usersApi = {
  getAll: async (): Promise<User[]> => {
    const res = await fetch(`${API_BASE}/users`);
    if (!res.ok) throw new Error("Failed to fetch users");
    return res.json();
  },

  getPermissions: async (userId: string): Promise<Record<string, boolean>> => {
    const res = await fetch(`${API_BASE}/users/${userId}/permissions`);
    if (!res.ok) throw new Error("Failed to fetch user permissions");
    const data = await res.json();
    return data.permissions;
  },
};
