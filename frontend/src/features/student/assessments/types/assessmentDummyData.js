// Shared dummy data for the Assessments feature.
// Used during development before backend APIs are wired up.
// Do NOT create additional dummy data files — extend this one instead.

export const assessments = [
  {
    id: 1,
    title: "JavaScript Fundamentals",
    description: "Test your core JavaScript knowledge covering variables, functions, and scope.",
    category: "Programming",
    theme: "amber",
    durationMinutes: 30,
    totalQuestions: 5,
    passingPercentage: 60,
    status: "Available",
    attemptStatus: "Not Started",
  },
  {
    id: 2,
    title: "React Basics",
    description: "Assess your understanding of components, props, and state in React.",
    category: "Frontend",
    theme: "sky",
    durationMinutes: 20,
    totalQuestions: 4,
    passingPercentage: 50,
    status: "Available",
    attemptStatus: "Not Started",
  },
  {
    id: 3,
    title: "HTML & CSS Essentials",
    description: "Covers semantic HTML, box model, flexbox, and responsive design basics.",
    category: "Frontend",
    theme: "rose",
    durationMinutes: 15,
    totalQuestions: 3,
    passingPercentage: 60,
    status: "Completed",
    attemptStatus: "Completed",
  },
  {
    id: 4,
    title: "Python for Beginners",
    description: "Covers Python syntax, data types, loops, and basic functions.",
    category: "Programming",
    theme: "emerald",
    durationMinutes: 25,
    totalQuestions: 5,
    passingPercentage: 55,
    status: "Available",
    attemptStatus: "Not Started",
  },
  {
    id: 5,
    title: "SQL & Databases",
    description: "Test your knowledge of SQL queries, joins, and database design basics.",
    category: "Database",
    theme: "violet",
    durationMinutes: 20,
    totalQuestions: 4,
    passingPercentage: 60,
    status: "Available",
    attemptStatus: "Not Started",
  },
  {
    id: 6,
    title: "Data Structures & Algorithms",
    description: "Covers arrays, linked lists, sorting, and time complexity fundamentals.",
    category: "Computer Science",
    theme: "orange",
    durationMinutes: 40,
    totalQuestions: 5,
    passingPercentage: 65,
    status: "In Progress",
    attemptStatus: "In Progress",
  },
  {
    id: 7,
    title: "Git & Version Control",
    description: "Test your understanding of Git commands, branching, and merge workflows.",
    category: "Tools",
    theme: "cyan",
    durationMinutes: 15,
    totalQuestions: 4,
    passingPercentage: 50,
    status: "Completed",
    attemptStatus: "Completed",
  },
  {
    id: 8,
    title: "Cloud Computing Basics",
    description: "Covers cloud service models, deployment types, and core AWS/Azure concepts.",
    category: "Cloud",
    theme: "fuchsia",
    durationMinutes: 20,
    totalQuestions: 4,
    passingPercentage: 55,
    status: "Expired",
    attemptStatus: "Not Started",
  },
];

export const assessment = assessments[0];

// Questions keyed by assessment id so each assessment shows relevant content.
export const questionBank = {
  1: [
    {
      id: 1,
      question: "Which keyword is used to declare a constant in JavaScript?",
      options: ["var", "let", "const", "static"],
      correctAnswer: "const",
    },
    {
      id: 2,
      question: "What does 'typeof null' return in JavaScript?",
      options: ["'null'", "'undefined'", "'object'", "'number'"],
      correctAnswer: "'object'",
    },
    {
      id: 3,
      question: "Which method converts a JSON string into a JavaScript object?",
      options: ["JSON.stringify()", "JSON.parse()", "JSON.toObject()", "Object.parse()"],
      correctAnswer: "JSON.parse()",
    },
    {
      id: 4,
      question: "Which of these is NOT a JavaScript data type?",
      options: ["Boolean", "Undefined", "Float", "Symbol"],
      correctAnswer: "Float",
    },
    {
      id: 5,
      question: "What is the output of '2' + 2 in JavaScript?",
      options: ["4", "'22'", "NaN", "undefined"],
      correctAnswer: "'22'",
    },
  ],
  2: [
    {
      id: 1,
      question: "What is used to pass data from a parent to a child component in React?",
      options: ["State", "Props", "Refs", "Context only"],
      correctAnswer: "Props",
    },
    {
      id: 2,
      question: "Which hook is used to manage state in a functional component?",
      options: ["useEffect", "useState", "useRef", "useMemo"],
      correctAnswer: "useState",
    },
    {
      id: 3,
      question: "What does JSX stand for?",
      options: ["Java Syntax Extension", "JavaScript XML", "JSON XML", "Java XML"],
      correctAnswer: "JavaScript XML",
    },
    {
      id: 4,
      question: "Which hook runs side effects after render?",
      options: ["useState", "useCallback", "useEffect", "useReducer"],
      correctAnswer: "useEffect",
    },
  ],
  3: [
    {
      id: 1,
      question: "Which CSS property is used to create space between flex items?",
      options: ["margin", "gap", "padding", "spacing"],
      correctAnswer: "gap",
    },
    {
      id: 2,
      question: "Which HTML tag is used for the largest heading?",
      options: ["<h6>", "<heading>", "<h1>", "<head>"],
      correctAnswer: "<h1>",
    },
    {
      id: 3,
      question: "Which CSS unit is relative to the root element's font size?",
      options: ["em", "px", "rem", "vh"],
      correctAnswer: "rem",
    },
  ],
  4: [
    {
      id: 1,
      question: "Which of the following is used to define a function in Python?",
      options: ["function", "def", "func", "lambda only"],
      correctAnswer: "def",
    },
    {
      id: 2,
      question: "Which data type is immutable in Python?",
      options: ["List", "Dictionary", "Set", "Tuple"],
      correctAnswer: "Tuple",
    },
    {
      id: 3,
      question: "What does the 'len()' function do?",
      options: ["Returns type", "Returns length", "Returns memory address", "Returns index"],
      correctAnswer: "Returns length",
    },
    {
      id: 4,
      question: "Which loop is used to iterate over a sequence in Python?",
      options: ["for", "repeat", "loop", "each"],
      correctAnswer: "for",
    },
    {
      id: 5,
      question: "Which symbol is used for comments in Python?",
      options: ["//", "#", "/* */", "--"],
      correctAnswer: "#",
    },
  ],
  5: [
    {
      id: 1,
      question: "Which SQL clause is used to filter rows before grouping?",
      options: ["HAVING", "WHERE", "GROUP BY", "ORDER BY"],
      correctAnswer: "WHERE",
    },
    {
      id: 2,
      question: "Which SQL join returns only matching rows from both tables?",
      options: ["LEFT JOIN", "RIGHT JOIN", "INNER JOIN", "FULL JOIN"],
      correctAnswer: "INNER JOIN",
    },
    {
      id: 3,
      question: "Which keyword removes duplicate rows from a result set?",
      options: ["UNIQUE", "DISTINCT", "FILTER", "ONLY"],
      correctAnswer: "DISTINCT",
    },
    {
      id: 4,
      question: "Which command is used to modify existing data in a table?",
      options: ["MODIFY", "UPDATE", "CHANGE", "ALTER"],
      correctAnswer: "UPDATE",
    },
  ],
  6: [
    {
      id: 1,
      question: "What is the time complexity of binary search?",
      options: ["O(n)", "O(n log n)", "O(log n)", "O(1)"],
      correctAnswer: "O(log n)",
    },
    {
      id: 2,
      question: "Which data structure uses LIFO order?",
      options: ["Queue", "Stack", "Array", "Linked List"],
      correctAnswer: "Stack",
    },
    {
      id: 3,
      question: "Which sorting algorithm has the best average time complexity?",
      options: ["Bubble Sort", "Selection Sort", "Quick Sort", "Insertion Sort"],
      correctAnswer: "Quick Sort",
    },
    {
      id: 4,
      question: "Which data structure uses FIFO order?",
      options: ["Stack", "Queue", "Tree", "Graph"],
      correctAnswer: "Queue",
    },
    {
      id: 5,
      question: "What is the worst-case time complexity of bubble sort?",
      options: ["O(n)", "O(log n)", "O(n^2)", "O(n log n)"],
      correctAnswer: "O(n^2)",
    },
  ],
  7: [
    {
      id: 1,
      question: "Which command creates a new branch in Git?",
      options: ["git branch <name>", "git new <name>", "git create <name>", "git checkout -b <name> only"],
      correctAnswer: "git branch <name>",
    },
    {
      id: 2,
      question: "Which command stages changes for commit?",
      options: ["git commit", "git add", "git stage", "git push"],
      correctAnswer: "git add",
    },
    {
      id: 3,
      question: "Which command merges another branch into the current branch?",
      options: ["git merge <branch>", "git join <branch>", "git combine <branch>", "git pull only"],
      correctAnswer: "git merge <branch>",
    },
    {
      id: 4,
      question: "Which command shows the commit history?",
      options: ["git history", "git log", "git commits", "git show all"],
      correctAnswer: "git log",
    },
  ],
  8: [
    {
      id: 1,
      question: "Which cloud service model provides virtual machines and storage?",
      options: ["SaaS", "PaaS", "IaaS", "FaaS"],
      correctAnswer: "IaaS",
    },
    {
      id: 2,
      question: "Which deployment model uses a mix of on-premises and cloud resources?",
      options: ["Public Cloud", "Private Cloud", "Hybrid Cloud", "Community Cloud"],
      correctAnswer: "Hybrid Cloud",
    },
    {
      id: 3,
      question: "Which of the following is a key benefit of cloud computing?",
      options: ["Fixed capacity", "Scalability", "No internet needed", "Manual provisioning only"],
      correctAnswer: "Scalability",
    },
    {
      id: 4,
      question: "Which service model provides ready-to-use software over the internet?",
      options: ["IaaS", "PaaS", "SaaS", "DaaS"],
      correctAnswer: "SaaS",
    },
  ],
};

export const assessmentQuestions = questionBank[1];

export const assessmentApiResponse = {
  success: true,
  assessment,
  questions: assessmentQuestions,
};

// Builds a details response for any assessment id (used by the dummy service layer).
export const getAssessmentApiResponseById = (id) => {
  const numericId = Number(id);
  const found = assessments.find((a) => a.id === numericId) || assessment;
  return {
    success: true,
    assessment: found,
    questions: questionBank[numericId] || assessmentQuestions,
  };
};

// Dummy result payloads keyed by resultId, so different attempts show different results.
export const resultBank = {
  result_attempt_1: {
    attemptId: "attempt_1",
    assessmentId: 1,
    assessmentTitle: "JavaScript Fundamentals",
    totalQuestions: 5,
    correctCount: 4,
    incorrectCount: 1,
    unansweredCount: 0,
    score: 4,
    percentage: 80,
    passingPercentage: 60,
    status: "Pass",
    submittedAt: "2026-08-11T10:30:00Z",
  },
  result_attempt_2: {
    attemptId: "attempt_2",
    assessmentId: 2,
    assessmentTitle: "React Basics",
    totalQuestions: 4,
    correctCount: 2,
    incorrectCount: 2,
    unansweredCount: 0,
    score: 2,
    percentage: 50,
    passingPercentage: 50,
    status: "Pass",
    submittedAt: "2026-08-11T11:15:00Z",
  },
};

// Default/fallback result payload (server-generated in the real API).
export const assessmentResult = resultBank.result_attempt_1;

// Builds a plausible result for any resultId in dummy mode.
export const getAssessmentResultById = (resultId) => {
  if (resultBank[resultId]) return resultBank[resultId];

  const attemptId = String(resultId || "").replace("result_", "");
  const assessmentIdGuess = attemptId.replace("attempt_", "");
  const found = assessments.find((a) => String(a.id) === assessmentIdGuess);
  const total = found?.totalQuestions ?? 5;
  const correct = Math.max(1, Math.round(total * 0.7));
  const incorrect = Math.max(0, total - correct - 1);
  const unanswered = Math.max(0, total - correct - incorrect);
  const percentage = Math.round((correct / total) * 100);

  return {
    attemptId,
    assessmentId: found?.id ?? 1,
    assessmentTitle: found?.title ?? "Assessment",
    totalQuestions: total,
    correctCount: correct,
    incorrectCount: incorrect,
    unansweredCount: unanswered,
    score: correct,
    percentage,
    passingPercentage: found?.passingPercentage ?? 60,
    status: percentage >= (found?.passingPercentage ?? 60) ? "Pass" : "Fail",
    submittedAt: new Date().toISOString(),
  };
};
