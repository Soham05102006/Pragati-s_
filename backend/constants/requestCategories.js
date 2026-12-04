export const VALID_ROLES = ['student', 'mentor', 'college', 'company', 'admin'];

export const REQUEST_STATUSES = [
  'Submitted',
  'Seen',
  'In Progress',
  'Responded',
  'Resolved',
  'Closed',
];

export const REQUEST_PRIORITIES = ['Low', 'Medium', 'High'];

export const ROLE_REQUEST_PATHS = {
  student: '/student/requests',
  mentor: '/mentor/requests',
  college: '/college/requests',
  company: '/company/requests',
  admin: '/admin/requests',
};

export const ROLE_ALLOWED_TARGET_ROLES = {
  student: ['college', 'mentor', 'admin'],
  college: ['student', 'mentor', 'company', 'admin'],
  mentor: ['student', 'college', 'company', 'admin'],
  company: ['mentor', 'college', 'admin'],
  admin: ['student', 'mentor', 'college', 'company', 'admin'],
};

export const ROLE_REQUEST_CATEGORIES = {
  student: [
    'Academic Issues',
    'Course-Related',
    'Enrollment',
    'Mentorship & Doubts',
    'Project & Assignment',
    'Career Guidance',
    'Examination',
    'Technical Support',
    'Account & Login',
    'Other',
  ],
  college: [
    'Student Communication',
    'Mentor Coordination',
    'Placement & Drive Query',
    'Company Partnership',
    'Notice / Circular',
    'Academic Administration',
    'Technical Support',
    'Other',
  ],
  mentor: [
    'Student Query',
    'Assignment & Course',
    'Assessment & Evaluation',
    'Drive Coordination',
    'Technical Support',
    'Admin Query',
    'Other',
  ],
  company: [
    'Drive Approval',
    'Campus Coordination',
    'Student Nominations',
    'Interview Scheduling',
    'Mentor Training & Evaluation',
    'Account Verification',
    'Dispute / Escalation',
    'Technical Support',
    'Other',
  ],
  admin: [
    'Platform Notice',
    'Announcement',
    'Policy Update',
    'Issue Resolution',
    'Account Verification',
    'Drive Review',
    'System Alert',
    'Support Response',
    'Other',
  ],
};

export const buildRequestNotificationUrl = (role, requestId) => {
  const basePath = ROLE_REQUEST_PATHS[String(role || '').toLowerCase()] || '/student/requests';
  return requestId ? `${basePath}?requestId=${encodeURIComponent(requestId)}` : basePath;
};

