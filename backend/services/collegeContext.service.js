import { resolveUserIntId } from '../utils/userResolver.js';
import { resolveVerifiedCollegeId } from '../models/collegeContext.model.js';

/** Resolves the authenticated JWT subject to its verified college profile id (fail-closed). */
export const resolveCollegeId = async (user = {}) => {
  return resolveVerifiedCollegeId(user, resolveUserIntId);
};
