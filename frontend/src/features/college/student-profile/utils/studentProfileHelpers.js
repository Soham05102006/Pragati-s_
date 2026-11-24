export const formatAttendance = (value) => {
  if (value === undefined || value === null) return "0%";
  const str = String(value).trim();
  if (str.endsWith("%")) return str;
  return `${str}%`;
};

/**
 * Validates whether an SGPA value is a valid finite number within the 0 to 10 range.
 */
export const isValidSGPA = (sgpa) => {
  if (sgpa === undefined || sgpa === null || sgpa === "") return false;
  const num = Number(sgpa);
  return Number.isFinite(num) && num >= 0 && num <= 10;
};

/**
 * Safely resolves positive finite credits for a semester object.
 * Priority:
 * 1. Direct semester credits (sem.credits) if finite and > 0.
 * 2. Sum of valid positive credits from subject records (sem.subjects) if available.
 * Returns null if no valid positive credits can be determined (rejects negatives, zeros, NaNs, non-numerics).
 */
export const resolveSemesterCredits = (sem) => {
  if (!sem || typeof sem !== "object") return null;

  // 1. Check direct semester credits
  if (sem.credits !== undefined && sem.credits !== null && sem.credits !== "") {
    const directCredits = Number(sem.credits);
    if (Number.isFinite(directCredits) && directCredits > 0) {
      return directCredits;
    }
  }

  // 2. Derive credits from subject records wherever possible
  if (Array.isArray(sem.subjects) && sem.subjects.length > 0) {
    let subjectCreditSum = 0;
    let hasValidSubjectCredits = false;

    for (const sub of sem.subjects) {
      if (sub && sub.credits !== undefined && sub.credits !== null && sub.credits !== "") {
        const subCr = Number(sub.credits);
        if (Number.isFinite(subCr) && subCr > 0) {
          subjectCreditSum += subCr;
          hasValidSubjectCredits = true;
        }
      }
    }

    if (hasValidSubjectCredits && subjectCreditSum > 0) {
      return subjectCreditSum;
    }
  }

  return null;
};

/**
 * Calculates unweighted arithmetic mean across valid semester SGPA entries.
 */
export const calculateAverageSGPA = (sgpaList) => {
  if (!Array.isArray(sgpaList) || sgpaList.length === 0) return 0;
  const valid = sgpaList.filter((curr) => curr && isValidSGPA(curr.sgpa !== undefined ? curr.sgpa : curr.SGPA));
  if (valid.length === 0) return 0;
  const sum = valid.reduce((acc, curr) => acc + Number(curr.sgpa !== undefined ? curr.sgpa : curr.SGPA), 0);
  return Number((sum / valid.length).toFixed(2));
};

/**
 * Calculates Cumulative Grade Point Average (CGPA) with strict weighting consistency.
 *
 * Rules:
 * 1. Derives credits from subject records wherever possible.
 * 2. Validates SGPA (0 <= SGPA <= 10) and credits (> 0) using finite numeric values.
 * 3. Never accepts negative, 0, or invalid credits or SGPAs.
 * 4. Strictly avoids mixing actual credit weights with arbitrary unit weights of 1.
 * 5. Consistent fallback:
 *    - If all valid semesters have valid positive credits, computes credit-weighted CGPA: SUM(SGPA * credits) / SUM(credits).
 *    - If credit information is incomplete (missing or zero on any semester), falls back consistently to
 *      the unweighted arithmetic mean across all valid semesters.
 *
 * @param {Array} sgpaList - Array of semester performance records
 * @returns {number} Calculated CGPA rounded to 2 decimal places
 */
export const calculateCGPA = (sgpaList) => {
  if (!Array.isArray(sgpaList) || sgpaList.length === 0) return 0;

  // Extract and validate each semester
  const validSemesters = [];
  for (const item of sgpaList) {
    if (!item || typeof item !== "object") continue;
    const rawSgpa = item.sgpa !== undefined ? item.sgpa : item.SGPA;
    if (!isValidSGPA(rawSgpa)) continue;

    const sgpa = Number(rawSgpa);
    const resolvedCredits = resolveSemesterCredits(item);
    validSemesters.push({ sgpa, resolvedCredits });
  }

  if (validSemesters.length === 0) return 0;

  // Check if ALL valid semesters have resolved positive credits
  const allHaveCredits = validSemesters.every((sem) => sem.resolvedCredits !== null && sem.resolvedCredits > 0);

  if (allHaveCredits) {
    // Pure credit-weighted calculation
    const totalWeightedPoints = validSemesters.reduce((sum, sem) => sum + (sem.sgpa * sem.resolvedCredits), 0);
    const totalCredits = validSemesters.reduce((sum, sem) => sum + sem.resolvedCredits, 0);
    if (totalCredits > 0) {
      return Number((totalWeightedPoints / totalCredits).toFixed(2));
    }
  }

  // Consistent institutional fallback when credit information is incomplete:
  // Pure unweighted arithmetic mean across all valid semesters
  const totalSgpa = validSemesters.reduce((sum, sem) => sum + sem.sgpa, 0);
  return Number((totalSgpa / validSemesters.length).toFixed(2));
};

/**
 * Computes progressive cumulative CGPA trend data for charting.
 * Evaluates calculateCGPA for each progressive slice up to each semester,
 * guaranteeing 100% mathematical consistency with CGPACard and StudentOverview.
 */
export const calculateCumulativeCGPATrend = (academicsList) => {
  if (!Array.isArray(academicsList)) return [];

  const trend = [];
  for (let i = 0; i < academicsList.length; i++) {
    const currentItem = academicsList[i];
    if (!currentItem || typeof currentItem !== "object") continue;

    const rawSgpa = currentItem.sgpa !== undefined ? currentItem.sgpa : currentItem.SGPA;
    const sgpaVal = isValidSGPA(rawSgpa) ? Number(rawSgpa) : 0;

    // Progressive slice up to current semester
    const sliceSoFar = academicsList.slice(0, i + 1);
    const cumulativeCGPA = calculateCGPA(sliceSoFar);

    trend.push({
      semester: currentItem.semester || `Sem ${i + 1}`,
      SGPA: sgpaVal,
      CGPA: cumulativeCGPA,
    });
  }

  return trend;
};

/**
 * Counts scheduled interviews from placement tracking history records.
 * Matches status "Interview Scheduled", "Scheduled", "Interview", or scheduled rounds.
 */
export const countScheduledInterviews = (placements) => {
  if (!Array.isArray(placements) || placements.length === 0) return 0;
  return placements.reduce((count, item) => {
    if (!item || typeof item !== "object") return count;
    const scheduledInRounds = Array.isArray(item.rounds)
      ? item.rounds.filter((r) => r && (r.status === "Scheduled" || r.status === "Interview Scheduled")).length
      : 0;
    if (
      item.status === "Interview Scheduled" ||
      item.status === "Scheduled" ||
      item.status === "Interview"
    ) {
      return count + Math.max(1, scheduledInRounds);
    }
    return count + scheduledInRounds;
  }, 0);
};

/**
 * Counts placed/offered records from placement history records.
 */
export const countPlacementOffers = (placements) => {
  if (!Array.isArray(placements) || placements.length === 0) return 0;
  return placements.filter(
    (item) => item && (item.status === "Placed" || item.status === "Offered")
  ).length;
};

export const formatDate = (dateString) => {
  if (!dateString) return "—";
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch (e) {
    return dateString;
  }
};

export const getStatusBadgeClass = (status, colorMap, defaultClass = "bg-gray-50 text-gray-700 border border-gray-100") => {
  if (!status) return defaultClass;
  return colorMap[status] || defaultClass;
};
