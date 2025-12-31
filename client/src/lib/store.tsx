
import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { 
  MOCK_STUDENTS, 
  MOCK_CLASSES, 
  MOCK_LOCATIONS, 
  MOCK_ATTENDANCE,
  Student,
  ClassSession,
  Location,
  AttendanceRecord
} from "@/lib/mock-data";

interface StoreContextType {
  students: Student[];
  classes: ClassSession[];
  locations: Location[];
  attendance: AttendanceRecord[];
  
  addStudent: (student: Student) => void;
  updateStudent: (student: Student) => void;
  deleteStudent: (id: string) => void;
  
  addClass: (classSession: ClassSession) => void;
  updateClass: (classSession: ClassSession) => void;
  deleteClass: (id: string) => void;
  enrollStudent: (classId: string, studentId: string) => void;
  unenrollStudent: (classId: string, studentId: string) => void;
  
  addLocation: (location: Location) => void;
  updateLocation: (location: Location) => void;
  deleteLocation: (id: string) => void;
  
  markAttendance: (records: AttendanceRecord[]) => void;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  // Initialize state from local storage or mock data
  const [students, setStudents] = useState<Student[]>(() => {
    const saved = localStorage.getItem("budo_students");
    return saved ? JSON.parse(saved) : MOCK_STUDENTS;
  });

  const [classes, setClasses] = useState<ClassSession[]>(() => {
    const saved = localStorage.getItem("budo_classes");
    return saved ? JSON.parse(saved) : MOCK_CLASSES;
  });

  const [locations, setLocations] = useState<Location[]>(() => {
    const saved = localStorage.getItem("budo_locations");
    return saved ? JSON.parse(saved) : MOCK_LOCATIONS;
  });

  const [attendance, setAttendance] = useState<AttendanceRecord[]>(() => {
    const saved = localStorage.getItem("budo_attendance");
    return saved ? JSON.parse(saved) : MOCK_ATTENDANCE;
  });

  // Persist to local storage whenever state changes
  useEffect(() => {
    localStorage.setItem("budo_students", JSON.stringify(students));
  }, [students]);

  useEffect(() => {
    localStorage.setItem("budo_classes", JSON.stringify(classes));
  }, [classes]);

  useEffect(() => {
    localStorage.setItem("budo_locations", JSON.stringify(locations));
  }, [locations]);

  useEffect(() => {
    localStorage.setItem("budo_attendance", JSON.stringify(attendance));
  }, [attendance]);

  // Actions
  const addStudent = (student: Student) => {
    setStudents(prev => [...prev, student]);
  };

  const updateStudent = (updatedStudent: Student) => {
    setStudents(prev => prev.map(s => s.id === updatedStudent.id ? updatedStudent : s));
  };

  const deleteStudent = (id: string) => {
    setStudents(prev => prev.filter(s => s.id !== id));
  };

  const addClass = (classSession: ClassSession) => {
    setClasses(prev => [...prev, classSession]);
  };

  const updateClass = (updatedClass: ClassSession) => {
    setClasses(prev => prev.map(c => c.id === updatedClass.id ? updatedClass : c));
  };

  const deleteClass = (id: string) => {
    setClasses(prev => prev.filter(c => c.id !== id));
  };

  const enrollStudent = (classId: string, studentId: string) => {
    setClasses(prev => prev.map(c => {
      if (c.id === classId) {
        if (c.studentIds.includes(studentId)) return c;
        return {
          ...c,
          studentIds: [...c.studentIds, studentId],
          enrolled: c.enrolled + 1
        };
      }
      return c;
    }));
  };

  const unenrollStudent = (classId: string, studentId: string) => {
    setClasses(prev => prev.map(c => {
      if (c.id === classId) {
        return {
          ...c,
          studentIds: c.studentIds.filter(id => id !== studentId),
          enrolled: Math.max(0, c.enrolled - 1)
        };
      }
      return c;
    }));
  };

  const addLocation = (location: Location) => {
    setLocations(prev => [...prev, location]);
  };

  const updateLocation = (updatedLocation: Location) => {
    setLocations(prev => prev.map(l => l.id === updatedLocation.id ? updatedLocation : l));
  };

  const deleteLocation = (id: string) => {
    setLocations(prev => prev.filter(l => l.id !== id));
  };

  const markAttendance = (newRecords: AttendanceRecord[]) => {
    setAttendance(prev => {
      // Remove existing records for the same class/date/student if replacing
      // But usually we just append or update. For simplicity, let's append and filter duplicates later if needed,
      // or check if record exists for this day/class/student.
      
      // Better approach: merge based on studentId + classId + date
      const combined = [...prev];
      newRecords.forEach(record => {
        const index = combined.findIndex(
          r => r.studentId === record.studentId && r.classId === record.classId && r.date === record.date
        );
        if (index >= 0) {
          combined[index] = record;
        } else {
          combined.push(record);
        }
      });
      return combined;
    });
  };

  return (
    <StoreContext.Provider value={{
      students,
      classes,
      locations,
      attendance,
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
      markAttendance
    }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const context = useContext(StoreContext);
  if (context === undefined) {
    throw new Error("useStore must be used within a StoreProvider");
  }
  return context;
}
