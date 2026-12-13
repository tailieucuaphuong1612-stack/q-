import React, { useState } from 'react';
import { FolderPlus, Upload, X } from 'lucide-react';
import type { ClassMember } from '../types';
import { YEARBOOK_IMAGES } from '../data/seedData';
import { compressImageFile } from '../utils/media';

interface CreateAlbumModalProps {
  open: boolean;
  onClose: () => void;
  members: ClassMember[];
  defaultMemberId?: string;
  onSubmit: (payload: {
    memberId: string;
    memberName: string;
    title: string;
    description: string;
    coverUrl: string;
    visibility: 'class' | 'private';
  }) => Promise<void>;
}

export const CreateAlbumModal: React.FC<CreateAlbumModalProps> = ({
  open,
  onClose,
  members,
  defaultMemberId,
  onSubmit,
}) => {
  const [memberId, setMemberId] = useState(defaultMemberId || members[0]?.id || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'class' | 'private'>('class');
  const [coverUrl, setCoverUrl] = useState(YEARBOOK_IMAGES.corridor);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 960, 0.76);
    setCoverUrl(compressed);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = members.find((m) => m.id === memberId) || members[0];
    if (!chosen || !title.trim()) return;
    setSaving(true);
    try {
      await onSubmit({
        memberId: chosen.id,
        memberName: chosen.fullName,
        title: title.trim(),
        description: description.trim(),
        coverUrl,
        visibility,
      });
      setTitle('');
      setDescription('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card p-6 md:p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <FolderPlus className="w-5 h-5 accent-text" />
            <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
              Tạo album riêng cho thành viên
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
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Thành viên sở hữu album
            </label>
            <select
              required
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  #{m.rollNumber} — {m.fullName} ({m.nickname})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Tên album kỷ niệm
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Bộ ảnh áo dài cuối học kỳ II"
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Mô tả ngắn
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ghi chú về bộ ảnh hoặc dịp đặc biệt này..."
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Chế độ hiển thị
            </label>
            <div className="inline-flex p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setVisibility('class')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  visibility === 'class'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                Cả lớp 10A2
              </button>
              <button
                type="button"
                onClick={() => setVisibility('private')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  visibility === 'private'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                Chỉ mình tôi
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Ảnh bìa album
            </label>
            <div className="flex items-center gap-4">
              <img
                src={coverUrl}
                alt="Ảnh bìa album"
                className="w-20 h-16 rounded-lg object-cover border border-zinc-200 dark:border-zinc-800 shrink-0"
              />
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Tải ảnh bìa mới
                <input type="file" accept="image/*" onChange={handleCoverUpload} className="sr-only" />
              </label>
            </div>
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
              {saving ? 'Đang tạo...' : 'Tạo album'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
