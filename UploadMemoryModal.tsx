import React, { useState } from 'react';
import { Film, Image as ImageIcon, Upload, X } from 'lucide-react';
import type { ClassMember, MemberAlbum } from '../types';
import { MEMORY_CATEGORIES } from '../data/seedData';
import { compressImageFile, extractVideoPoster } from '../utils/media';

interface UploadMemoryModalProps {
  open: boolean;
  onClose: () => void;
  members: ClassMember[];
  albums: MemberAlbum[];
  defaultMemberId?: string;
  defaultAlbumId?: string;
  onSubmit: (payload: {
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
  }) => Promise<void>;
}

export const UploadMemoryModal: React.FC<UploadMemoryModalProps> = ({
  open,
  onClose,
  members,
  albums,
  defaultMemberId = '',
  defaultAlbumId = '',
  onSubmit,
}) => {
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState('Lớp học');
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState('Trường THPT — Lớp 10A2');
  const [memberId, setMemberId] = useState(defaultMemberId || members[0]?.id || '');
  const [albumId, setAlbumId] = useState(defaultAlbumId);
  const [tagsInput, setTagsInput] = useState('10a2, ky-yeu');
  const [mediaUrl, setMediaUrl] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [videoLinkInput, setVideoLinkInput] = useState('');
  const [processing, setProcessing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!open) return null;

  const memberAlbums = albums.filter((a) => !memberId || a.memberId === memberId);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setProcessing(true);
    try {
      if (mediaType === 'image') {
        const compressed = await compressImageFile(file);
        setMediaUrl(compressed);
        setPosterUrl(compressed);
      } else {
        const { dataUrl, posterUrl: extractedPoster } = await extractVideoPoster(file);
        setMediaUrl(dataUrl);
        setPosterUrl(extractedPoster);
        setVideoLinkInput('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xử lý tệp phương tiện.');
    } finally {
      setProcessing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const finalMediaUrl = mediaType === 'video' && videoLinkInput.trim() ? videoLinkInput.trim() : mediaUrl;
    if (!title.trim()) {
      setErrorMsg('Vui lòng nhập tiêu đề cho khoảnh khắc.');
      return;
    }
    if (!finalMediaUrl) {
      setErrorMsg(
        mediaType === 'image'
          ? 'Vui lòng chọn ảnh từ thiết bị của bạn.'
          : 'Vui lòng tải lên tệp video hoặc dán liên kết YouTube / MP4.'
      );
      return;
    }

    const chosenMember = members.find((m) => m.id === memberId);
    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 8);

    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        caption: caption.trim(),
        mediaType,
        mediaUrl: finalMediaUrl,
        posterUrl: posterUrl || (mediaType === 'image' ? finalMediaUrl : ''),
        category,
        eventDate,
        location: location.trim(),
        albumId: albumId || memberAlbums[0]?.id || '',
        memberId: chosenMember?.id || '',
        memberName: chosenMember?.fullName || 'Tập thể 10A2',
        tags: parsedTags,
      });
      setTitle('');
      setCaption('');
      setMediaUrl('');
      setPosterUrl('');
      setVideoLinkInput('');
      onClose();
    } catch {
      setErrorMsg('Không thể đăng tải lúc này. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card p-6 md:p-8 my-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-5 border-b border-zinc-200 dark:border-zinc-800">
          <div>
            <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
              Đăng tải kỷ niệm mới
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Ảnh hoặc video sẽ đồng bộ thời gian thực và gửi thông báo tới lớp 10A2.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ"
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {/* Media type segmented control */}
          <div className="inline-flex p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                setMediaType('image');
                setMediaUrl('');
                setPosterUrl('');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                mediaType === 'image'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Ảnh kỷ yếu
            </button>
            <button
              type="button"
              onClick={() => {
                setMediaType('video');
                setMediaUrl('');
                setPosterUrl('');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                mediaType === 'video'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              Video kỷ niệm
            </button>
          </div>

          {/* File upload or video URL */}
          <div className="space-y-3">
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              {mediaType === 'image' ? 'Chọn hình ảnh (tự động tối ưu dung lượng)' : 'Tải lên video từ máy hoặc dán liên kết YouTube / MP4'}
            </label>
            <label className="flex flex-col items-center justify-center border border-dashed border-zinc-300 dark:border-zinc-700 rounded-xl p-6 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors">
              <Upload className="w-6 h-6 text-zinc-400 mb-2" />
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
                {processing
                  ? 'Đang tối ưu tệp...'
                  : mediaUrl
                    ? 'Đã chọn tệp — Nhấn để thay đổi'
                    : mediaType === 'image'
                      ? 'Chọn ảnh JPG, PNG hoặc WebP'
                      : 'Chọn tệp video MP4 / WebM'}
              </span>
              <input
                type="file"
                accept={mediaType === 'image' ? 'image/*' : 'video/*'}
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            {mediaType === 'image' && mediaUrl && (
              <img
                src={mediaUrl}
                alt="Xem trước ảnh tải lên"
                className="w-full h-48 object-cover rounded-xl border border-zinc-200 dark:border-zinc-800"
              />
            )}

            {mediaType === 'video' && (
              <div>
                <input
                  type="url"
                  value={videoLinkInput}
                  onChange={(e) => setVideoLinkInput(e.target.value)}
                  placeholder="Hoặc dán liên kết YouTube / Vimeo / MP4 trực tiếp..."
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400"
                />
                {posterUrl && (
                  <img
                    src={posterUrl}
                    alt="Khung hình đại diện video"
                    className="mt-3 w-full h-36 object-cover rounded-xl border border-zinc-200 dark:border-zinc-800"
                  />
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Tiêu đề khoảnh khắc
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Chuyến đi Đà Lạt ngày mưa đầu hạ"
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Gắn với thành viên lớp 10A2
              </label>
              <select
                value={memberId}
                onChange={(e) => {
                  setMemberId(e.target.value);
                  setAlbumId('');
                }}
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
              >
                <option value="">Tập thể lớp 10A2</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    #{m.rollNumber} — {m.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Lưu vào Album riêng
              </label>
              <select
                value={albumId}
                onChange={(e) => setAlbumId(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
              >
                <option value="">Chọn album (tùy chọn)</option>
                {memberAlbums.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title} ({a.memberName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Chủ đề
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
              >
                {MEMORY_CATEGORIES.filter((c) => c !== 'Tất cả').map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Ngày chụp / diễn ra
              </label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Địa điểm
              </label>
              <input
                type="text"
                maxLength={100}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Sân trường, Đà Lạt, Phòng 10A2..."
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Từ khóa tìm kiếm (phân cách bằng dấu phẩy)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="ao-dai, da-ngoai, 26-3"
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Lời kể kỷ niệm
              </label>
              <textarea
                rows={3}
                maxLength={2000}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Ghi lại câu chuyện đằng sau khung hình này..."
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400"
              />
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{errorMsg}</p>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || processing}
              className="accent-btn px-5 py-2.5 rounded-lg text-sm font-medium disabled:opacity-50"
            >
              {submitting ? 'Đang đồng bộ...' : 'Đăng tải lên Kỷ Yếu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
