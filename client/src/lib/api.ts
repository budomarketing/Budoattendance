// API Client for Budo Attendance (Mock Implementation with LocalStorage)
import { 
  MOCK_STUDENTS, 
  MOCK_CLASSES, 
  MOCK_LOCATIONS, 
  MOCK_ATTENDANCE,
  type Student,
  type ClassSession,
  type Location,
  type AttendanceRecord,
  type LocationSchedule
} from "./mock-data";

// Re-export types
export type { Student, ClassSession, Location, AttendanceRecord, LocationSchedule };

// Helper for local storage delay simulation
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Generic Local Storage Helper
class Storage<T extends { id: string }> {
  private key: string;
  private initialData: T[];

  constructor(key: string, initialData: T[]) {
    this.key = `budo_${key}`;
    this.initialData = initialData;
  }

  getItems(): T[] {
    try {
      const item = localStorage.getItem(this.key);
      if (!item) {
        localStorage.setItem(this.key, JSON.stringify(this.initialData));
        return this.initialData;
      }
      return JSON.parse(item);
    } catch (e) {
      console.error(`Error reading ${this.key}`, e);
      return this.initialData;
    }
  }

  saveItems(items: T[]) {
    localStorage.setItem(this.key, JSON.stringify(items));
  }

  getAll(): T[] {
    return this.getItems();
  }

  getById(id: string): T | undefined {
    return this.getItems().find(i => i.id === id);
  }

  create(item: Omit<T, "id">): T {
    const items = this.getItems();
    const newItem = { ...item, id: Math.random().toString(36).substr(2, 9) } as T;
    items.push(newItem);
    this.saveItems(items);
    return newItem;
  }

  update(id: string, data: Partial<T>): T {
    const items = this.getItems();
    const index = items.findIndex(i => i.id === id);
    if (index === -1) throw new Error("Item not found");
    
    items[index] = { ...items[index], ...data };
    this.saveItems(items);
    return items[index];
  }

  delete(id: string): void {
    const items = this.getItems();
    const newItems = items.filter(i => i.id !== id);
    this.saveItems(newItems);
  }
}

// Initialize Stores
const studentStore = new Storage<Student>("students", MOCK_STUDENTS);
const classStore = new Storage<ClassSession>("classes", MOCK_CLASSES);
const locationStore = new Storage<Location>("locations", MOCK_LOCATIONS);
const attendanceStore = new Storage<AttendanceRecord>("attendance", MOCK_ATTENDANCE);

// Students API
export const studentsApi = {
  getAll: async (): Promise<Student[]> => {
    await delay(300);
    return studentStore.getAll();
  },

  getById: async (id: string): Promise<Student> => {
    await delay(200);
    const item = studentStore.getById(id);
    if (!item) throw new Error("Student not found");
    return item;
  },

  create: async (student: Omit<Student, "id">): Promise<Student> => {
    await delay(400);
    return studentStore.create(student);
  },

  update: async (id: string, data: Partial<Student>): Promise<Student> => {
    await delay(300);
    return studentStore.update(id, data);
  },

  delete: async (id: string): Promise<void> => {
    await delay(300);
    studentStore.delete(id);
  }
};

// Classes API
export const classesApi = {
  getAll: async (): Promise<ClassSession[]> => {
    await delay(300);
    return classStore.getAll();
  },

  getById: async (id: string): Promise<ClassSession> => {
    await delay(200);
    const item = classStore.getById(id);
    if (!item) throw new Error("Class not found");
    return item;
  },

  create: async (cls: Omit<ClassSession, "id" | "studentIds" | "enrolled">): Promise<ClassSession> => {
    await delay(400);
    const newClass = classStore.create({ ...cls, studentIds: [], enrolled: 0 } as any);
    return newClass;
  },

  update: async (id: string, data: Partial<ClassSession>): Promise<ClassSession> => {
    await delay(300);
    return classStore.update(id, data);
  },

  delete: async (id: string): Promise<void> => {
    await delay(300);
    classStore.delete(id);
  },

  enroll: async (classId: string, studentId: string): Promise<void> => {
    await delay(300);
    const cls = classStore.getById(classId);
    if (!cls) throw new Error("Class not found");
    
    if (!cls.studentIds.includes(studentId)) {
      const updated = {
        ...cls,
        studentIds: [...cls.studentIds, studentId],
        enrolled: cls.enrolled + 1
      };
      classStore.update(classId, updated);
    }
  },

  unenroll: async (classId: string, studentId: string): Promise<void> => {
    await delay(300);
    const cls = classStore.getById(classId);
    if (!cls) throw new Error("Class not found");
    
    if (cls.studentIds.includes(studentId)) {
      const updated = {
        ...cls,
        studentIds: cls.studentIds.filter(id => id !== studentId),
        enrolled: Math.max(0, cls.enrolled - 1)
      };
      classStore.update(classId, updated);
    }
  }
};

// Attendance API
export const attendanceApi = {
  getAll: async (): Promise<AttendanceRecord[]> => {
    await delay(300);
    return attendanceStore.getAll();
  },

  getByStudent: async (studentId: string): Promise<AttendanceRecord[]> => {
    await delay(300);
    return attendanceStore.getAll().filter(r => r.studentId === studentId);
  },

  getByClass: async (classId: string, date: string): Promise<AttendanceRecord[]> => {
    await delay(300);
    return attendanceStore.getAll().filter(r => r.classId === classId && r.date === date);
  },

  create: async (record: Omit<AttendanceRecord, "id">): Promise<AttendanceRecord> => {
    await delay(300);
    // Update student's last attendance
    try {
      const student = studentStore.getById(record.studentId);
      if (student) {
        studentStore.update(student.id, { lastAttendance: record.date });
      }
    } catch (e) {
      console.warn("Could not update student last attendance", e);
    }
    return attendanceStore.create(record);
  },

  createBatch: async (records: Omit<AttendanceRecord, "id">[]): Promise<AttendanceRecord[]> => {
    await delay(500);
    const created = records.map(r => attendanceStore.create(r));
    
    // Update students' last attendance
    records.forEach(r => {
      try {
        const student = studentStore.getById(r.studentId);
        if (student) {
          // Only update if this date is newer than existing (simple string comparison works for ISO dates)
          if (!student.lastAttendance || r.date > student.lastAttendance) {
            studentStore.update(student.id, { lastAttendance: r.date });
          }
        }
      } catch (e) {
        console.warn("Could not update student last attendance", e);
      }
    });
    
    return created;
  }
};

// Locations API
export const locationsApi = {
  getAll: async (): Promise<Location[]> => {
    await delay(300);
    return locationStore.getAll();
  },

  getById: async (id: string): Promise<Location> => {
    await delay(200);
    const item = locationStore.getById(id);
    if (!item) throw new Error("Location not found");
    return item;
  },

  create: async (location: Omit<Location, "id" | "schedule">): Promise<Location> => {
    await delay(400);
    return locationStore.create({ ...location, schedule: [] } as any);
  },

  update: async (id: string, data: Partial<Location>): Promise<Location> => {
    await delay(300);
    return locationStore.update(id, data);
  },

  delete: async (id: string): Promise<void> => {
    await delay(300);
    locationStore.delete(id);
  }
};
