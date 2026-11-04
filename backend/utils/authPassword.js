import bcrypt from 'bcrypt';
import bcryptjs from 'bcryptjs';

export const verifyPassword = async (password, storedHash) => {
  if (!password || !storedHash) return false;

  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;

  if (storedHash.startsWith('$2') || storedHash.startsWith('$2a$') || storedHash.startsWith('$2b$')) {
    try {
      const match = await bcrypt.compare(password, storedHash);
      if (match) return true;
    } catch {
      // Fall through to bcryptjs
    }

    try {
      const matchJs = await bcryptjs.compare(password, storedHash);
      if (matchJs) return true;
    } catch {
      return false;
    }

    return false;
  }

  // Legacy plaintext compatibility check for unmigrated legacy records (exact match only)
  return password === storedHash;
};
