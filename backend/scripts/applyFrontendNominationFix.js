import fs from 'fs';
import path from 'path';

// 1. Update frontend/src/features/college/student-nomination/hooks/useStudentNomination.js
const hookPath = path.resolve('frontend/src/features/college/student-nomination/hooks/useStudentNomination.js');
let hookContent = fs.readFileSync(hookPath, 'utf8');
const isHookCrlf = hookContent.includes('\r\n');
hookContent = hookContent.replace(/\r\n/g, '\n');

// Remove keepPreviousData from import
hookContent = hookContent.replace(
  'import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";',
  'import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";'
);

// Remove placeholderData from eligibleQuery and nominatedQuery
hookContent = hookContent.replace(
  `    queryFn: async () => {
      const res = await getEligibleStudents(combinedParams);
      return {
        data: (res.data || []).map(normaliseEligible),
        pagination: res.pagination || null,
      };
    },
    placeholderData: keepPreviousData,
  });`,
  `    queryFn: async () => {
      const res = await getEligibleStudents(combinedParams);
      return {
        data: (res.data || []).map(normaliseEligible),
        pagination: res.pagination || null,
      };
    },
  });`
);

hookContent = hookContent.replace(
  `    queryFn: async () => {
      const res = await getNominations(combinedParams);
      return {
        data: (res.data || []).map(normaliseNomination),
        pagination: res.pagination || null,
      };
    },
    placeholderData: keepPreviousData,
  });`,
  `    queryFn: async () => {
      const res = await getNominations(combinedParams);
      return {
        data: (res.data || []).map(normaliseNomination),
        pagination: res.pagination || null,
      };
    },
  });`
);

// Update composite loading state
hookContent = hookContent.replace(
  `  const loading =
    eligibleQuery.isLoading ||
    nominatedQuery.isLoading ||
    nominateStudentMutation.isPending ||
    updateNominationMutation.isPending ||
    removeNominationMutation.isPending;`,
  `  const loading =
    eligibleQuery.isLoading ||
    nominatedQuery.isLoading ||
    (eligibleQuery.isFetching && !eligibleQuery.data) ||
    (nominatedQuery.isFetching && !nominatedQuery.data) ||
    nominateStudentMutation.isPending ||
    updateNominationMutation.isPending ||
    removeNominationMutation.isPending;`
);

if (isHookCrlf) {
  hookContent = hookContent.replace(/\n/g, '\r\n');
}
fs.writeFileSync(hookPath, hookContent, 'utf8');
console.log('Saved useStudentNomination.js');

// 2. Update frontend/src/features/college/student-nomination/pages/StudentNominationPage.jsx
const pagePath = path.resolve('frontend/src/features/college/student-nomination/pages/StudentNominationPage.jsx');
let pageContent = fs.readFileSync(pagePath, 'utf8');
const isPageCrlf = pageContent.includes('\r\n');
pageContent = pageContent.replace(/\r\n/g, '\n');

// In handleDriveChange: reset selectedStudent and isDetailOpen
pageContent = pageContent.replace(
  `  const handleDriveChange = useCallback((driveId) => {
    setSelectedDriveId(driveId);
    setSelectedDrive(allDrives.find((d) => d.id === driveId) || null);
    setSelectedStudentIds([]);
    setCurrentPage(1);
  }, [allDrives]);`,
  `  const handleDriveChange = useCallback((driveId) => {
    setSelectedDriveId(driveId);
    setSelectedDrive(allDrives.find((d) => d.id === driveId) || null);
    setSelectedStudentIds([]);
    setSelectedStudent(null);
    setIsDetailOpen(false);
    setCurrentPage(1);
  }, [allDrives]);`
);

// In filteredStudents: add defensive check for drive_id if present
const oldFiltered = `      if (selectedCompany && s.company !== selectedCompany) return false;
      if (selectedDepartment && s.department !== selectedDepartment) return false;
      if (selectedBatch && String(s.batch) !== String(selectedBatch)) return false;
      if (activeTab === "nominated" && selectedStatus && s.status !== selectedStatus) return false;
      return true;
    });
  }, [students, searchQuery, selectedCompany, selectedDepartment, selectedBatch, selectedStatus, activeTab]);`;

const newFiltered = `      if (selectedDriveId && s.drive_id && Number(s.drive_id) !== Number(selectedDriveId)) return false;
      if (selectedCompany && s.company !== selectedCompany) return false;
      if (selectedDepartment && s.department !== selectedDepartment) return false;
      if (selectedBatch && String(s.batch) !== String(selectedBatch)) return false;
      if (activeTab === "nominated" && selectedStatus && s.status !== selectedStatus) return false;
      return true;
    });
  }, [students, searchQuery, selectedCompany, selectedDepartment, selectedBatch, selectedStatus, activeTab, selectedDriveId]);`;

if (pageContent.includes(oldFiltered)) {
  pageContent = pageContent.replace(oldFiltered, newFiltered);
  console.log('Updated filteredStudents in StudentNominationPage.jsx');
}

if (isPageCrlf) {
  pageContent = pageContent.replace(/\n/g, '\r\n');
}
fs.writeFileSync(pagePath, pageContent, 'utf8');
console.log('Saved StudentNominationPage.jsx');
