import React, { useEffect, useState } from 'react';
import { Heart, MessageSquare, Send, Trash2, X } from 'lucide-react';
import type { MemoryPost, PostComment } from '../types';
import { formatVietnameseDate, formatVietnameseDateTime } from '../utils/search';
import { SafeMediaImage, SafeVideoPlayer } from './SafeMediaImage';

interface LightboxModalProps {
  post: MemoryPost | null;
  onClose: () => void;
  currentUid: string | null;
  isAdmin: boolean;
  isLiked: boolean;
  onToggleLike: (post: MemoryPost) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  subscribeComments: (postId: string, onData: (comments: PostComment[]) => void) => () => void;
  onAddComment: (post: MemoryPost, content: string) => Promise<void>;
  onDeleteComment: (postId: string, commentId: string) => Promise<void>;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  post,
  onClose,
  currentUid,
  isAdmin,
  isLiked,
  onToggleLike,
  onDeletePost,
  subscribeComments,
  onAddComment,
  onDeleteComment,
}) => {
  const [comments, setComments] = useState<PostComment[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!post) return;
    const unsub = subscribeComments(post.id, setComments);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      unsub();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [post, subscribeComments, onClose]);

  if (!post) return null;

  const canDeletePost = isAdmin || (currentUid !== null && currentUid === post.authorId);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setSending(true);
    try {
      await onAddComment(post, draft);
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 md:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card overflow-hidden grid grid-cols-1 lg:grid-cols-12 max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: High-res Media Stage */}
        <div className="lg:col-span-7 bg-zinc-950 flex items-center justify-center p-4 md:p-6 relative min-h-[280px] lg:min-h-[560px]">
          {post.mediaType === 'video' ? (
            <SafeVideoPlayer
              mediaUrl={post.mediaUrl}
              posterUrl={post.posterUrl}
              title={post.title}
            />
          ) : (
            <SafeMediaImage
              src={post.mediaUrl}
              alt={post.title}
              className="max-h-[76vh] w-full object-contain rounded-xl"
              fallbackTitle={post.title}
            />
          )}
        </div>

        {/* Right: Story & Real-Time Comments */}
        <div className="lg:col-span-5 flex flex-col max-h-[92vh] lg:max-h-[86vh]">
          <div className="flex items-start justify-between gap-4 p-6 border-b border-zinc-200 dark:border-zinc-800">
            <div className="min-w-0">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {post.category} · {post.eventDate || formatVietnameseDate(post.createdAtMs)}
                {post.location ? ` · ${post.location}` : ''}
              </p>
              <h2 className="text-xl md:text-2xl font-semibold text-zinc-900 dark:text-zinc-100 mt-1.5 leading-snug">
                {post.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng trình xem"
              className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <div className="space-y-3">
              <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                {post.caption || 'Khoảnh khắc đáng nhớ của tập thể lớp 10A2.'}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Đăng bởi <strong className="font-medium text-zinc-800 dark:text-zinc-200">{post.authorName}</strong>
                {post.memberName ? ` · Gắn thẻ ${post.memberName}` : ''}
              </p>
              {post.tags.length > 0 && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {post.tags.map((t) => `#${t}`).join('  ·  ')}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between py-3 border-y border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center gap-5">
                <button
                  type="button"
                  onClick={() => void onToggleLike(post)}
                  className={`inline-flex items-center gap-2 text-sm font-medium transition-colors ${
                    isLiked ? 'accent-text' : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                  <span className="tabular-nums">{post.likesCount}</span> yêu thích
                </button>
                <span className="inline-flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
                  <MessageSquare className="w-4 h-4" />
                  <span className="tabular-nums">{comments.length}</span> bình luận
                </span>
              </div>

              {canDeletePost && (
                <button
                  type="button"
                  onClick={async () => {
                    await onDeletePost(post.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Xóa bài
                </button>
              )}
            </div>

            {/* Comments list */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Bình luận kỷ niệm
              </h3>
              {comments.length === 0 ? (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Hãy là người đầu tiên để lại lời bình luận cho khoảnh khắc này.
                </p>
              ) : (
                <div className="space-y-4">
                  {comments.map((c) => {
                    const canDeleteComment = isAdmin || (currentUid !== null && currentUid === c.authorId);
                    return (
                      <div key={c.id} className="pb-3 border-b border-zinc-100 dark:border-zinc-800/80 last:border-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {c.authorName}
                          </span>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                              {formatVietnameseDateTime(c.createdAtMs)}
                            </span>
                            {canDeleteComment && (
                              <button
                                type="button"
                                onClick={() => void onDeleteComment(post.id, c.id)}
                                aria-label="Xóa bình luận"
                                className="text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-sm text-zinc-700 dark:text-zinc-300 mt-1.5 leading-relaxed">
                          {c.content}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Comment composer */}
          <form
            onSubmit={handleSend}
            className="p-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2"
          >
            <input
              type="text"
              maxLength={1000}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={currentUid ? 'Viết lời bình luận kỷ niệm...' : 'Đăng nhập Google để gửi bình luận...'}
              className="flex-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              className="accent-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              Gửi
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
