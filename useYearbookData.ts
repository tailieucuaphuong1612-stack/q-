import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGooglePopup,
  signOutAccount,
  testConnection,
} from '../firebase';
import {
  DEFAULT_CLASS_APPEARANCE,
  INITIAL_ALBUMS,
  INITIAL_COMMENTS,
  INITIAL_GUESTBOOK,
  INITIAL_MEMBERS,
  INITIAL_POSTS,
  INITIAL_SEATING_CHARTS,
} from '../data/seedData';
import {
  DEFAULT_USER_SETTINGS,
  type AdminRecord,
  type ClassAppearance,
  type ClassMember,
  type ClassNotification,
  type CloudBackup,
  type CoverPosition,
  type GradeKey,
  type GuestbookNote,
  type MemberAlbum,
  type MemoryPost,
  type PostComment,
  type SeatingChart,
  type UserSecurity,
  type UserSettings,
} from '../types';

const LOCAL_SETTINGS_KEY = 'ky_yeu_10a2_settings_v1';
const LOCAL_APPEARANCE_KEY = 'ky_yeu_10a2_appearance_v1';

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'number') return val;
  return Date.now();
}

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function loadLocalSettings(): Omit<UserSettings, 'ownerId'> {
  try {
    const raw = localStorage.getItem(LOCAL_SETTINGS_KEY);
    if (!raw) return DEFAULT_USER_SETTINGS;
    return { ...DEFAULT_USER_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_USER_SETTINGS;
  }
}

function loadLocalAppearance(): ClassAppearance {
  try {
    const raw = localStorage.getItem(LOCAL_APPEARANCE_KEY);
    if (!raw) return DEFAULT_CLASS_APPEARANCE;
    return { ...DEFAULT_CLASS_APPEARANCE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CLASS_APPEARANCE;
  }
}

export interface ToastNotice {
  id: string;
  title: string;
  body: string;
  kind: 'info' | 'success' | 'error';
}

export function useYearbookData() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isBootstrapAdmin, setIsBootstrapAdmin] = useState(false);
  const [syncReady, setSyncReady] = useState(false);

  const [members, setMembers] = useState<ClassMember[]>(INITIAL_MEMBERS);
  const [albums, setAlbums] = useState<MemberAlbum[]>(INITIAL_ALBUMS);
  const [posts, setPosts] = useState<MemoryPost[]>(INITIAL_POSTS);
  const [seatingCharts, setSeatingCharts] = useState<SeatingChart[]>(INITIAL_SEATING_CHARTS);
  const [notifications, setNotifications] = useState<ClassNotification[]>([]);
  const [backups, setBackups] = useState<CloudBackup[]>([]);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());

  const [settings, setSettings] = useState<Omit<UserSettings, 'ownerId'>>(loadLocalSettings);
  const [classAppearance, setClassAppearance] = useState<ClassAppearance>(loadLocalAppearance);
  const [security, setSecurity] = useState<UserSecurity | null>(null);
  const [twoFactorSessionUnlocked, setTwoFactorSessionUnlocked] = useState(true);

  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const seededOnceRef = useRef(false);
  const initialNotifLoadedRef = useRef(false);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const appearanceRef = useRef(classAppearance);
  appearanceRef.current = classAppearance;
  const hasCloudAppearanceRef = useRef(false);

  const pushToast = useCallback((title: string, body: string, kind: 'info' | 'success' | 'error' = 'info') => {
    const id = makeSafeId('toast');
    setToasts((prev) => [{ id, title, body, kind }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Apply theme, dark mode, surface tone, font scale, and heading font to <html>
  useEffect(() => {
    const html = document.documentElement;
    if (settings.darkMode) {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
    html.setAttribute('data-accent', settings.accentTheme);
    html.setAttribute('data-surface', settings.surfaceTone);
    html.setAttribute('data-font-scale', settings.fontScale);
    html.setAttribute('data-heading-font', settings.headingFont || 'editorial');

    try {
      localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota issues
    }
  }, [settings]);

  // Cache class appearance locally for instant load & offline viewing
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_APPEARANCE_KEY, JSON.stringify(classAppearance));
    } catch {
      // Ignore storage quota issues
    }
  }, [classAppearance]);

  // Startup Firestore connectivity check
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setIsAdmin(false);
        setIsBootstrapAdmin(false);
        setSecurity(null);
        setTwoFactorSessionUnlocked(true);
        setMembers(INITIAL_MEMBERS);
        setAlbums(INITIAL_ALBUMS);
        setPosts(INITIAL_POSTS);
        setSeatingCharts(INITIAL_SEATING_CHARTS);
        setNotifications([]);
        setBackups([]);
        setAdmins([]);
        setLikedPostIds(new Set());
        setSyncReady(false);
        initialNotifLoadedRef.current = false;
        seenNotifIdsRef.current.clear();
        return;
      }

      const bootstrap =
        nextUser.emailVerified &&
        nextUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
      setIsBootstrapAdmin(bootstrap);

      try {
        const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
        setIsAdmin(bootstrap || adminSnap.exists());
      } catch {
        setIsAdmin(bootstrap);
      }
    });
    return () => unsub();
  }, []);

  // Seed initial 10A2 monograph records into Firestore on first authenticated boot if empty
  const ensureInitialSeed = useCallback(async (currentUser: User) => {
    if (seededOnceRef.current || !currentUser.emailVerified) return;
    seededOnceRef.current = true;
    try {
      const existingMembers = await getDocs(
        query(collection(db, 'members'), where('classCode', '==', '10A2'))
      );
      if (!existingMembers.empty) return;

      // Step 1: Commit members first so album Master Gate `exists(/members/{memberId})` passes
      const memberBatch = writeBatch(db);
      for (const m of INITIAL_MEMBERS) {
        memberBatch.set(doc(db, 'members', m.id), {
          classCode: '10A2',
          rollNumber: m.rollNumber,
          fullName: m.fullName,
          nickname: m.nickname,
          roleTitle: m.roleTitle,
          bio: m.bio,
          quote: m.quote,
          birthDayLabel: m.birthDayLabel,
          avatarUrl: m.avatarUrl,
          accentSeed: m.accentSeed,
          linkedUid: '',
          createdBy: currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await memberBatch.commit();

      // Step 2: Commit albums & posts
      const contentBatch = writeBatch(db);
      for (const alb of INITIAL_ALBUMS) {
        contentBatch.set(doc(db, 'albums', alb.id), {
          classCode: '10A2',
          memberId: alb.memberId,
          memberName: alb.memberName,
          title: alb.title,
          description: alb.description,
          coverUrl: alb.coverUrl,
          visibility: 'class',
          ownerId: currentUser.uid,
          ownerName: alb.ownerName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const p of INITIAL_POSTS) {
        contentBatch.set(doc(db, 'posts', p.id), {
          classCode: '10A2',
          title: p.title,
          caption: p.caption,
          mediaType: p.mediaType,
          mediaUrl: p.mediaUrl,
          posterUrl: p.posterUrl,
          category: p.category,
          eventDate: p.eventDate,
          location: p.location,
          albumId: p.albumId,
          memberId: p.memberId,
          memberName: p.memberName,
          tags: p.tags,
          authorId: currentUser.uid,
          authorName: p.authorName,
          status: 'approved',
          likesCount: 0,
          commentsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await contentBatch.commit();
    } catch (err) {
      console.warn('Seed skip/error:', err);
    }

    // Seed 3-year seating charts independently so existing workspaces also receive them
    try {
      const existingCharts = await getDocs(
        query(collection(db, 'seatingCharts'), where('classCode', '==', '10A2'))
      );
      if (existingCharts.empty) {
        const seatBatch = writeBatch(db);
        for (const ch of INITIAL_SEATING_CHARTS) {
          seatBatch.set(doc(db, 'seatingCharts', ch.id), {
            classCode: '10A2',
            grade: ch.grade,
            schoolYear: ch.schoolYear,
            classLabel: ch.classLabel,
            roomName: ch.roomName,
            homeroomTeacher: ch.homeroomTeacher,
            semesterNote: ch.semesterNote,
            rows: ch.rows,
            seats: ch.seats,
            seatNotes: ch.seatNotes,
            updatedBy: currentUser.uid,
            updatedByName: (currentUser.displayName || ch.updatedByName || 'Thành viên 10A2').slice(0, 80),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await seatBatch.commit();
      }
    } catch (err) {
      console.warn('Seating seed skip/error:', err);
    }
  }, []);

  // Real-time Firestore subscriptions (only when authenticated)
  useEffect(() => {
    if (!authReady || !user) return;

    void ensureInitialSeed(user);

    const unsubs: Array<() => void> = [];

    // 1. User Private Settings
    const settingsPath = `users/${user.uid}/private/settings`;
    unsubs.push(
      onSnapshot(
        doc(db, 'users', user.uid, 'private', 'settings'),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            setSettings((prev) => ({
              ...prev,
              darkMode: Boolean(d.darkMode),
              accentTheme: d.accentTheme || prev.accentTheme,
              surfaceTone: d.surfaceTone || prev.surfaceTone,
              fontScale: d.fontScale || prev.fontScale,
              heroLayout: d.heroLayout === 'banner' ? 'banner' : 'split',
              headingFont: d.headingFont === 'modern' ? 'modern' : 'editorial',
              notifyNewPosts: Boolean(d.notifyNewPosts),
              notifyComments: Boolean(d.notifyComments),
              notifyAlbums: Boolean(d.notifyAlbums),
              notifyAnnouncements: Boolean(d.notifyAnnouncements),
              browserPushEnabled: Boolean(d.browserPushEnabled),
              autoCloudBackup: Boolean(d.autoCloudBackup),
              lastReadNotificationMs: Number(d.lastReadNotificationMs || 0),
            }));
          }
        },
        (err) => {
          if (!String(err).includes('permission-denied')) {
            handleFirestoreError(err, OperationType.GET, settingsPath);
          }
        }
      )
    );

    // 2. User Private 2FA Security
    const securityPath = `users/${user.uid}/private/security`;
    unsubs.push(
      onSnapshot(
        doc(db, 'users', user.uid, 'private', 'security'),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            const sec: UserSecurity = {
              ownerId: d.ownerId,
              twoFactorEnabled: Boolean(d.twoFactorEnabled),
              totpSecret: String(d.totpSecret || ''),
              recoveryCodeHashes: Array.isArray(d.recoveryCodeHashes) ? d.recoveryCodeHashes : [],
              lastVerifiedMs: Number(d.lastVerifiedMs || 0),
            };
            setSecurity(sec);
            // If 2FA is enabled and session has not been verified within 12 hours, lock sensitive gate
            const twelveHours = 12 * 60 * 60 * 1000;
            if (sec.twoFactorEnabled && Date.now() - sec.lastVerifiedMs > twelveHours) {
              setTwoFactorSessionUnlocked(false);
            }
          } else {
            setSecurity({
              ownerId: user.uid,
              twoFactorEnabled: false,
              totpSecret: '',
              recoveryCodeHashes: [],
              lastVerifiedMs: 0,
            });
            setTwoFactorSessionUnlocked(true);
          }
        },
        (err) => {
          if (!String(err).includes('permission-denied')) {
            handleFirestoreError(err, OperationType.GET, securityPath);
          }
        }
      )
    );

    // 3. Members real-time
    unsubs.push(
      onSnapshot(
        query(collection(db, 'members'), where('classCode', '==', '10A2')),
        (snap) => {
          if (!snap.empty) {
            const list: ClassMember[] = snap.docs
              .map((d) => {
                const v = d.data();
                return {
                  id: d.id,
                  classCode: '10A2' as const,
                  rollNumber: String(v.rollNumber || '00'),
                  fullName: String(v.fullName || ''),
                  nickname: String(v.nickname || ''),
                  roleTitle: String(v.roleTitle || ''),
                  bio: String(v.bio || ''),
                  quote: String(v.quote || ''),
                  birthDayLabel: String(v.birthDayLabel || ''),
                  avatarUrl: String(v.avatarUrl || ''),
                  accentSeed: String(v.accentSeed || '#be123c'),
                  linkedUid: String(v.linkedUid || ''),
                  createdBy: String(v.createdBy || ''),
                  createdAtMs: timestampToMs(v.createdAt),
                };
              })
              .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber, 'vi'));
            setMembers(list);
          }
          setSyncReady(true);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'members')
      )
    );

    // 4. Albums real-time (class public albums + user's own private albums)
    const publicAlbumsMap = new Map<string, MemberAlbum>();
    const ownAlbumsMap = new Map<string, MemberAlbum>();
    const syncMergedAlbums = () => {
      const merged = new Map<string, MemberAlbum>([...publicAlbumsMap, ...ownAlbumsMap]);
      if (merged.size > 0) {
        setAlbums(Array.from(merged.values()).sort((a, b) => b.createdAtMs - a.createdAtMs));
      }
    };

    const mapAlbumDoc = (d: { id: string; data: () => Record<string, unknown> }): MemberAlbum => {
      const v = d.data();
      return {
        id: d.id,
        classCode: '10A2',
        memberId: String(v.memberId || ''),
        memberName: String(v.memberName || ''),
        title: String(v.title || ''),
        description: String(v.description || ''),
        coverUrl: String(v.coverUrl || ''),
        visibility: v.visibility === 'private' ? 'private' : 'class',
        ownerId: String(v.ownerId || ''),
        ownerName: String(v.ownerName || ''),
        createdAtMs: timestampToMs(v.createdAt),
      };
    };

    unsubs.push(
      onSnapshot(
        query(collection(db, 'albums'), where('classCode', '==', '10A2'), where('visibility', '==', 'class')),
        (snap) => {
          publicAlbumsMap.clear();
          snap.docs.forEach((d) => publicAlbumsMap.set(d.id, mapAlbumDoc(d)));
          syncMergedAlbums();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'albums')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'albums'), where('classCode', '==', '10A2'), where('ownerId', '==', user.uid)),
        (snap) => {
          ownAlbumsMap.clear();
          snap.docs.forEach((d) => ownAlbumsMap.set(d.id, mapAlbumDoc(d)));
          syncMergedAlbums();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'albums')
      )
    );

    // 5. Posts real-time
    const postsQuery = isBootstrapAdmin
      ? query(collection(db, 'posts'), where('classCode', '==', '10A2'))
      : query(collection(db, 'posts'), where('classCode', '==', '10A2'), where('status', '==', 'approved'));

    unsubs.push(
      onSnapshot(
        postsQuery,
        (snap) => {
          if (!snap.empty) {
            const list: MemoryPost[] = snap.docs
              .map((d) => {
                const v = d.data();
                return {
                  id: d.id,
                  classCode: '10A2' as const,
                  title: String(v.title || ''),
                  caption: String(v.caption || ''),
                  mediaType: (v.mediaType === 'video' ? 'video' : 'image') as 'image' | 'video',
                  mediaUrl: String(v.mediaUrl || ''),
                  posterUrl: String(v.posterUrl || ''),
                  category: String(v.category || 'Lớp học'),
                  eventDate: String(v.eventDate || ''),
                  location: String(v.location || ''),
                  albumId: String(v.albumId || ''),
                  memberId: String(v.memberId || ''),
                  memberName: String(v.memberName || ''),
                  tags: Array.isArray(v.tags) ? v.tags.map(String) : [],
                  authorId: String(v.authorId || ''),
                  authorName: String(v.authorName || ''),
                  status: (v.status === 'hidden' ? 'hidden' : 'approved') as 'approved' | 'hidden',
                  likesCount: Number(v.likesCount || 0),
                  commentsCount: Number(v.commentsCount || 0),
                  createdAtMs: timestampToMs(v.createdAt),
                };
              })
              .sort((a, b) => b.createdAtMs - a.createdAtMs);
            setPosts(list);
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'posts')
      )
    );

    // 6. Real-Time Class Notifications & Personalized Push Alerts
    unsubs.push(
      onSnapshot(
        query(collection(db, 'classNotifications'), where('classCode', '==', '10A2')),
        (snap) => {
          const list: ClassNotification[] = snap.docs
            .map((d) => {
              const v = d.data();
              return {
                id: d.id,
                classCode: '10A2' as const,
                type: (v.type || 'new_post') as ClassNotification['type'],
                title: String(v.title || ''),
                body: String(v.body || ''),
                targetPostId: String(v.targetPostId || ''),
                targetMemberId: String(v.targetMemberId || ''),
                targetRecipientId: String(v.targetRecipientId || ''),
                actorId: String(v.actorId || ''),
                actorName: String(v.actorName || ''),
                createdAtMs: timestampToMs(v.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs)
            .slice(0, 40);

          if (!initialNotifLoadedRef.current) {
            list.forEach((n) => seenNotifIdsRef.current.add(n.id));
            initialNotifLoadedRef.current = true;
          } else {
            const curSettings = settingsRef.current;
            list.forEach((n) => {
              if (seenNotifIdsRef.current.has(n.id)) return;
              seenNotifIdsRef.current.add(n.id);
              if (n.actorId === user.uid) return;
              if (n.targetRecipientId && n.targetRecipientId !== user.uid) return;

              const allowed =
                (n.type === 'new_post' && curSettings.notifyNewPosts) ||
                (n.type === 'comment' && curSettings.notifyComments) ||
                (n.type === 'new_album' && curSettings.notifyAlbums) ||
                (n.type === 'announcement' && curSettings.notifyAnnouncements);

              if (allowed) {
                pushToast(n.title, n.body, 'info');
                if (
                  curSettings.browserPushEnabled &&
                  typeof Notification !== 'undefined' &&
                  Notification.permission === 'granted'
                ) {
                  try {
                    new Notification(n.title, {
                      body: n.body,
                      icon: '/pwa-192x192.png',
                      tag: n.id,
                    });
                  } catch {
                    // Browser blocks Notification constructor in some iframe contexts
                  }
                }
              }
            });
          }

          setNotifications(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'classNotifications')
      )
    );

    // 7. Cloud Backups real-time
    const backupsQuery = isBootstrapAdmin
      ? query(collection(db, 'backups'), where('classCode', '==', '10A2'))
      : query(collection(db, 'backups'), where('classCode', '==', '10A2'), where('createdBy', '==', user.uid));

    unsubs.push(
      onSnapshot(
        backupsQuery,
        (snap) => {
          const list: CloudBackup[] = snap.docs
            .map((d) => {
              const v = d.data();
              return {
                id: d.id,
                classCode: '10A2' as const,
                label: String(v.label || ''),
                triggerType: (v.triggerType === 'auto' ? 'auto' : 'manual') as 'auto' | 'manual',
                memberCount: Number(v.memberCount || 0),
                albumCount: Number(v.albumCount || 0),
                postCount: Number(v.postCount || 0),
                summary: String(v.summary || ''),
                createdBy: String(v.createdBy || ''),
                createdByName: String(v.createdByName || ''),
                createdAtMs: timestampToMs(v.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setBackups(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'backups')
      )
    );

    // 8. Admin list (for bootstrap admin)
    if (isBootstrapAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'admins'),
          (snap) => {
            setAdmins(
              snap.docs.map((d) => {
                const v = d.data();
                return {
                  id: d.id,
                  uid: String(v.uid || d.id),
                  displayName: String(v.displayName || ''),
                  grantedBy: String(v.grantedBy || ''),
                  createdAtMs: timestampToMs(v.createdAt),
                };
              })
            );
          },
          () => {
            // Non-bootstrap admins don't list all admins
          }
        )
      );
    }

    // 9. 3-Year Classroom Seating Charts real-time
    unsubs.push(
      onSnapshot(
        query(collection(db, 'seatingCharts'), where('classCode', '==', '10A2')),
        (snap) => {
          if (!snap.empty) {
            const list: SeatingChart[] = snap.docs
              .map((d) => {
                const v = d.data();
                const gradeVal = (v.grade === '11' || v.grade === '12' ? v.grade : '10') as GradeKey;
                return {
                  id: d.id,
                  classCode: '10A2' as const,
                  grade: gradeVal,
                  schoolYear: String(v.schoolYear || ''),
                  classLabel: String(v.classLabel || `Lớp ${gradeVal}A2`),
                  roomName: String(v.roomName || ''),
                  homeroomTeacher: String(v.homeroomTeacher || ''),
                  semesterNote: String(v.semesterNote || ''),
                  rows: Number(v.rows || 5),
                  seats: (v.seats && typeof v.seats === 'object' ? v.seats : {}) as Record<string, string>,
                  seatNotes: (v.seatNotes && typeof v.seatNotes === 'object' ? v.seatNotes : {}) as Record<string, string>,
                  updatedBy: String(v.updatedBy || ''),
                  updatedByName: String(v.updatedByName || ''),
                  createdAtMs: timestampToMs(v.createdAt),
                  updatedAtMs: timestampToMs(v.updatedAt),
                };
              })
              .sort((a, b) => Number(a.grade) - Number(b.grade));
            setSeatingCharts(list);
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'seatingCharts')
      )
    );

    // 10. Shared Class Cover & Appearance real-time
    unsubs.push(
      onSnapshot(
        query(collection(db, 'classAppearance'), where('classCode', '==', '10A2')),
        (snap) => {
          const mainDoc = snap.docs.find((d) => d.id === '10A2') || snap.docs[0];
          if (mainDoc) {
            hasCloudAppearanceRef.current = true;
            const v = mainDoc.data();
            const pos: CoverPosition =
              v.coverPosition === 'top' || v.coverPosition === 'bottom' ? v.coverPosition : 'center';
            setClassAppearance({
              id: mainDoc.id,
              classCode: '10A2',
              coverImageUrl: String(v.coverImageUrl || DEFAULT_CLASS_APPEARANCE.coverImageUrl),
              coverPosition: pos,
              coverKicker: String(v.coverKicker ?? DEFAULT_CLASS_APPEARANCE.coverKicker),
              coverCaption: String(v.coverCaption ?? DEFAULT_CLASS_APPEARANCE.coverCaption),
              heroTitle: String(v.heroTitle ?? DEFAULT_CLASS_APPEARANCE.heroTitle),
              heroSubtitle: String(v.heroSubtitle ?? DEFAULT_CLASS_APPEARANCE.heroSubtitle),
              updatedBy: String(v.updatedBy || ''),
              updatedByName: String(v.updatedByName || ''),
              updatedAtMs: timestampToMs(v.updatedAt),
            });
          } else {
            hasCloudAppearanceRef.current = false;
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'classAppearance')
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, user, isBootstrapAdmin, ensureInitialSeed, pushToast]);

  // Personalized notifications filtered by user preferences
  const personalizedNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (n.targetRecipientId && user && n.targetRecipientId !== user.uid) return false;
      if (n.type === 'new_post' && !settings.notifyNewPosts) return false;
      if (n.type === 'comment' && !settings.notifyComments) return false;
      if (n.type === 'new_album' && !settings.notifyAlbums) return false;
      if (n.type === 'announcement' && !settings.notifyAnnouncements) return false;
      return true;
    });
  }, [notifications, settings, user]);

  const unreadNotificationsCount = useMemo(() => {
    return personalizedNotifications.filter(
      (n) => n.createdAtMs > settings.lastReadNotificationMs && (!user || n.actorId !== user.uid)
    ).length;
  }, [personalizedNotifications, settings.lastReadNotificationMs, user]);

  // Save User Settings
  const updateUserSettings = useCallback(
    async (partial: Partial<Omit<UserSettings, 'ownerId'>>) => {
      const next = { ...settingsRef.current, ...partial };
      setSettings(next);
      if (!user || !user.emailVerified) return;

      const path = `users/${user.uid}/private/settings`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'private', 'settings'), {
          ownerId: user.uid,
          darkMode: Boolean(next.darkMode),
          accentTheme: next.accentTheme,
          surfaceTone: next.surfaceTone,
          fontScale: next.fontScale,
          heroLayout: next.heroLayout || 'split',
          headingFont: next.headingFont || 'editorial',
          notifyNewPosts: Boolean(next.notifyNewPosts),
          notifyComments: Boolean(next.notifyComments),
          notifyAlbums: Boolean(next.notifyAlbums),
          notifyAnnouncements: Boolean(next.notifyAnnouncements),
          browserPushEnabled: Boolean(next.browserPushEnabled),
          autoCloudBackup: Boolean(next.autoCloudBackup),
          lastReadNotificationMs: Number(next.lastReadNotificationMs || 0),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [user]
  );

  // Update Shared Class Cover Photo & Hero Message
  const updateClassAppearance = useCallback(
    async (partial: Partial<Omit<ClassAppearance, 'id' | 'classCode' | 'updatedBy' | 'updatedByName' | 'updatedAtMs'>>) => {
      const next: ClassAppearance = {
        ...appearanceRef.current,
        ...partial,
        coverImageUrl: (partial.coverImageUrl ?? appearanceRef.current.coverImageUrl).trim().slice(0, 450000) || DEFAULT_CLASS_APPEARANCE.coverImageUrl,
        coverPosition: partial.coverPosition ?? appearanceRef.current.coverPosition,
        coverKicker: (partial.coverKicker ?? appearanceRef.current.coverKicker).slice(0, 100),
        coverCaption: (partial.coverCaption ?? appearanceRef.current.coverCaption).slice(0, 160),
        heroTitle: (partial.heroTitle ?? appearanceRef.current.heroTitle).slice(0, 140),
        heroSubtitle: (partial.heroSubtitle ?? appearanceRef.current.heroSubtitle).slice(0, 360),
        updatedBy: user?.uid || 'local',
        updatedByName: (user?.displayName || 'Thành viên 10A2').slice(0, 80),
        updatedAtMs: Date.now(),
      };
      setClassAppearance(next);

      if (!user || !user.emailVerified) {
        pushToast('Đã cập nhật ảnh bìa trên thiết bị này', 'Đăng nhập Google để đồng bộ ảnh bìa mới cho toàn thể lớp 10A2.', 'info');
        return;
      }

      const path = 'classAppearance/10A2';
      try {
        const ref = doc(db, 'classAppearance', '10A2');
        if (hasCloudAppearanceRef.current) {
          await updateDoc(ref, {
            coverImageUrl: next.coverImageUrl,
            coverPosition: next.coverPosition,
            coverKicker: next.coverKicker,
            coverCaption: next.coverCaption,
            heroTitle: next.heroTitle,
            heroSubtitle: next.heroSubtitle,
            updatedBy: user.uid,
            updatedByName: next.updatedByName,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            classCode: '10A2',
            coverImageUrl: next.coverImageUrl,
            coverPosition: next.coverPosition,
            coverKicker: next.coverKicker,
            coverCaption: next.coverCaption,
            heroTitle: next.heroTitle,
            heroSubtitle: next.heroSubtitle,
            updatedBy: user.uid,
            updatedByName: next.updatedByName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          hasCloudAppearanceRef.current = true;
        }
        pushToast('Đã cập nhật ảnh bìa lớp 10A2', 'Ảnh bìa mới đã được đồng bộ thời gian thực tới cả lớp.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [user, pushToast]
  );

  // Save 2FA Security Config
  const updateUserSecurity = useCallback(
    async (next: Omit<UserSecurity, 'ownerId' | 'updatedAt'>) => {
      if (!user || !user.emailVerified) return;
      const path = `users/${user.uid}/private/security`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'private', 'security'), {
          ownerId: user.uid,
          twoFactorEnabled: Boolean(next.twoFactorEnabled),
          totpSecret: String(next.totpSecret || '').slice(0, 64),
          recoveryCodeHashes: next.recoveryCodeHashes.slice(0, 10),
          lastVerifiedMs: Number(next.lastVerifiedMs || Date.now()),
          updatedAt: serverTimestamp(),
        });
        setTwoFactorSessionUnlocked(true);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [user]
  );

  // Trigger Cloud Backup Snapshot
  const createCloudBackup = useCallback(
    async (triggerType: 'auto' | 'manual', label?: string) => {
      if (!user || !user.emailVerified) return;
      const backupId = makeSafeId('bkp');
      const path = `backups/${backupId}`;
      try {
        await setDoc(doc(db, 'backups', backupId), {
          classCode: '10A2',
          label: (
            label ||
            (triggerType === 'auto'
              ? `Sao lưu tự động ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
              : `Bản sao lưu thủ công ${new Date().toLocaleDateString('vi-VN')}`)
          ).slice(0, 120),
          triggerType,
          memberCount: members.length,
          albumCount: albums.length,
          postCount: posts.length,
          summary: `Đồng bộ ${members.length} thành viên, ${albums.length} album và ${posts.length} khoảnh khắc lớp 10A2.`,
          createdBy: user.uid,
          createdByName: (user.displayName || 'Thành viên 10A2').slice(0, 80),
          createdAt: serverTimestamp(),
        });
        if (triggerType === 'manual') {
          pushToast('Sao lưu đám mây thành công', 'Dữ liệu kỷ yếu lớp 10A2 đã được đồng bộ an toàn.', 'success');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user, members.length, albums.length, posts.length, pushToast]
  );

  // Helper to emit a class notification
  const emitNotification = useCallback(
    async (payload: {
      type: ClassNotification['type'];
      title: string;
      body: string;
      targetPostId?: string;
      targetMemberId?: string;
      targetRecipientId?: string;
    }) => {
      if (!user || !user.emailVerified) return;
      const notifId = makeSafeId('ntf');
      try {
        await setDoc(doc(db, 'classNotifications', notifId), {
          classCode: '10A2',
          type: payload.type,
          title: payload.title.slice(0, 140),
          body: payload.body.slice(0, 360),
          targetPostId: (payload.targetPostId || '').slice(0, 128),
          targetMemberId: (payload.targetMemberId || '').slice(0, 128),
          targetRecipientId: (payload.targetRecipientId || '').slice(0, 128),
          actorId: user.uid,
          actorName: (user.displayName || 'Thành viên 10A2').slice(0, 80),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Notification emit warning:', err);
      }
    },
    [user]
  );

  // Create Memory Post (Photo or Video)
  const createMemoryPost = useCallback(
    async (input: {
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
    }) => {
      if (!user || !user.emailVerified) {
        pushToast('Cần đăng nhập', 'Vui lòng đăng nhập bằng tài khoản Google để đăng tải kỷ niệm.', 'error');
        return;
      }
      const postId = makeSafeId('post');
      const path = `posts/${postId}`;
      const authorName = (user.displayName || 'Thành viên 10A2').slice(0, 80);
      try {
        await setDoc(doc(db, 'posts', postId), {
          classCode: '10A2',
          title: input.title.trim().slice(0, 140),
          caption: input.caption.trim().slice(0, 2000),
          mediaType: input.mediaType,
          mediaUrl: input.mediaUrl.slice(0, 550000),
          posterUrl: input.posterUrl.slice(0, 450000),
          category: input.category.slice(0, 60),
          eventDate: input.eventDate.slice(0, 30),
          location: input.location.trim().slice(0, 100),
          albumId: input.albumId.slice(0, 128),
          memberId: input.memberId.slice(0, 128),
          memberName: input.memberName.slice(0, 80),
          tags: input.tags.filter(Boolean).slice(0, 8),
          authorId: user.uid,
          authorName,
          status: 'approved',
          likesCount: 0,
          commentsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await emitNotification({
          type: 'new_post',
          title: `Bài kỷ niệm mới từ ${authorName}`,
          body: input.title.trim(),
          targetPostId: postId,
          targetMemberId: input.memberId,
        });

        if (settingsRef.current.autoCloudBackup) {
          void createCloudBackup('auto', `Tự động sao lưu sau bài "${input.title.slice(0, 40)}"`);
        }

        pushToast('Đã đăng kỷ niệm mới', 'Khoảnh khắc đã đồng bộ thời gian thực tới cả lớp 10A2.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user, emitNotification, createCloudBackup, pushToast]
  );

  // Toggle Like on Post (Atomic batch matching existsAfter rule)
  const toggleLikePost = useCallback(
    async (post: MemoryPost) => {
      if (!user || !user.emailVerified) {
        pushToast('Cần đăng nhập', 'Đăng nhập để thả tim cho khoảnh khắc này.', 'info');
        return;
      }
      const likeRef = doc(db, 'posts', post.id, 'likes', user.uid);
      const postRef = doc(db, 'posts', post.id);
      try {
        const existingLike = await getDoc(likeRef);
        const batch = writeBatch(db);
        if (existingLike.exists()) {
          batch.delete(likeRef);
          batch.update(postRef, {
            likesCount: increment(-1),
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          setLikedPostIds((prev) => {
            const next = new Set(prev);
            next.delete(post.id);
            return next;
          });
        } else {
          batch.set(likeRef, {
            classCode: '10A2',
            postId: post.id,
            userId: user.uid,
            createdAt: serverTimestamp(),
          });
          batch.update(postRef, {
            likesCount: increment(1),
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          setLikedPostIds((prev) => new Set(prev).add(post.id));
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `posts/${post.id}`);
      }
    },
    [user, pushToast]
  );

  // Subscribe to comments of a selected post
  const subscribePostComments = useCallback(
    (postId: string, onData: (comments: PostComment[]) => void) => {
      if (!user) {
        onData(INITIAL_COMMENTS[postId] || []);
        return () => {};
      }
      const path = `posts/${postId}/comments`;
      return onSnapshot(
        query(collection(db, 'posts', postId, 'comments'), where('classCode', '==', '10A2'), where('postId', '==', postId)),
        (snap) => {
          const list: PostComment[] = snap.docs
            .map((d) => {
              const v = d.data();
              return {
                id: d.id,
                classCode: '10A2' as const,
                postId: String(v.postId || postId),
                authorId: String(v.authorId || ''),
                authorName: String(v.authorName || ''),
                content: String(v.content || ''),
                createdAtMs: timestampToMs(v.createdAt),
              };
            })
            .sort((a, b) => a.createdAtMs - b.createdAtMs);
          onData(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, path)
      );
    },
    [user]
  );

  // Add Comment to Post
  const addPostComment = useCallback(
    async (post: MemoryPost, content: string) => {
      if (!user || !user.emailVerified) {
        pushToast('Cần đăng nhập', 'Đăng nhập Google để gửi bình luận kỷ niệm.', 'error');
        return;
      }
      const trimmed = content.trim().slice(0, 1000);
      if (!trimmed) return;
      const commentId = makeSafeId('cmt');
      const authorName = (user.displayName || 'Thành viên 10A2').slice(0, 80);
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'posts', post.id, 'comments', commentId), {
          classCode: '10A2',
          postId: post.id,
          authorId: user.uid,
          authorName,
          content: trimmed,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'posts', post.id), {
          commentsCount: increment(1),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();

        await emitNotification({
          type: 'comment',
          title: `${authorName} bình luận bài "${post.title.slice(0, 36)}"`,
          body: trimmed,
          targetPostId: post.id,
          targetRecipientId: post.authorId !== user.uid ? post.authorId : '',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `posts/${post.id}/comments/${commentId}`);
      }
    },
    [user, emitNotification, pushToast]
  );

  // Delete Comment
  const deletePostComment = useCallback(
    async (postId: string, commentId: string) => {
      if (!user || !user.emailVerified) return;
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'posts', postId, 'comments', commentId));
        batch.update(doc(db, 'posts', postId), {
          commentsCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `posts/${postId}/comments/${commentId}`);
      }
    },
    [user]
  );

  // Create Member Profile
  const createClassMember = useCallback(
    async (input: {
      rollNumber: string;
      fullName: string;
      nickname: string;
      roleTitle: string;
      bio: string;
      quote: string;
      birthDayLabel: string;
      avatarUrl: string;
    }) => {
      if (!user || !user.emailVerified) {
        pushToast('Cần đăng nhập', 'Vui lòng đăng nhập để thêm hồ sơ thành viên lớp 10A2.', 'error');
        return;
      }
      const memberId = makeSafeId('mem');
      const path = `members/${memberId}`;
      try {
        await setDoc(doc(db, 'members', memberId), {
          classCode: '10A2',
          rollNumber: input.rollNumber.trim().slice(0, 10) || '40',
          fullName: input.fullName.trim().slice(0, 80),
          nickname: input.nickname.trim().slice(0, 60),
          roleTitle: input.roleTitle.trim().slice(0, 60) || 'Thành viên 10A2',
          bio: input.bio.trim().slice(0, 500),
          quote: input.quote.trim().slice(0, 240),
          birthDayLabel: input.birthDayLabel.trim().slice(0, 20),
          avatarUrl: input.avatarUrl.slice(0, 350000),
          accentSeed: '#be123c',
          linkedUid: '',
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushToast('Đã thêm thành viên', `${input.fullName} đã được lưu vào danh bạ lớp 10A2.`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user, pushToast]
  );

  // Create Individual Member Album
  const createMemberAlbum = useCallback(
    async (input: {
      memberId: string;
      memberName: string;
      title: string;
      description: string;
      coverUrl: string;
      visibility: 'class' | 'private';
    }) => {
      if (!user || !user.emailVerified) {
        pushToast('Cần đăng nhập', 'Vui lòng đăng nhập để tạo album riêng cho thành viên.', 'error');
        return;
      }
      const albumId = makeSafeId('alb');
      const path = `albums/${albumId}`;
      const ownerName = (user.displayName || 'Thành viên 10A2').slice(0, 80);
      try {
        await setDoc(doc(db, 'albums', albumId), {
          classCode: '10A2',
          memberId: input.memberId,
          memberName: input.memberName.slice(0, 80),
          title: input.title.trim().slice(0, 120),
          description: input.description.trim().slice(0, 500),
          coverUrl: input.coverUrl.slice(0, 450000),
          visibility: input.visibility,
          ownerId: user.uid,
          ownerName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (input.visibility === 'class') {
          await emitNotification({
            type: 'new_album',
            title: `Album mới cho ${input.memberName}`,
            body: `${ownerName} vừa tạo album "${input.title.trim()}"`,
            targetMemberId: input.memberId,
          });
        }
        pushToast('Đã tạo album thành công', `Album "${input.title}" đã sẵn sàng để thêm ảnh & video.`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user, emitNotification, pushToast]
  );

  // Subscribe to Member Guestbook
  const subscribeMemberGuestbook = useCallback(
    (memberId: string, onData: (notes: GuestbookNote[]) => void) => {
      if (!user) {
        onData(INITIAL_GUESTBOOK[memberId] || []);
        return () => {};
      }
      const path = `members/${memberId}/guestbook`;
      return onSnapshot(
        query(collection(db, 'members', memberId, 'guestbook'), where('classCode', '==', '10A2'), where('memberId', '==', memberId)),
        (snap) => {
          const list: GuestbookNote[] = snap.docs
            .map((d) => {
              const v = d.data();
              return {
                id: d.id,
                classCode: '10A2' as const,
                memberId: String(v.memberId || memberId),
                authorId: String(v.authorId || ''),
                authorName: String(v.authorName || ''),
                message: String(v.message || ''),
                createdAtMs: timestampToMs(v.createdAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          onData(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, path)
      );
    },
    [user]
  );

  // Add Guestbook Note for a Member
  const addGuestbookNote = useCallback(
    async (member: ClassMember, message: string) => {
      if (!user || !user.emailVerified) {
        pushToast('Cần đăng nhập', 'Vui lòng đăng nhập Google để viết lưu bút.', 'error');
        return;
      }
      const trimmed = message.trim().slice(0, 1000);
      if (!trimmed) return;
      const noteId = makeSafeId('gb');
      const authorName = (user.displayName || 'Thành viên 10A2').slice(0, 80);
      try {
        await setDoc(doc(db, 'members', member.id, 'guestbook', noteId), {
          classCode: '10A2',
          memberId: member.id,
          authorId: user.uid,
          authorName,
          message: trimmed,
          createdAt: serverTimestamp(),
        });
        await emitNotification({
          type: 'comment',
          title: `Lưu bút mới dành cho ${member.fullName}`,
          body: `${authorName}: "${trimmed.slice(0, 90)}"`,
          targetMemberId: member.id,
        });
        pushToast('Đã gửi lưu bút', `Lời nhắn đã được lưu vào trang kỷ yếu của ${member.fullName}.`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `members/${member.id}/guestbook/${noteId}`);
      }
    },
    [user, emitNotification, pushToast]
  );

  // Admin Operations
  const moderatePostStatus = useCallback(
    async (postId: string, nextStatus: 'approved' | 'hidden') => {
      if (!user || !isAdmin) return;
      try {
        await updateDoc(doc(db, 'posts', postId), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        pushToast(
          nextStatus === 'hidden' ? 'Đã ẩn bài viết' : 'Đã khôi phục bài viết',
          'Trạng thái hiển thị đã được cập nhật cho cả lớp.',
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `posts/${postId}`);
      }
    },
    [user, isAdmin, pushToast]
  );

  const deletePost = useCallback(
    async (postId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'posts', postId));
        pushToast('Đã xóa bài viết', 'Khoảnh khắc đã được gỡ khỏi thư viện kỷ yếu.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `posts/${postId}`);
      }
    },
    [user, pushToast]
  );

  const deleteAlbum = useCallback(
    async (albumId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'albums', albumId));
        pushToast('Đã xóa album', 'Album đã được gỡ khỏi hệ thống.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `albums/${albumId}`);
      }
    },
    [user, pushToast]
  );

  const grantAdminRole = useCallback(
    async (targetUid: string, displayName: string) => {
      if (!user || !isAdmin) return;
      const cleanUid = targetUid.trim();
      if (!/^[a-zA-Z0-9_-]{4,128}$/.test(cleanUid)) {
        pushToast('Mã UID không hợp lệ', 'UID chỉ gồm chữ cái, số, dấu gạch ngang hoặc gạch dưới.', 'error');
        return;
      }
      try {
        await setDoc(doc(db, 'admins', cleanUid), {
          uid: cleanUid,
          displayName: displayName.trim().slice(0, 80) || 'Quản trị viên 10A2',
          grantedBy: user.uid,
          createdAt: serverTimestamp(),
        });
        pushToast('Đã cấp quyền Quản trị', `${displayName} hiện có quyền quản lý nội dung lớp 10A2.`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `admins/${cleanUid}`);
      }
    },
    [user, isAdmin, pushToast]
  );

  const revokeAdminRole = useCallback(
    async (targetUid: string) => {
      if (!user || !isAdmin) return;
      try {
        await deleteDoc(doc(db, 'admins', targetUid));
        pushToast('Đã thu hồi quyền Quản trị', 'Tài khoản đã trở về vai trò thành viên tiêu chuẩn.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `admins/${targetUid}`);
      }
    },
    [user, isAdmin, pushToast]
  );

  const sendAdminAnnouncement = useCallback(
    async (title: string, body: string) => {
      if (!user || !isAdmin) return;
      await emitNotification({
        type: 'announcement',
        title: title.trim(),
        body: body.trim(),
      });
      pushToast('Đã phát thông báo lớp 10A2', 'Thông báo đã gửi tới tất cả thành viên đang đăng nhập.', 'success');
    },
    [user, isAdmin, emitNotification, pushToast]
  );

  const login = useCallback(async () => {
    try {
      await signInWithGooglePopup();
      pushToast('Đăng nhập thành công', 'Chào mừng bạn trở lại Kỷ Yếu Lớp 10A2.', 'success');
    } catch (err) {
      console.error(err);
      pushToast('Không thể đăng nhập', 'Vui lòng cho phép cửa sổ đăng nhập Google và thử lại.', 'error');
    }
  }, [pushToast]);

  const logout = useCallback(async () => {
    await signOutAccount();
    pushToast('Đã đăng xuất', 'Bạn đang xem ở chế độ khách ngoại tuyến.', 'info');
  }, [pushToast]);

  const markNotificationsRead = useCallback(async () => {
    await updateUserSettings({ lastReadNotificationMs: Date.now() });
  }, [updateUserSettings]);

  const saveSeatingChart = useCallback(
    async (chart: SeatingChart) => {
      // Optimistic local state update (also supports preview mode)
      setSeatingCharts((prev) => prev.map((c) => (c.id === chart.id ? { ...chart, updatedAtMs: Date.now() } : c)));
      if (!user || !user.emailVerified) {
        pushToast('Đã cập nhật tạm thời', 'Đăng nhập Google để đồng bộ sơ đồ lớp lên đám mây cho cả lớp.', 'info');
        return;
      }
      const path = `seatingCharts/${chart.id}`;
      const updaterName = (user.displayName || 'Thành viên 10A2').slice(0, 80);
      const boundedSeats = Object.fromEntries(Object.entries(chart.seats).slice(0, 48));
      const boundedNotes = Object.fromEntries(Object.entries(chart.seatNotes).slice(0, 48));
      try {
        const ref = doc(db, 'seatingCharts', chart.id);
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
          await updateDoc(ref, {
            roomName: chart.roomName.slice(0, 80),
            homeroomTeacher: chart.homeroomTeacher.slice(0, 80),
            semesterNote: chart.semesterNote.slice(0, 240),
            rows: Math.min(6, Math.max(3, chart.rows || 5)),
            seats: boundedSeats,
            seatNotes: boundedNotes,
            updatedBy: user.uid,
            updatedByName: updaterName,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            classCode: '10A2',
            grade: chart.grade,
            schoolYear: chart.schoolYear.slice(0, 40),
            classLabel: chart.classLabel.slice(0, 40),
            roomName: chart.roomName.slice(0, 80),
            homeroomTeacher: chart.homeroomTeacher.slice(0, 80),
            semesterNote: chart.semesterNote.slice(0, 240),
            rows: Math.min(6, Math.max(3, chart.rows || 5)),
            seats: boundedSeats,
            seatNotes: boundedNotes,
            updatedBy: user.uid,
            updatedByName: updaterName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [user, pushToast]
  );

  const exportBackupJson = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      classCode: '10A2',
      members,
      albums,
      posts,
      seatingCharts,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SaoLuu-KyYeu-10A2-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Đã tải tệp sao lưu JSON', 'Bạn có thể lưu giữ tệp này làm bản dự phòng ngoại tuyến.', 'success');
  }, [members, albums, posts, seatingCharts, pushToast]);

  return {
    user,
    authReady,
    isAdmin,
    isBootstrapAdmin,
    syncReady,
    members,
    albums,
    posts,
    seatingCharts,
    notifications: personalizedNotifications,
    unreadNotificationsCount,
    backups,
    admins,
    likedPostIds,
    settings,
    classAppearance,
    security,
    twoFactorSessionUnlocked,
    setTwoFactorSessionUnlocked,
    toasts,
    pushToast,
    dismissToast,
    login,
    logout,
    updateUserSettings,
    updateClassAppearance,
    updateUserSecurity,
    createMemoryPost,
    toggleLikePost,
    subscribePostComments,
    addPostComment,
    deletePostComment,
    createClassMember,
    createMemberAlbum,
    subscribeMemberGuestbook,
    addGuestbookNote,
    moderatePostStatus,
    deletePost,
    deleteAlbum,
    grantAdminRole,
    revokeAdminRole,
    sendAdminAnnouncement,
    createCloudBackup,
    saveSeatingChart,
    exportBackupJson,
    markNotificationsRead,
  };
}
