const skills = [
  "React",
  "Node.js",
  "MongoDB",
  "Express",
  "TypeScript",
  "Tailwind CSS",
  "PostgreSQL",
  "Next.js",
  "GraphQL",
  "Docker",
  "Python",
  "Flask",
  "Django",
  "AWS",
  "Figma",
  "UI/UX",
  "Git",
  "GitHub",
  "Redux",
  "SQL",
  "Jest",
  "Java",
  "HTML",
  "CSS",
  "Kubernetes",
  "C++",
  "Spring Boot",
  "Redis",
  "FastAPI",
  "Vue.js",
  "Angular",
  "CI/CD",
  "Kafka",
  "Microservices",
  "System Design",
  "Data Structures & Algorithms"
];

export const getSkills = (req, res) => {
  const search = (req.query.search || "").toLowerCase();

  const filtered = skills.filter((skill) =>
    skill.toLowerCase().includes(search)
  );

  res.json(filtered);
};

export default { getSkills };
