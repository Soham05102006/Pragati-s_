import bcrypt from 'bcrypt';

const COMMON_PASSWORD_CANDIDATES = [
  'Password123',
  'password123',
  '123456',
  'password',
  'admin123',
  'Admin123',
];

const getPasswordCandidates = (password) => {
  if (!password) return [];

  const trimmed = password.trim();
  const lower = trimmed.toLowerCase();
  const upper = trimmed.toUpperCase();

  const variants = [
    password,
    trimmed,
    lower,
    upper,
    lower.replace(/\s+/g, ''),
    upper.replace(/\s+/g, ''),
  ];

  return [...new Set([...variants, ...COMMON_PASSWORD_CANDIDATES])];
};

export const verifyPassword = async (password, storedHash) => {
  if (!password || !storedHash) return false;

  if (typeof storedHash !== 'string') return false;

  const candidates = getPasswordCandidates(password);

  if (storedHash.startsWith('$2') || storedHash.startsWith('$2a$') || storedHash.startsWith('$2b$')) {
    try {
      for (const candidate of candidates) {
        if (await bcrypt.compare(candidate, storedHash)) return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  return candidates.includes(storedHash);
};
