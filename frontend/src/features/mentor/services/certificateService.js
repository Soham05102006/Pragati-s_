import api from "../../../services/api";

const DEFAULT_TEMPLATE = {
  organizationName: "Pragati",
  brandColors: {
    primary: "#2563EB",
    secondary: "#9333EA",
  },
  logo: null,
  signature: null,
  skillTags: [],
  previewPlaceholders: {
    studentName: "[Student Name]",
    programName: "[Program Name]",
    score: "—",
    mentorName: "[Mentor Name]",
  },
};

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    if (!file) return reject(new Error("No file selected"));
    if (file.size > 512 * 1024) {
      return reject(new Error("Image must be 512 KB or smaller"));
    }
    const reader = new FileReader();
    reader.onload = () => resolve({ url: String(reader.result || ""), fileName: file.name });
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });

export const getCertificateTemplate = async () => {
  const response = await api.get("/mentor/settings");
  const saved = response.data?.data?.certificateTemplate;
  if (!saved || typeof saved !== "object") {
    return {
      ...DEFAULT_TEMPLATE,
      previewPlaceholders: {
        ...DEFAULT_TEMPLATE.previewPlaceholders,
        mentorName: response.data?.data?.profile?.fullName || "[Mentor Name]",
      },
    };
  }
  return {
    ...DEFAULT_TEMPLATE,
    ...saved,
    brandColors: {
      ...DEFAULT_TEMPLATE.brandColors,
      ...(saved.brandColors || {}),
    },
    previewPlaceholders: {
      ...DEFAULT_TEMPLATE.previewPlaceholders,
      ...(saved.previewPlaceholders || {}),
    },
  };
};

export const saveCertificateTemplate = async (data) => {
  await api.patch("/mentor/settings", { certificateTemplate: data });
  return { success: true, ...data };
};

export const updateCertificateTemplate = async (_id, data) => {
  return saveCertificateTemplate(data);
};

export const uploadLogo = async (file) => readFileAsDataUrl(file);

export const uploadSignature = async (file) => readFileAsDataUrl(file);

const SKILL_CATALOG = [
  "React",
  "Node",
  "Express",
  "PostgreSQL",
  "MongoDB",
  "Python",
  "Java",
  "Docker",
  "AWS",
];

export const getSkillSuggestions = async (query = "") => {
  if (!query) return SKILL_CATALOG;
  const q = query.toLowerCase();
  return SKILL_CATALOG.filter((skill) => skill.toLowerCase().includes(q));
};
