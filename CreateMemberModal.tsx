import React, { useState } from 'react';
import { Upload, UserPlus, X } from 'lucide-react';
import { YEARBOOK_IMAGES } from '../data/seedData';
import { compressImageFile } from '../utils/media';

interface CreateMemberModalProps {
  open: boolean;
  onClose: () => void;
  nextRollNumber: string;
  onSubmit: (payload: {
    rollNumber: string;
    fullName: string;
    nickname: string;
    roleTitle: string;
    bio: string;
    quote: string;
    birthDayLabel: string;
    avatarUrl: string;
  }) => Promise<void>;
}

export const CreateMemberModal: React.FC<CreateMemberModalProps> = ({
  open,
  onClose,
  nextRollNumber,
  onSubmit,
}) => {
  const [rollNumber, setRollNumber] = useState(nextRollNumber);
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [roleTitle, setRoleTitle] = useState('Thành viên 10A2');
  const [birthDayLabel, setBirthDayLabel] = useState('');
  const [bio, setBio] = useState('');
  const [quote, setQuote] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(YEARBOOK_IMAGES.corridor);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 640, 0.78);
    setAvatarUrl(compressed);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    try {
      await onSubmit({
        rollNumber: rollNumber.trim() || nextRollNumber,
        fullName: fullName.trim(),
        nickname: nickname.trim() || fullName.trim().split(' ').slice(-1)[0],
        roleTitle: roleTitle.trim() || 'Thành viên 10A2',
        bio: bio.trim(),
        quote: quote.trim(),
        birthDayLabel: birthDayLabel.trim() || '01/01',
        avatarUrl,
      });
      setFullName('');
      setNickname('');
      setBio('');
      setQuote('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card p-6 md:p-7 my-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5 accent-text" />
            <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
              Thêm hồ sơ thành viên 10A2
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="flex items-center gap-4">
            <img
              src={avatarUrl}
              alt="Ảnh đại diện thành viên"
              className="w-16 h-16 rounded-xl object-cover border border-zinc-200 dark:border-zinc-800 shrink-0"
            />
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Chọn ảnh chân dung
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="sr-only" />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Số thứ tự
              </label>
              <input
                type="text"
                maxLength={10}
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Họ và tên
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nguyễn Hoàng Minh"
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Biệt danh
              </label>
              <input
                type="text"
                maxLength={60}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Minh Bóng Rổ"
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Sinh nhật (ngày/tháng)
              </label>
              <input
                type="text"
                maxLength={20}
                value={birthDayLabel}
                onChange={(e) => setBirthDayLabel(e.target.value)}
                placeholder="16/12"
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Vai trò trong lớp
            </label>
            <input
              type="text"
              maxLength={60}
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Giới thiệu ngắn
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Sở thích, ấn tượng đáng nhớ trong năm lớp 10..."
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Câu nói lưu bút
            </label>
            <input
              type="text"
              maxLength={240}
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              placeholder="Thanh xuân năm 16 tuổi luôn có 10A2..."
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-zinc-600 dark:text-zinc-400"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="accent-btn px-5 py-2 rounded-lg text-sm font-medium disabled:opacity-50"
            >
              {saving ? 'Đang lưu...' : 'Lưu thành viên'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
