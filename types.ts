export type AccentTheme = 'cinnabar' | 'cobalt' | 'amber' | 'forest' | 'ink' | 'plum' | 'teal';
export type SurfaceTone = 'paper' | 'crisp' | 'slate' | 'warm';
export type FontScale = 'sm' | 'md' | 'lg';
export type HeroLayout = 'split' | 'banner';
export type HeadingFont = 'editorial' | 'modern';
export type CoverPosition = 'center' | 'top' | 'bottom';
export type AppSection = 'gallery' | 'members' | 'seating' | 'albums' | 'settings' | 'admin';
export type GradeKey = '10' | '11' | '12';

export interface UserSettings {
  ownerId: string;
  darkMode: boolean;
  accentTheme: AccentTheme;
  surfaceTone: SurfaceTone;
  fontScale: FontScale;
  heroLayout: HeroLayout;
  headingFont: HeadingFont;
  notifyNewPosts: boolean;
  notifyComments: boolean;
  notifyAlbums: boolean;
  notifyAnnouncements: boolean;
  browserPushEnabled: boolean;
  autoCloudBackup: boolean;
  lastReadNotificationMs: number;
  updatedAt?: unknown;
}

export interface ClassAppearance {
  id: string;
  classCode: '10A2';
  coverImageUrl: string;
  coverPosition: CoverPosition;
  coverKicker: string;
  coverCaption: string;
  heroTitle: string;
  heroSubtitle: string;
  updatedBy: string;
  updatedByName: string;
  updatedAtMs: number;
}

export interface UserSecurity {
  ownerId: string;
  twoFactorEnabled: boolean;
  totpSecret: string;
  recoveryCodeHashes: string[];
  lastVerifiedMs: number;
  updatedAt?: unknown;
}

export interface ClassMember {
  id: string;
  classCode: '10A2';
  rollNumber: string;
  fullName: string;
  nickname: string;
  roleTitle: string;
  bio: string;
  quote: string;
  birthDayLabel: string;
  avatarUrl: string;
  accentSeed: string;
  linkedUid: string;
  createdBy: string;
  createdAtMs: number;
}

export interface GuestbookNote {
  id: string;
  classCode: '10A2';
  memberId: string;
  authorId: string;
  authorName: string;
  message: string;
  createdAtMs: number;
}

export interface MemberAlbum {
  id: string;
  classCode: '10A2';
  memberId: string;
  memberName: string;
  title: string;
  description: string;
  coverUrl: string;
  visibility: 'class' | 'private';
  ownerId: string;
  ownerName: string;
  createdAtMs: number;
}

export interface MemoryPost {
  id: string;
  classCode: '10A2';
  title: string;
  caption: string;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  posterUrl: string;
  category: string;
  eventDate: string;
  location: string;
  albumId: string;
  memberId: string;
  memberName: string;
  tags: string[];
  authorId: string;
  authorName: string;
  status: 'approved' | 'hidden';
  likesCount: number;
  commentsCount: number;
  createdAtMs: number;
}

export interface PostComment {
  id: string;
  classCode: '10A2';
  postId: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAtMs: number;
}

export interface ClassNotification {
  id: string;
  classCode: '10A2';
  type: 'new_post' | 'comment' | 'new_album' | 'announcement';
  title: string;
  body: string;
  targetPostId: string;
  targetMemberId: string;
  targetRecipientId: string;
  actorId: string;
  actorName: string;
  createdAtMs: number;
}

export interface CloudBackup {
  id: string;
  classCode: '10A2';
  label: string;
  triggerType: 'auto' | 'manual';
  memberCount: number;
  albumCount: number;
  postCount: number;
  summary: string;
  createdBy: string;
  createdByName: string;
  createdAtMs: number;
}

export interface AdminRecord {
  id: string;
  uid: string;
  displayName: string;
  grantedBy: string;
  createdAtMs: number;
}

export interface SeatingChart {
  id: string;
  classCode: '10A2';
  grade: GradeKey;
  schoolYear: string;
  classLabel: string;
  roomName: string;
  homeroomTeacher: string;
  semesterNote: string;
  rows: number;
  /** Map of seatKey ("c{0..3}_r{0..4}_s{0..1}") -> "memberId|FullName" or "custom|Name" */
  seats: Record<string, string>;
  /** Map of seatKey -> short nostalgic note */
  seatNotes: Record<string, string>;
  updatedBy: string;
  updatedByName: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export const DEFAULT_USER_SETTINGS: Omit<UserSettings, 'ownerId'> = {
  darkMode: false,
  accentTheme: 'cinnabar',
  surfaceTone: 'paper',
  fontScale: 'md',
  heroLayout: 'split',
  headingFont: 'editorial',
  notifyNewPosts: true,
  notifyComments: true,
  notifyAlbums: true,
  notifyAnnouncements: true,
  browserPushEnabled: false,
  autoCloudBackup: true,
  lastReadNotificationMs: 0,
};
