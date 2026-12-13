import React, { useState } from 'react';
import {
  Copy,
  Eye,
  EyeOff,
  Lock,
  Megaphone,
  Shield,
  Trash2,
  UserCheck,
  UserMinus,
} from 'lucide-react';
import type { AdminRecord, MemberAlbum, MemoryPost } from '../types';
import { formatVietnameseDateTime } from '../utils/search';

interface AdminConsoleViewProps {
  isSignedIn: boolean;
  isAdmin: boolean;
  isBootstrapAdmin: boolean;
  currentUid: string | null;
  currentEmail: string | null;
  twoFactorEnabled: boolean;
  twoFactorUnlocked: boolean;
  onRequest2FAUnlock: () => void;
  posts: MemoryPost[];
  albums: MemberAlbum[];
  admins: AdminRecord[];
  onModeratePost: (postId: string, nextStatus: 'approved' | 'hidden') => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onDeleteAlbum: (albumId: string) => Promise<void>;
  onGrantAdmin: (uid: string, displayName: string) => Promise<void>;
  onRevokeAdmin: (uid: string) => Promise<void>;
  onSendAnnouncement: (title: string, body: string) => Promise<void>;
  onLogin: () => Promise<void>;
}

export const AdminConsoleView: React.FC<AdminConsoleViewProps> = ({
  isSignedIn,
  isAdmin,
  isBootstrapAdmin,
  currentUid,
  currentEmail,
  twoFactorEnabled,
  twoFactorUnlocked,
  onRequest2FAUnlock,
  posts,
  albums,
  admins,
  onModeratePost,
  onDeletePost,
  onDeleteAlbum,
  onGrantAdmin,
  onRevokeAdmin,
  onSendAnnouncement,
  onLogin,
}) => {
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceBody, setAnnounceBody] = useState('');
  const [sendingAnnounce, setSendingAnnounce] = useState(false);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [copiedUid, setCopiedUid] = useState(false);

  if (!isSignedIn) {
    return (
      <div className="max-w-xl py-16 space-y-4">
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Phân quyền quản trị lớp 10A2</p>
        <h2 className="text-3xl font-semibold text-zinc-900 dark:text-zinc-100">
          Đăng nhập để truy cập bảng Quản trị
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          Chỉ quản trị viên được phân quyền mới có thể kiểm duyệt nội dung, quản lý album, phát thông báo toàn lớp và cấp quyền cho ban cán sự 10A2.
        </p>
        <button
          type="button"
          onClick={() => void onLogin()}
          className="accent-btn px-5 py-2.5 rounded-lg text-sm font-medium"
        >
          Đăng nhập Google
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-2xl py-12 space-y-6">
        <div className="flex items-center gap-3 text-zinc-900 dark:text-zinc-100">
          <Shield className="w-6 h-6 accent-text" />
          <h2 className="text-3xl font-semibold">Vai trò thành viên lớp 10A2</h2>
        </div>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          Tài khoản <strong>{currentEmail}</strong> hiện đang sử dụng quyền <strong>Thành viên tiêu chuẩn</strong>. Bạn có thể đăng ảnh, video, tạo album riêng, bình luận và xuất PDF. Để được cấp quyền Quản trị viên (Ban cán sự), hãy gửi mã UID bên dưới cho Quản trị viên trưởng lớp 10A2.
        </p>
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Mã định danh tài khoản (UID)</p>
            <p className="font-mono text-sm text-zinc-900 dark:text-zinc-100 mt-0.5">{currentUid}</p>
          </div>
          <button
            type="button"
            onClick={async () => {
              if (!currentUid) return;
              await navigator.clipboard.writeText(currentUid);
              setCopiedUid(true);
              window.setTimeout(() => setCopiedUid(false), 2000);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium"
          >
            <Copy className="w-3.5 h-3.5" />
            {copiedUid ? 'Đã sao chép' : 'Sao chép UID'}
          </button>
        </div>
      </div>
    );
  }

  if (twoFactorEnabled && !twoFactorUnlocked) {
    return (
      <div className="max-w-xl py-14 space-y-4">
        <div className="flex items-center gap-2.5 text-zinc-900 dark:text-zinc-100">
          <Lock className="w-6 h-6 accent-text" />
          <h2 className="text-3xl font-semibold">Yêu cầu xác thực hai lớp (2FA)</h2>
        </div>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          Phiên làm việc quản trị của bạn đang được bảo vệ bằng 2FA. Vui lòng nhập mã 6 chữ số từ ứng dụng Authenticator để mở khóa quyền kiểm duyệt nội dung.
        </p>
        <button
          type="button"
          onClick={onRequest2FAUnlock}
          className="accent-btn px-5 py-2.5 rounded-lg text-sm font-medium"
        >
          Mở khóa bằng mã 2FA
        </button>
      </div>
    );
  }

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announceTitle.trim() || !announceBody.trim()) return;
    setSendingAnnounce(true);
    try {
      await onSendAnnouncement(announceTitle, announceBody);
      setAnnounceTitle('');
      setAnnounceBody('');
    } finally {
      setSendingAnnounce(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminUid.trim()) return;
    await onGrantAdmin(newAdminUid, newAdminName);
    setNewAdminUid('');
    setNewAdminName('');
  };

  return (
    <div className="space-y-12">
      <div className="pb-6 border-b border-zinc-200 dark:border-zinc-800">
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          {isBootstrapAdmin ? 'Quản trị viên trưởng lớp 10A2' : 'Quản trị viên Ban cán sự 10A2'} · {currentEmail}
        </p>
        <h2 className="text-3xl md:text-4xl font-semibold text-zinc-900 dark:text-zinc-100 mt-1.5">
          Quản trị nội dung & Phân quyền
        </h2>
      </div>

      {/* 1. Broadcast Announcement */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-10 border-b border-zinc-200 dark:border-zinc-800">
        <div className="lg:col-span-4 space-y-2">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <Megaphone className="w-5 h-5 accent-text" />
            <h3 className="text-xl font-semibold">Phát thông báo toàn lớp</h3>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Gửi thông báo tức thời tới bảng tin và thông báo đẩy trình duyệt của tất cả thành viên 10A2.
          </p>
        </div>

        <form onSubmit={handleBroadcast} className="lg:col-span-8 space-y-4">
          <input
            type="text"
            required
            maxLength={140}
            value={announceTitle}
            onChange={(e) => setAnnounceTitle(e.target.value)}
            placeholder="Tiêu đề thông báo (VD: Lịch chụp ảnh tập thể sân trường thứ Bảy)"
            className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 text-sm"
          />
          <textarea
            rows={3}
            required
            maxLength={360}
            value={announceBody}
            onChange={(e) => setAnnounceBody(e.target.value)}
            placeholder="Nội dung chi tiết gửi tới các bạn lớp 10A2..."
            className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={sendingAnnounce}
            className="accent-btn px-5 py-2.5 rounded-lg text-sm font-medium disabled:opacity-50"
          >
            {sendingAnnounce ? 'Đang gửi...' : 'Phát thông báo tới lớp 10A2'}
          </button>
        </form>
      </section>

      {/* 2. Content Moderation Table */}
      <section className="space-y-4 pb-10 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h3 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
            Kiểm duyệt bài đăng kỷ niệm ({posts.length})
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Ẩn tạm thời hoặc xóa vĩnh viễn các bài ảnh/video không phù hợp quy định lớp.
          </p>
        </div>

        <div className="overflow-x-auto border border-zinc-200 dark:border-zinc-800 rounded-xl">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
                <th className="py-3 px-4 font-medium">Tiêu đề & Thành viên</th>
                <th className="py-3 px-4 font-medium">Loại</th>
                <th className="py-3 px-4 font-medium">Trạng thái</th>
                <th className="py-3 px-4 font-medium text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {posts.map((post) => (
                <tr key={post.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                  <td className="py-3.5 px-4">
                    <p className="font-medium text-zinc-900 dark:text-zinc-100 line-clamp-1">
                      {post.title}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                      {post.authorName} · {post.category} · {formatVietnameseDateTime(post.createdAtMs)}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                    {post.mediaType === 'video' ? 'Video' : 'Hình ảnh'}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-medium whitespace-nowrap">
                    {post.status === 'approved' ? (
                      <span className="text-emerald-700 dark:text-emerald-400">Đang hiển thị</span>
                    ) : (
                      <span className="text-amber-700 dark:text-amber-400">Đã ẩn</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          void onModeratePost(
                            post.id,
                            post.status === 'approved' ? 'hidden' : 'approved'
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:underline"
                      >
                        {post.status === 'approved' ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" /> Ẩn bài
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" /> Hiện lại
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeletePost(post.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Album Management & RBAC Admin Delegation */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-4">
          <h3 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
            Quản lý Album thành viên ({albums.length})
          </h3>
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border-y border-zinc-200 dark:border-zinc-800">
            {albums.map((alb) => (
              <div key={alb.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {alb.title}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Thành viên: {alb.memberName} · Tạo bởi {alb.ownerName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteAlbum(alb.id)}
                  className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline shrink-0"
                >
                  Gỡ album
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <UserCheck className="w-5 h-5 accent-text" />
            <h3 className="text-xl font-semibold">Phân quyền Ban cán sự (Admin)</h3>
          </div>
          <form onSubmit={handleAddAdmin} className="space-y-3">
            <input
              type="text"
              required
              value={newAdminUid}
              onChange={(e) => setNewAdminUid(e.target.value)}
              placeholder="Nhập mã UID của thành viên cần cấp quyền..."
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2 text-sm font-mono"
            />
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                placeholder="Tên hiển thị (VD: Minh Anh - Lớp trưởng)"
                className="flex-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                className="accent-btn px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap"
              >
                Cấp quyền
              </button>
            </div>
          </form>

          {admins.length > 0 && (
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border-y border-zinc-200 dark:border-zinc-800">
              {admins.map((adm) => (
                <div key={adm.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100">{adm.displayName}</p>
                    <p className="font-mono text-zinc-500 dark:text-zinc-400">{adm.uid}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onRevokeAdmin(adm.uid)}
                    className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                    Thu hồi
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
