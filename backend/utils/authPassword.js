import bcrypt from 'bcrypt';

export const verifyPassword = async (password, storedHash) => {
  if (!password || !storedHash) return false;

  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;

  if (storedHash.startsWith('$2') || storedHash.startsWith('$2a$') || storedHash.startsWith('$2b$')) {
    try {
      return await bcrypt.compare(password, storedHash);
    } catch {
      return false;
    }
  }

  // Legacy plaintext compatibility check for unmigrated legacy records (exact match only)
  return password === storedHash;
};
