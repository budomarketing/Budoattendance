
import { Users, Calendar, Trophy, Globe, Activity } from "lucide-react";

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
  status: "active" | "inactive" | "suspended";
  joinDate: string;
  email: string;
  country: string;
  school: string;
  attendanceRate: number;
  lastAttendance: string;
  photoUrl?: string | null;
}

export interface ClassSession {
  id: string;
  name: string;
  instructor: string;
  day: string;
  time: string;
  duration: number; // minutes
  capacity: number;
  enrolled: number;
  studentIds: string[]; // List of enrolled student IDs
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

export interface Belt {
  id: string;
  name: string;
  color: string;
  secondaryColor?: string; // For split belts (bottom half)
  stripe?: string;
  stripeCount?: number;
}

export interface LocationSchedule {
  day: string;
  time: string;
  activity: string;
}

export interface Location {
  id: string;
  name: string;
  address?: string;
  country?: string;
  schedule?: LocationSchedule[];
  logo?: string | null;
  email?: string | null;
  phone?: string | null;
}

export const MOCK_LOCATIONS: Location[] = [
  { 
    id: "1", 
    name: "Main Dojo", 
    address: "123 Martial Arts Way", 
    country: "USA",
    logo: "https://images.unsplash.com/photo-1544367563-12123d8965cd?w=150&h=150&fit=crop",
    schedule: [
      { day: "Monday", time: "18:00", activity: "Advanced Kata" },
      { day: "Wednesday", time: "19:00", activity: "Sparring Session" }
    ]
  },
  { 
    id: "2", 
    name: "Tokyo Central Dojo", 
    address: "4-5-6 Shibuya", 
    country: "Japan",
    logo: "https://images.unsplash.com/photo-1599058945522-28d584b6f0ff?w=150&h=150&fit=crop",
    schedule: []
  },
  { id: "3", name: "London Fight Club", address: "78 Baker St", country: "UK" },
  { id: "4", name: "Madrid Martial Arts", address: "Gran Via 21", country: "Spain" },
  { id: "5", name: "Studio A", address: "Annex Building", country: "USA" },
  { id: "6", name: "Studio B", address: "Annex Building", country: "USA" },
];

export const MOCK_BELTS: Belt[] = [
  { id: "1", name: "White Belt", color: "white" },
  { id: "2", name: "White Belt - Yellow Stripe", color: "white", stripe: "yellow" },
  { id: "3", name: "Yellow Belt", color: "yellow" },
  { id: "4", name: "Yellow Belt - Black Stripe", color: "yellow", stripe: "black" },
  { id: "5", name: "Orange Belt", color: "orange" },
  { id: "6", name: "Green Belt", color: "green" },
  { id: "7", name: "Blue Belt", color: "blue" },
  { id: "8", name: "Brown Belt", color: "brown" },
  { id: "9", name: "Black Belt", color: "black" },
  { id: "10", name: "1st Dan Black Belt", color: "black", stripe: "white" },
];

export const MOCK_STUDENTS: Student[] = [
  {
    id: "1",
    firstName: "Kai",
    lastName: "Tanaka",
    enrollmentNumber: "ST-2020-001",
    role: "Instructor",
    rank: "1st Dan Black Belt",
    beltColor: "black",
    beltStripe: "white",
    status: "active",
    joinDate: "2020-03-15",
    email: "kai.t@example.com",
    country: "Japan",
    school: "Tokyo Central Dojo",
    attendanceRate: 95,
    lastAttendance: "2025-12-30",
  },
  {
    id: "2",
    firstName: "Sarah",
    lastName: "Connor",
    enrollmentNumber: "ST-2023-042",
    role: "Assistant",
    rank: "Blue Belt",
    beltColor: "blue",
    status: "active",
    joinDate: "2023-01-10",
    email: "sarah.c@example.com",
    country: "USA",
    school: "Los Angeles Dojo",
    attendanceRate: 88,
    lastAttendance: "2025-12-28",
  },
  {
    id: "3",
    firstName: "Miguel",
    lastName: "Rodriguez",
    enrollmentNumber: "ST-2025-108",
    role: "Student",
    rank: "White Belt",
    beltColor: "white",
    status: "active",
    joinDate: "2025-11-05",
    email: "m.rod@example.com",
    country: "Spain",
    school: "Madrid Martial Arts",
    attendanceRate: 100,
    lastAttendance: "2025-12-31",
  },
  {
    id: "4",
    firstName: "Emily",
    lastName: "Chen",
    enrollmentNumber: "ST-2021-015",
    role: "Student",
    rank: "Brown Belt",
    beltColor: "brown",
    status: "inactive",
    joinDate: "2021-06-20",
    email: "emily.c@example.com",
    country: "Canada",
    school: "Vancouver Dojo",
    attendanceRate: 45,
    lastAttendance: "2025-10-15",
  },
  {
    id: "5",
    firstName: "David",
    lastName: "Smith",
    enrollmentNumber: "ST-2024-056",
    role: "Student",
    rank: "Yellow Belt - Black Stripe",
    beltColor: "yellow",
    beltStripe: "black",
    status: "active",
    joinDate: "2024-02-15",
    email: "d.smith@example.com",
    country: "UK",
    school: "London Fight Club",
    attendanceRate: 92,
    lastAttendance: "2025-12-29",
  },
];

export const MOCK_CLASSES: ClassSession[] = [
  {
    id: "1",
    name: "Advanced Kata",
    instructor: "Sensei Tanaka",
    day: "Monday",
    time: "18:00",
    duration: 90,
    capacity: 20,
    enrolled: 1,
    studentIds: ["1"], // Kai
    location: "Main Dojo",
    level: "Advanced",
  },
  {
    id: "2",
    name: "Beginners Basics",
    instructor: "Inst. Sarah",
    day: "Tuesday",
    time: "17:00",
    duration: 60,
    capacity: 30,
    enrolled: 2,
    studentIds: ["2", "3"], // Sarah, Miguel
    location: "Studio B",
    level: "Beginner",
  },
  {
    id: "3",
    name: "Sparring Session",
    instructor: "Sensei Mike",
    day: "Wednesday",
    time: "19:00",
    duration: 90,
    capacity: 15,
    enrolled: 2,
    studentIds: ["1", "5"], // Kai, David
    location: "Main Dojo",
    level: "Intermediate",
  },
  {
    id: "4",
    name: "Kids Class",
    instructor: "Inst. Emily",
    day: "Thursday",
    time: "16:00",
    duration: 45,
    capacity: 25,
    enrolled: 0,
    studentIds: [],
    location: "Studio A",
    level: "Kids (5-12)",
  },
];

export const MOCK_ATTENDANCE: AttendanceRecord[] = [
  { id: "101", studentId: "1", classId: "1", className: "Advanced Kata", date: "2025-12-30", status: "present", instructor: "Sensei Tanaka" },
  { id: "102", studentId: "1", classId: "1", className: "Advanced Kata", date: "2025-12-23", status: "present", instructor: "Sensei Tanaka" },
  { id: "103", studentId: "1", classId: "3", className: "Sparring Session", date: "2025-12-25", status: "late", instructor: "Sensei Mike" },
  { id: "104", studentId: "2", classId: "2", className: "Beginners Basics", date: "2025-12-28", status: "present", instructor: "Inst. Sarah" },
  { id: "105", studentId: "2", classId: "2", className: "Beginners Basics", date: "2025-12-21", status: "absent", instructor: "Inst. Sarah" },
  { id: "106", studentId: "3", classId: "2", className: "Beginners Basics", date: "2025-12-31", status: "present", instructor: "Inst. Sarah" },
  { id: "107", studentId: "5", classId: "3", className: "Sparring Session", date: "2025-12-29", status: "present", instructor: "Sensei Mike" },
];

export const RECENT_ACTIVITY = [
  { id: 1, text: "Kai Tanaka achieved 1st Dan Black Belt", time: "2 hours ago", icon: Trophy },
  { id: 2, text: "New branch opened in Berlin, Germany", time: "5 hours ago", icon: Globe },
  { id: 3, text: "Beginners Basics class reached capacity", time: "1 day ago", icon: Users },
  { id: 4, text: "Monthly attendance report generated", time: "1 day ago", icon: Activity },
];
