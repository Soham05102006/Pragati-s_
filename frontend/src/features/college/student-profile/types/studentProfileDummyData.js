export const studentProfile = {
  id: 1,
  name: "Rahul Sharma",
  enrollmentNo: "2023CS001",
  department: "Computer Science",
  course: "B.Tech",
  semester: 5,
  cgpa: 8.56,
  attendance: "92%",
  placementStatus: "Eligible"
};

export const academicPerformance = [
  {
    semester: 1,
    sgpa: 8.20,
    credits: 24,
    attendance: "92%",
    subjects: [
      { name: "Engineering Mathematics I", grade: "A+", credits: 4 },
      { name: "Programming in C", grade: "A", credits: 4 },
      { name: "Digital Logic Design", grade: "A", credits: 3 },
      { name: "Engineering Physics", grade: "A+", credits: 3 },
    ]
  },
  {
    semester: 2,
    sgpa: 8.65,
    credits: 24,
    attendance: "95%",
    subjects: [
      { name: "Data Structures & Algorithms", grade: "O", credits: 4 },
      { name: "Discrete Mathematics", grade: "A+", credits: 4 },
      { name: "Computer Organization", grade: "A", credits: 3 },
      { name: "Object Oriented Programming", grade: "A+", credits: 4 },
    ]
  },
  {
    semester: 3,
    sgpa: 8.81,
    credits: 26,
    attendance: "91%",
    subjects: [
      { name: "Operating Systems", grade: "A+", credits: 4 },
      { name: "Database Management Systems", grade: "O", credits: 4 },
      { name: "Design & Analysis of Algorithms", grade: "A+", credits: 4 },
      { name: "Software Engineering", grade: "A", credits: 3 },
    ]
  }
];

export const placementHistory = [
  {
    company: "Google",
    status: "Interview Scheduled"
  }
];

export const studentProfileApiResponse = {
  success: true,
  data: {
    studentProfile,
    academicPerformance,
    placementHistory
  }
};
