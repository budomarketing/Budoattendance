import { db } from "./db";
import { students, classes, classEnrollments, attendanceRecords, locations } from "@shared/schema";
import { eq } from "drizzle-orm";

const SEED_DATA = {
  locations: [
    { 
      name: "Main Dojo", 
      address: "123 Martial Arts Way", 
      country: "USA",
      logo: "https://images.unsplash.com/photo-1544367563-12123d8965cd?w=150&h=150&fit=crop",
    },
    { 
      name: "Tokyo Central Dojo", 
      address: "4-5-6 Shibuya", 
      country: "Japan",
      logo: "https://images.unsplash.com/photo-1599058945522-28d584b6f0ff?w=150&h=150&fit=crop",
    },
    { name: "London Fight Club", address: "78 Baker St", country: "UK" },
    { name: "Madrid Martial Arts", address: "Gran Via 21", country: "Spain" },
    { name: "Studio A", address: "Annex Building", country: "USA" },
    { name: "Studio B", address: "Annex Building", country: "USA" },
  ],

  students: [
    {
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
  ],

  classes: [
    {
      name: "Advanced Kata",
      instructor: "Sensei Tanaka",
      day: "Monday",
      time: "18:00",
      duration: 90,
      capacity: 20,
      location: "Main Dojo",
      level: "Advanced",
    },
    {
      name: "Beginners Basics",
      instructor: "Inst. Sarah",
      day: "Tuesday",
      time: "17:00",
      duration: 60,
      capacity: 30,
      location: "Studio B",
      level: "Beginner",
    },
    {
      name: "Sparring Session",
      instructor: "Sensei Mike",
      day: "Wednesday",
      time: "19:00",
      duration: 90,
      capacity: 15,
      location: "Main Dojo",
      level: "Intermediate",
    },
    {
      name: "Kids Class",
      instructor: "Inst. Emily",
      day: "Thursday",
      time: "16:00",
      duration: 45,
      capacity: 25,
      location: "Studio A",
      level: "Kids (5-12)",
    },
  ],

  attendanceRecords: [
    { 
      studentIndex: 0, 
      classIndex: 0, 
      className: "Advanced Kata", 
      date: "2025-12-30", 
      status: "present", 
      instructor: "Sensei Tanaka" 
    },
    { 
      studentIndex: 0, 
      classIndex: 0, 
      className: "Advanced Kata", 
      date: "2025-12-23", 
      status: "present", 
      instructor: "Sensei Tanaka" 
    },
    { 
      studentIndex: 0, 
      classIndex: 2, 
      className: "Sparring Session", 
      date: "2025-12-25", 
      status: "late", 
      instructor: "Sensei Mike" 
    },
    { 
      studentIndex: 1, 
      classIndex: 1, 
      className: "Beginners Basics", 
      date: "2025-12-28", 
      status: "present", 
      instructor: "Inst. Sarah" 
    },
    { 
      studentIndex: 1, 
      classIndex: 1, 
      className: "Beginners Basics", 
      date: "2025-12-21", 
      status: "absent", 
      instructor: "Inst. Sarah" 
    },
    { 
      studentIndex: 2, 
      classIndex: 1, 
      className: "Beginners Basics", 
      date: "2025-12-31", 
      status: "present", 
      instructor: "Inst. Sarah" 
    },
    { 
      studentIndex: 4, 
      classIndex: 2, 
      className: "Sparring Session", 
      date: "2025-12-29", 
      status: "present", 
      instructor: "Sensei Mike" 
    },
  ],

  // Map: classIndex -> studentIndexes
  enrollments: {
    0: [0], // Advanced Kata: Kai
    1: [1, 2], // Beginners Basics: Sarah, Miguel
    2: [0, 4], // Sparring Session: Kai, David
    3: [], // Kids Class: empty
  },
};

async function seed() {
  console.log("Starting database seed...");

  try {
    // Clear existing data
    console.log("Clearing existing data...");
    await db.delete(attendanceRecords);
    await db.delete(classEnrollments);
    await db.delete(classes);
    await db.delete(students);
    await db.delete(locations);

    // Insert locations
    console.log("Inserting locations...");
    const insertedLocations = await db
      .insert(locations)
      .values(SEED_DATA.locations)
      .returning();
    console.log(`Inserted ${insertedLocations.length} locations`);

    // Insert students
    console.log("Inserting students...");
    const insertedStudents = await db
      .insert(students)
      .values(SEED_DATA.students)
      .returning();
    console.log(`Inserted ${insertedStudents.length} students`);

    // Insert classes
    console.log("Inserting classes...");
    const insertedClasses = await db
      .insert(classes)
      .values(SEED_DATA.classes)
      .returning();
    console.log(`Inserted ${insertedClasses.length} classes`);

    // Insert enrollments
    console.log("Inserting enrollments...");
    const enrollmentValues = [];
    for (const [classIndexStr, studentIndexes] of Object.entries(SEED_DATA.enrollments)) {
      const classIndex = parseInt(classIndexStr);
      const classId = insertedClasses[classIndex].id;
      
      for (const studentIndex of studentIndexes) {
        const studentId = insertedStudents[studentIndex].id;
        enrollmentValues.push({ classId, studentId });
      }
    }
    
    if (enrollmentValues.length > 0) {
      await db.insert(classEnrollments).values(enrollmentValues);
      console.log(`Inserted ${enrollmentValues.length} enrollments`);

      // Update enrolled count for each class
      for (const cls of insertedClasses) {
        const enrollmentsCount = enrollmentValues.filter(e => e.classId === cls.id).length;
        if (enrollmentsCount > 0) {
          await db
            .update(classes)
            .set({ enrolled: enrollmentsCount })
            .where(eq(classes.id, cls.id));
        }
      }
    }

    // Insert attendance records
    console.log("Inserting attendance records...");
    const attendanceValues = SEED_DATA.attendanceRecords.map(record => ({
      studentId: insertedStudents[record.studentIndex].id,
      classId: insertedClasses[record.classIndex].id,
      className: record.className,
      date: record.date,
      status: record.status,
      instructor: record.instructor,
    }));
    
    if (attendanceValues.length > 0) {
      const insertedAttendance = await db
        .insert(attendanceRecords)
        .values(attendanceValues)
        .returning();
      console.log(`Inserted ${insertedAttendance.length} attendance records`);
    }

    console.log("Database seed completed successfully!");
  } catch (error) {
    console.error("Error seeding database:", error);
    throw error;
  }
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
