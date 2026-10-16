export const DEMO_ACCOUNTS = {
  student: {
    email: "student@pragati.com",
    password: "student123",
    role: "student",
    name: "Demo Student",
    path: "/student/dashboard",
    id: 3,
    studentId: 5,
  },
  college: {
    email: "college@pragati.com",
    password: "college123",
    role: "college",
    name: "Demo College Admin",
    path: "/college/dashboard",
    id: 5,
  },
  company: {
    email: "company@pragati.com",
    password: "company123",
    role: "company",
    name: "Demo Recruiter",
    path: "/company/dashboard",
    id: 8,
  },
  mentor: {
    email: "mentor@pragati.com",
    password: "mentor123",
    role: "mentor",
    name: "Dr. Ramesh Sharma",
    path: "/mentor/dashboard",
    id: 11,
  },
  admin: {
    email: "admin@pragati.com",
    password: "admin123",
    role: "admin",
    name: "Master Admin",
    path: "/admin",
    id: 14,
  },
};

export const createDemoToken = (role = "student", email = null, name = null) => {
  const account = DEMO_ACCOUNTS[role] || DEMO_ACCOUNTS.student;
  const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }))
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  const payload = btoa(
    JSON.stringify({
      role: account.role,
      name: name || account.name,
      fullName: name || account.name,
      email: email || account.email,
      id: account.id,
      studentId: account.studentId || null,
      userId: account.id,
      onboardingStep: 4,
      profileCompleteness: 85,
      exp: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60, // 30 days
    })
  )
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  return `${header}.${payload}.demoDevSignature`;
};

export const createDemoStudentToken = (
  email = "student@pragati.com",
  name = "Demo Student",
  onboardingStep = 4
) => {
  return createDemoToken("student", email, name);
};

export const loginAsDemoStudent = (login, navigate) => {
  const token = createDemoStudentToken();
  login("student", token);
  navigate("/student/dashboard", { replace: true });
};
