import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { 
  Student,
  ClassSession,
  Location,
  AttendanceRecord,
  BeltRank,
  studentsApi,
  classesApi,
  locationsApi,
  attendanceApi,
  beltRanksApi
} from "@/lib/api";
import { queueAttendance, syncPendingAttendance, getPendingCount, isOnline } from "@/lib/offline-queue";

export interface SchoolProfile {
  id?: string;
  schoolName: string;
  contactEmail: string;
  currency: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  sidebarStyle?: string;
  logoUrl?: string | null;
}

export interface BrandingPreview {
  primaryColor?: string;
  accentColor?: string;
  sidebarStyle?: string;
  logoUrl?: string | null;
  schoolName?: string;
}

export interface ExternalLink {
  id: string;
  name: string;
  url: string;
  icon: string | null;
  sortOrder: number | null;
}

interface StoreContextType {
  students: Student[];
  classes: ClassSession[];
  locations: Location[];
  attendance: AttendanceRecord[];
  beltRanks: BeltRank[];
  schoolProfile: SchoolProfile;
  externalLinks: ExternalLink[];
  loading: boolean;
  
  refreshStudents: () => Promise<void>;
  refreshClasses: () => Promise<void>;
  refreshLocations: () => Promise<void>;
  refreshAttendance: () => Promise<void>;
  refreshBeltRanks: () => Promise<void>;
  refreshSchoolProfile: () => Promise<void>;
  refreshExternalLinks: () => Promise<void>;
  
  addStudent: (student: Omit<Student, "id">) => Promise<Student>;
  updateStudent: (student: Student) => Promise<void>;
  deleteStudent: (id: string) => Promise<void>;
  
  addClass: (classSession: Omit<ClassSession, "id" | "studentIds" | "enrolled">) => Promise<void>;
  updateClass: (classSession: ClassSession) => Promise<void>;
  deleteClass: (id: string) => Promise<void>;
  enrollStudent: (classId: string, studentId: string) => Promise<void>;
  unenrollStudent: (classId: string, studentId: string) => Promise<void>;
  
  addLocation: (location: Omit<Location, "id">) => Promise<void>;
  updateLocation: (location: Location) => Promise<void>;
  deleteLocation: (id: string) => Promise<void>;
  
  markAttendance: (records: Omit<AttendanceRecord, "id">[]) => Promise<void>;
  pendingOfflineCount: number;
  online: boolean;
  syncOfflineAttendance: () => Promise<{ synced: number; failed: number }>;
  brandingPreview: BrandingPreview | null;
  setBrandingPreview: (preview: BrandingPreview | null) => void;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassSession[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [beltRanks, setBeltRanks] = useState<BeltRank[]>([]);
  const [schoolProfile, setSchoolProfile] = useState<SchoolProfile>({ schoolName: "", contactEmail: "", currency: "USD" });
  const [externalLinks, setExternalLinks] = useState<ExternalLink[]>([]);
  const [pendingOfflineCount, setPendingOfflineCount] = useState(0);
  const [online, setOnline] = useState(isOnline());
  const [loading, setLoading] = useState(true);
  const [brandingPreview, setBrandingPreview] = useState<BrandingPreview | null>(null);

  // Load all data on mount
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const [studentsData, classesData, locationsData, attendanceData, beltRanksData, profileData, linksData] = await Promise.all([
          studentsApi.getAll(),
          classesApi.getAll(),
          locationsApi.getAll(),
          attendanceApi.getAll(),
          beltRanksApi.getAll().catch(() => []),
          fetch('/api/school-profile').then(r => r.json()).catch(() => ({ schoolName: "", contactEmail: "", currency: "USD" })),
          fetch('/api/external-links').then(r => r.json()).catch(() => []),
        ]);
        
        setStudents(studentsData);
        setClasses(classesData);
        setLocations(locationsData);
        setAttendance(attendanceData);
        setBeltRanks(beltRanksData);
        setSchoolProfile(profileData);
        setExternalLinks(linksData);
      } catch (error) {
        console.error("Error loading data:", error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  const refreshPendingCount = useCallback(async () => {
    try {
      const count = await getPendingCount();
      setPendingOfflineCount(count);
    } catch {}
  }, []);

  useEffect(() => {
    refreshPendingCount();
  }, [refreshPendingCount]);

  useEffect(() => {
    const goOnline = async () => {
      setOnline(true);
      const pending = await getPendingCount();
      if (pending > 0) {
        const result = await syncPendingAttendance();
        if (result.synced > 0) {
          await refreshAttendance();
          await refreshStudents();
        }
        await refreshPendingCount();
      }
    };
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const syncOfflineAttendance = useCallback(async () => {
    const result = await syncPendingAttendance();
    if (result.synced > 0) {
      await refreshAttendance();
      await refreshStudents();
    }
    await refreshPendingCount();
    return result;
  }, []);

  // Refresh functions
  const refreshStudents = async () => {
    try {
      const data = await studentsApi.getAll();
      setStudents(data);
    } catch (error) {
      console.error("Error refreshing students:", error);
    }
  };

  const refreshClasses = async () => {
    try {
      const data = await classesApi.getAll();
      setClasses(data);
    } catch (error) {
      console.error("Error refreshing classes:", error);
    }
  };

  const refreshLocations = async () => {
    try {
      const data = await locationsApi.getAll();
      setLocations(data);
    } catch (error) {
      console.error("Error refreshing locations:", error);
    }
  };

  const refreshAttendance = async () => {
    try {
      const data = await attendanceApi.getAll();
      setAttendance(data);
    } catch (error) {
      console.error("Error refreshing attendance:", error);
    }
  };

  const refreshBeltRanks = async () => {
    try {
      const data = await beltRanksApi.getAll();
      setBeltRanks(data);
    } catch (error) {
      console.error("Error refreshing belt ranks:", error);
    }
  };

  const refreshSchoolProfile = async () => {
    try {
      const data = await fetch('/api/school-profile').then(r => r.json());
      setSchoolProfile(data);
    } catch (error) {
      console.error("Error refreshing school profile:", error);
    }
  };

  const refreshExternalLinks = async () => {
    try {
      const data = await fetch('/api/external-links').then(r => r.json());
      setExternalLinks(data);
    } catch (error) {
      console.error("Error refreshing external links:", error);
    }
  };

  // Student actions
  const addStudent = async (student: Omit<Student, "id">): Promise<Student> => {
    try {
      const created = await studentsApi.create(student);
      await refreshStudents();
      return created;
    } catch (error) {
      console.error("Error adding student:", error);
      throw error;
    }
  };

  const updateStudent = async (updatedStudent: Student) => {
    try {
      await studentsApi.update(updatedStudent.id, updatedStudent);
      await refreshStudents();
    } catch (error) {
      console.error("Error updating student:", error);
      throw error;
    }
  };

  const deleteStudent = async (id: string) => {
    try {
      await studentsApi.delete(id);
      await refreshStudents();
    } catch (error) {
      console.error("Error deleting student:", error);
      throw error;
    }
  };

  // Class actions
  const addClass = async (classSession: Omit<ClassSession, "id" | "studentIds" | "enrolled">) => {
    try {
      await classesApi.create(classSession);
      await refreshClasses();
    } catch (error) {
      console.error("Error adding class:", error);
      throw error;
    }
  };

  const updateClass = async (updatedClass: ClassSession) => {
    try {
      await classesApi.update(updatedClass.id, updatedClass);
      await refreshClasses();
    } catch (error) {
      console.error("Error updating class:", error);
      throw error;
    }
  };

  const deleteClass = async (id: string) => {
    try {
      await classesApi.delete(id);
      await refreshClasses();
    } catch (error) {
      console.error("Error deleting class:", error);
      throw error;
    }
  };

  const enrollStudent = async (classId: string, studentId: string) => {
    try {
      await classesApi.enroll(classId, studentId);
      await refreshClasses();
    } catch (error) {
      console.error("Error enrolling student:", error);
      throw error;
    }
  };

  const unenrollStudent = async (classId: string, studentId: string) => {
    try {
      await classesApi.unenroll(classId, studentId);
      await refreshClasses();
    } catch (error) {
      console.error("Error unenrolling student:", error);
      throw error;
    }
  };

  // Location actions
  const addLocation = async (location: Omit<Location, "id">) => {
    try {
      await locationsApi.create(location);
      await refreshLocations();
    } catch (error) {
      console.error("Error adding location:", error);
      throw error;
    }
  };

  const updateLocation = async (updatedLocation: Location) => {
    try {
      const { id, ...data } = updatedLocation;
      await locationsApi.update(id, data);
      await refreshLocations();
    } catch (error) {
      console.error("Error updating location:", error);
      throw error;
    }
  };

  const deleteLocation = async (id: string) => {
    try {
      await locationsApi.delete(id);
      await refreshLocations();
    } catch (error) {
      console.error("Error deleting location:", error);
      throw error;
    }
  };

  // Attendance actions
  const markAttendance = async (records: Omit<AttendanceRecord, "id">[]) => {
    if (!navigator.onLine) {
      await queueAttendance(records);
      await refreshPendingCount();
      return;
    }
    try {
      await attendanceApi.createBatch(records);
      await refreshAttendance();
      await refreshStudents();
    } catch (error) {
      await queueAttendance(records);
      await refreshPendingCount();
      console.error("Error marking attendance, queued offline:", error);
      throw new Error("QUEUED_OFFLINE");
    }
  };

  const value: StoreContextType = {
    students,
    classes,
    locations,
    attendance,
    beltRanks,
    schoolProfile,
    externalLinks,
    loading,
    refreshStudents,
    refreshClasses,
    refreshLocations,
    refreshAttendance,
    refreshBeltRanks,
    refreshSchoolProfile,
    refreshExternalLinks,
    addStudent,
    updateStudent,
    deleteStudent,
    addClass,
    updateClass,
    deleteClass,
    enrollStudent,
    unenrollStudent,
    addLocation,
    updateLocation,
    deleteLocation,
    markAttendance,
    pendingOfflineCount,
    online,
    syncOfflineAttendance,
    brandingPreview,
    setBrandingPreview,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error("useStore must be used within a StoreProvider");
  }
  return context;
}
