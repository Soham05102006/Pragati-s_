/**
 * Normalizes and validates an array of numeric IDs for database mutations.
 * 
 * Rules:
 * - Must be a non-empty array.
 * - Rejects null, undefined, booleans, floating-point numbers, and non-numeric strings.
 * - Rejects negative numbers and zero.
 * - Rejects duplicate IDs within the same batch.
 * - Converts valid string integers ('123') to standard JavaScript Numbers.
 * 
 * @param {Array<number|string>} rawIds - Array of raw IDs from request
 * @param {string} fieldName - Label for descriptive error messages (default: 'IDs')
 * @returns {number[]} Array of validated, normalized integer IDs
 */
export const normalizeAndValidateIds = (rawIds, fieldName = 'IDs') => {
  if (!Array.isArray(rawIds) || rawIds.length === 0) {
    const error = new Error(`${fieldName} must be a non-empty array`);
    error.statusCode = 400;
    throw error;
  }

  const normalized = [];
  const seen = new Set();

  for (let i = 0; i < rawIds.length; i++) {
    const item = rawIds[i];

    if (item === null || item === undefined) {
      const error = new Error(`Invalid ${fieldName}: item at index ${i} cannot be null or undefined`);
      error.statusCode = 400;
      throw error;
    }

    if (typeof item === 'boolean') {
      const error = new Error(`Invalid ${fieldName}: item at index ${i} cannot be a boolean`);
      error.statusCode = 400;
      throw error;
    }

    let num;
    if (typeof item === 'number') {
      num = item;
    } else if (typeof item === 'string') {
      const trimmed = item.trim();
      if (!/^\d+$/.test(trimmed)) {
        const error = new Error(`Invalid ${fieldName}: "${item}" is not a valid positive integer`);
        error.statusCode = 400;
        throw error;
      }
      num = Number(trimmed);
    } else {
      const error = new Error(`Invalid ${fieldName}: item at index ${i} must be a number or numeric string`);
      error.statusCode = 400;
      throw error;
    }

    if (!Number.isInteger(num) || num <= 0) {
      const error = new Error(`Invalid ${fieldName}: ${item} must be a positive integer`);
      error.statusCode = 400;
      throw error;
    }

    if (seen.has(num)) {
      const error = new Error(`Duplicate ${fieldName} detected: ID ${num} appears multiple times in batch`);
      error.statusCode = 400;
      throw error;
    }

    seen.add(num);
    normalized.push(num);
  }

  return normalized;
};

export default normalizeAndValidateIds;

