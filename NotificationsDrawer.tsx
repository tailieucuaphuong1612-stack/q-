import React from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
import type { ClassNotification } from '../types';
import { formatVietnameseDateTime } from '../utils/search';

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: ClassNotification[];
  lastReadMs: number;
  onMarkAllRead: () => Promise<void>;
  onOpenNotification: (n: ClassNotification) => void;
}

const TYPE_LABEL: Record<ClassNotification['type'], string> = {
  new_post: 'Bài viết mới',
  comment: 'Bình luận',
  new_album: 'Album mới',
  announcement: 'Thông báo lớp',
};

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  open,
  onClose,
  notifications,
  lastReadMs,
  onMarkAllRead,
  onOpenNotification,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55" onClick={onClose}>
      <div
        className="w-full max-w-md h-full surface-card border-l border-zinc-200 dark:border-zinc-800 flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 accent-text" />
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Thông báo lớp 10A2
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void onMarkAllRead()}
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Đánh dấu đã đọc
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng thông báo"
              className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-zinc-200 dark:divide-zinc-800">
          {notifications.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Chưa có thông báo mới
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Khi lớp 10A2 có bài đăng, bình luận hoặc thông báo mới, hệ thống sẽ cập nhật tại đây theo thời gian thực.
              </p>
            </div>
          ) : (
            notifications.map((n) => {
              const unread = n.createdAtMs > lastReadMs;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    onOpenNotification(n);
                    onClose();
                  }}
                  className={`w-full text-left px-6 py-4 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/60 ${
                    unread ? 'accent-soft-bg' : ''
                  }`}
                >
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {TYPE_LABEL[n.type]} · {formatVietnameseDateTime(n.createdAtMs)}
                  </p>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mt-1">
                    {n.title}
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                    {n.body}
                  </p>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
