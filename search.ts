import type { ClassMember, MemberAlbum, MemoryPost } from '../types';

/**
 * Strips Vietnamese diacritics and normalizes text so queries like
 * "da lat" match "Đà Lạt", "phuong" matches "Phượng", and "10a2" matches "10A2".
 */
export function normalizeVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export interface SearchFilters {
  query: string;
  category: string;
  mediaType: 'all' | 'image' | 'video';
  memberId: string;
  sortBy: 'newest' | 'likes' | 'comments';
}

export function filterAndRankPosts(posts: MemoryPost[], filters: SearchFilters): MemoryPost[] {
  const tokens = normalizeVietnamese(filters.query)
    .split(/\s+/)
    .filter(Boolean);

  const filtered = posts.filter((post) => {
    if (filters.category !== 'Tất cả' && post.category !== filters.category) {
      return false;
    }
    if (filters.mediaType !== 'all' && post.mediaType !== filters.mediaType) {
      return false;
    }
    if (filters.memberId !== 'all' && post.memberId !== filters.memberId) {
      return false;
    }
    if (tokens.length === 0) return true;

    const haystack = normalizeVietnamese(
      [
        post.title,
        post.caption,
        post.category,
        post.location,
        post.memberName,
        post.authorName,
        post.eventDate,
        ...post.tags,
      ].join(' ')
    );

    return tokens.every((token) => haystack.includes(token));
  });

  return [...filtered].sort((a, b) => {
    if (filters.sortBy === 'likes') {
      return b.likesCount - a.likesCount || b.createdAtMs - a.createdAtMs;
    }
    if (filters.sortBy === 'comments') {
      return b.commentsCount - a.commentsCount || b.createdAtMs - a.createdAtMs;
    }
    return b.createdAtMs - a.createdAtMs;
  });
}

export function searchMembers(members: ClassMember[], query: string): ClassMember[] {
  const tokens = normalizeVietnamese(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return members;

  return members.filter((member) => {
    const haystack = normalizeVietnamese(
      [
        member.rollNumber,
        member.fullName,
        member.nickname,
        member.roleTitle,
        member.bio,
        member.quote,
        member.birthDayLabel,
      ].join(' ')
    );
    return tokens.every((token) => haystack.includes(token));
  });
}

export function searchAlbums(albums: MemberAlbum[], query: string): MemberAlbum[] {
  const tokens = normalizeVietnamese(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return albums;

  return albums.filter((album) => {
    const haystack = normalizeVietnamese(
      [album.title, album.description, album.memberName, album.ownerName].join(' ')
    );
    return tokens.every((token) => haystack.includes(token));
  });
}

export function formatVietnameseDate(ms: number): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

export function formatVietnameseDateTime(ms: number): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}
