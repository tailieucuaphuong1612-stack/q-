import React, { useEffect, useState } from 'react';
import { FileDown, FolderPlus, Plus, Send, X } from 'lucide-react';
import type { ClassMember, GuestbookNote, MemberAlbum, MemoryPost } from '../types';
import { formatVietnameseDate } from '../utils/search';
import { exportMemberAlbumPdf } from '../utils/pdfExport';
import { SafeMediaImage } from './SafeMediaImage';

interface MemberDetailModalProps {
  member: ClassMember | null;
  onClose: () => void;
  albums: MemberAlbum[];
  posts: MemoryPost[];
  currentUid: string | null;
  subscribeGuestbook: (memberId: string, onData: (notes: GuestbookNote[]) => void) => () => void;
  onAddGuestbookNote: (member: ClassMember, message: string) => Promise<void>;
  onOpenCreateAlbum: (memberId: string) => void;
  onOpenUploadForMember: (memberId: string, albumId?: string) => void;
  onSelectPost: (post: MemoryPost) => void;
}

export const MemberDetailModal: React.FC<MemberDetailModalProps> = ({
  member,
  onClose,
  albums,
  posts,
  currentUid,
  subscribeGuestbook,
  onAddGuestbookNote,
  onOpenCreateAlbum,
  onOpenUploadForMember,
  onSelectPost,
}) => {
  const [notes, setNotes] = useState<GuestbookNote[]>([]);
  const [noteDraft, setNoteDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!member) return;
    const unsub = subscribeGuestbook(member.id, setNotes);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      unsub();
      window.removeEventListener('keydown', onKey);
    };
  }, [member, subscribeGuestbook, onClose]);

  if (!member) return null;

  const memberAlbums = albums.filter((a) => a.memberId === member.id);
  const memberPosts = posts.filter((p) => p.memberId === member.id && p.status === 'approved');

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      await exportMemberAlbumPdf(member, memberAlbums, memberPosts, notes);
    } finally {
      setExporting(false);
    }
  };

  const handleSendNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteDraft.trim()) return;
    setSending(true);
    try {
      await onAddGuestbookNote(member, noteDraft);
      setNoteDraft('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 md:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 surface-card border-b border-zinc-200 dark:border-zinc-800">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
            Hồ sơ thành viên 10A2 · STT #{member.rollNumber}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              {exporting ? 'Đang tạo PDF...' : 'Xuất PDF riêng'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hồ sơ"
              className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 md:p-8 space-y-10">
          {/* Member Header */}
          <div className="flex flex-col sm:flex-row gap-6 items-start">
            <SafeMediaImage
              src={member.avatarUrl}
              alt={member.fullName}
              className="w-28 h-28 md:w-32 md:h-32 rounded-2xl object-cover shrink-0 border border-zinc-200 dark:border-zinc-800"
              fallbackTitle={member.fullName}
            />
            <div className="space-y-3 flex-1 min-w-0">
              <div>
                <h2 className="text-3xl font-semibold text-zinc-900 dark:text-zinc-100">
                  {member.fullName}
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                  {member.nickname} · {member.roleTitle} · Sinh nhật {member.birthDayLabel}
                </p>
              </div>
              <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                {member.bio || 'Thành viên nhiệt huyết của tập thể lớp 10A2.'}
              </p>
              {member.quote && (
                <p className="font-editorial italic text-base text-zinc-800 dark:text-zinc-200">
                  “{member.quote}”
                </p>
              )}
            </div>
          </div>

          {/* Member's Individual Albums */}
          <section className="space-y-4 pt-6 border-t border-zinc-200 dark:border-zinc-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
                  Album riêng của {member.fullName.split(' ').slice(-2).join(' ')}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                  {memberAlbums.length} album · {memberPosts.length} ảnh & video
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenCreateAlbum(member.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  Tạo album mới
                </button>
                <button
                  type="button"
                  onClick={() => onOpenUploadForMember(member.id, memberAlbums[0]?.id)}
                  className="accent-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Thêm ảnh / video
                </button>
              </div>
            </div>

            {memberAlbums.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400 py-4">
                Chưa có album riêng nào. Hãy tạo album đầu tiên cho {member.fullName}!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {memberAlbums.map((alb) => {
                  const count = memberPosts.filter((p) => p.albumId === alb.id).length;
                  return (
                    <div
                      key={alb.id}
                      className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col"
                    >
                      <SafeMediaImage
                        src={alb.coverUrl}
                        alt={alb.title}
                        className="w-full h-36 object-cover"
                        fallbackTitle={alb.title}
                      />
                      <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                        <div>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {count} khoảnh khắc · {alb.visibility === 'private' ? 'Riêng tư' : 'Cả lớp 10A2'}
                          </p>
                          <h4 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 mt-1">
                            {alb.title}
                          </h4>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 line-clamp-2">
                            {alb.description}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {memberPosts.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                {memberPosts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectPost(p)}
                    className="group relative aspect-[4/3] rounded-xl overflow-hidden text-left border border-zinc-200 dark:border-zinc-800"
                  >
                    <SafeMediaImage
                      src={p.mediaType === 'image' ? p.mediaUrl : p.posterUrl}
                      alt={p.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      fallbackTitle={p.title}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex items-end p-3">
                      <span className="text-xs font-medium text-white line-clamp-1">{p.title}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Personal Guestbook ("Lưu bút kỷ niệm") */}
          <section className="space-y-4 pt-6 border-t border-zinc-200 dark:border-zinc-800">
            <div>
              <h3 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
                Lưu bút bạn bè gửi tặng
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Những lời chúc và kỷ niệm riêng dành cho {member.fullName}.
              </p>
            </div>

            <form onSubmit={handleSendNote} className="flex gap-2">
              <input
                type="text"
                maxLength={1000}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder={
                  currentUid
                    ? `Viết lời nhắn lưu bút cho ${member.fullName}...`
                    : 'Đăng nhập Google để viết lưu bút...'
                }
                className="flex-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
              />
              <button
                type="submit"
                disabled={sending || !noteDraft.trim()}
                className="accent-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" />
                Gửi lưu bút
              </button>
            </form>

            {notes.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Chưa có lời lưu bút nào. Hãy gửi dòng kỷ niệm đầu tiên nhé!
              </p>
            ) : (
              <div className="space-y-3">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="py-3 border-b border-zinc-100 dark:border-zinc-800 last:border-0"
                  >
                    <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                      <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {n.authorName}
                      </strong>
                      <span className="tabular-nums">{formatVietnameseDate(n.createdAtMs)}</span>
                    </div>
                    <p className="text-sm text-zinc-700 dark:text-zinc-300 mt-1.5 leading-relaxed">
                      {n.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
