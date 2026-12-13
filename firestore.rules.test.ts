/**
 * Phase 0 Payload-First Security Test Suite (Dirty Dozen Verification)
 * Run with Firebase Emulator Suite (`@firebase/rules-unit-testing`) when auditing locally.
 */

export interface DirtyDozenCase {
  id: string;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    name: 'Unverified Admin Email Spoof',
    path: 'admins/attacker1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'attacker1', email: 'tailieucuaphuong1612@gmail.com', email_verified: false },
    payload: { uid: 'attacker1', displayName: 'Fake', grantedBy: 'attacker1' },
  },
  {
    id: 'DD-02',
    name: 'Self-Admin Privilege Escalation',
    path: 'admins/student1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student1', email: 'student1@school.edu.vn', email_verified: true },
    payload: { uid: 'student1', displayName: 'Student 1', grantedBy: 'student1' },
  },
  {
    id: 'DD-03',
    name: 'Shadow Ghost Field Injection',
    path: 'posts/post_ghost',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student1', email: 'student1@school.edu.vn', email_verified: true },
    payload: { classCode: '10A2', title: 'Test', authorId: 'student1', isVerified: true },
  },
  {
    id: 'DD-04',
    name: 'Author Identity Spoofing',
    path: 'posts/post_spoof',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student1', email: 'student1@school.edu.vn', email_verified: true },
    payload: { classCode: '10A2', title: 'Spoof', authorId: 'student2' },
  },
  {
    id: 'DD-05',
    name: 'Cross-User 2FA Secret Read (PII/Secret Isolation)',
    path: 'users/student2/private/security',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student1', email: 'student1@school.edu.vn', email_verified: true },
  },
  {
    id: 'DD-06',
    name: 'Cross-User Settings Overwrite',
    path: 'users/student2/private/settings',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student1', email: 'student1@school.edu.vn', email_verified: true },
    payload: { ownerId: 'student2', darkMode: true },
  },
  {
    id: 'DD-07',
    name: 'Client Timestamp Forgery',
    path: 'posts/post_backdated',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student1', email: 'student1@school.edu.vn', email_verified: true },
    payload: { classCode: '10A2', createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 'DD-08',
    name: 'Immutable Author Hijack on Update',
    path: 'posts/existing_post',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student1', email: 'student1@school.edu.vn', email_verified: true },
    payload: { authorId: 'student2' },
  },
  {
    id: 'DD-09',
    name: 'Unauthorized Post Moderation by Non-Admin',
    path: 'posts/student2_post',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student1', email: 'student1@school.edu.vn', email_verified: true },
    payload: { status: 'hidden' },
  },
  {
    id: 'DD-10',
    name: 'Orphaned Comment on Missing Parent Post',
    path: 'posts/missing_post/comments/c1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student1', email: 'student1@school.edu.vn', email_verified: true },
    payload: { classCode: '10A2', postId: 'missing_post', authorId: 'student1', authorName: 'S1', content: 'Hi' },
  },
  {
    id: 'DD-11',
    name: 'Path Variable ID Poisoning',
    path: 'posts/invalid$id!with*badchars',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student1', email: 'student1@school.edu.vn', email_verified: true },
    payload: { classCode: '10A2', title: 'Bad ID' },
  },
  {
    id: 'DD-12',
    name: 'Array Overflow & Value Poisoning',
    path: 'posts/post_overflow',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'student1', email: 'student1@school.edu.vn', email_verified: true },
    payload: { classCode: '10A2', tags: ['1','2','3','4','5','6','7','8','9','10'], likesCount: 'not-a-number' },
  },
];
