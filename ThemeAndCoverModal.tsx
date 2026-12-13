import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Image as ImageIcon,
  LayoutTemplate,
  Link2,
  Moon,
  Palette,
  RotateCcw,
  Sun,
  Type,
  Upload,
  X,
} from 'lucide-react';
import type {
  AccentTheme,
  ClassAppearance,
  CoverPosition,
  FontScale,
  HeadingFont,
  HeroLayout,
  MemoryPost,
  SurfaceTone,
  UserSettings,
} from '../types';
import { COVER_PRESETS, DEFAULT_CLASS_APPEARANCE } from '../data/seedData';
import { compressImageFile } from '../utils/media';
import { SafeMediaImage } from './SafeMediaImage';

export const ACCENT_THEME_OPTIONS: Array<{ id: AccentTheme; label: string; swatch: string }> = [
  { id: 'cinnabar', label: 'Phượng Đỏ', swatch: '#be123c' },
  { id: 'cobalt', label: 'Mực Xanh', swatch: '#1d4ed8' },
  { id: 'amber', label: 'Nắng Chiều', swatch: '#b45309' },
  { id: 'forest', label: 'Rừng Thông', swatch: '#047857' },
  { id: 'teal', label: 'Xanh Ngọc', swatch: '#0f766e' },
  { id: 'plum', label: 'Bằng Lăng', swatch: '#7e22ce' },
  { id: 'ink', label: 'Chì Than', swatch: '#18181b' },
];

export const SURFACE_TONE_OPTIONS: Array<{ id: SurfaceTone; label: string; previewBg: string }> = [
  { id: 'paper', label: 'Giấy lưu bút', previewBg: '#fafaf9' },
  { id: 'crisp', label: 'Trắng tinh', previewBg: '#ffffff' },
  { id: 'slate', label: 'Ghi thanh lịch', previewBg: '#f8fafc' },
  { id: 'warm', label: 'Kem ấm', previewBg: '#f6f2eb' },
];

export const FONT_SCALE_OPTIONS: Array<{ id: FontScale; label: string }> = [
  { id: 'sm', label: 'Gọn' },
  { id: 'md', label: 'Tiêu chuẩn' },
  { id: 'lg', label: 'Lớn dễ đọc' },
];

export interface QuickThemePreset {
  id: string;
  name: string;
  subtitle: string;
  canvasPreview: string;
  cardPreview: string;
  accentPreview: string;
  patch: Partial<Omit<UserSettings, 'ownerId'>>;
}

export const QUICK_THEME_PRESETS: QuickThemePreset[] = [
  {
    id: 'phuong_do',
    name: 'Phượng Đỏ Lưu Bút',
    subtitle: 'Sáng · Giấy lưu bút · 2 cột',
    canvasPreview: '#fafaf9',
    cardPreview: '#ffffff',
    accentPreview: '#be123c',
    patch: {
      darkMode: false,
      accentTheme: 'cinnabar',
      surfaceTone: 'paper',
      heroLayout: 'split',
      headingFont: 'editorial',
    },
  },
  {
    id: 'muc_xanh',
    name: 'Sân Trường Hiện Đại',
    subtitle: 'Sáng · Ảnh bìa rộng · Chữ hiện đại',
    canvasPreview: '#ffffff',
    cardPreview: '#f8fafc',
    accentPreview: '#1d4ed8',
    patch: {
      darkMode: false,
      accentTheme: 'cobalt',
      surfaceTone: 'crisp',
      heroLayout: 'banner',
      headingFont: 'modern',
    },
  },
  {
    id: 'nang_chieu',
    name: 'Nắng Chiều Kỷ Niệm',
    subtitle: 'Sáng · Kem ấm · Chữ lưu bút',
    canvasPreview: '#f6f2eb',
    cardPreview: '#fffdf9',
    accentPreview: '#b45309',
    patch: {
      darkMode: false,
      accentTheme: 'amber',
      surfaceTone: 'warm',
      heroLayout: 'split',
      headingFont: 'editorial',
    },
  },
  {
    id: 'rung_thong',
    name: 'Rừng Thông Đà Lạt',
    subtitle: 'Sáng · Ghi nhẹ · Ảnh bìa rộng',
    canvasPreview: '#f8fafc',
    cardPreview: '#ffffff',
    accentPreview: '#047857',
    patch: {
      darkMode: false,
      accentTheme: 'forest',
      surfaceTone: 'slate',
      heroLayout: 'banner',
      headingFont: 'editorial',
    },
  },
  {
    id: 'bang_lang',
    name: 'Bằng Lăng Mùa Thi',
    subtitle: 'Sáng · Trắng tinh · Tím bằng lăng',
    canvasPreview: '#ffffff',
    cardPreview: '#faf5ff',
    accentPreview: '#7e22ce',
    patch: {
      darkMode: false,
      accentTheme: 'plum',
      surfaceTone: 'crisp',
      heroLayout: 'split',
      headingFont: 'editorial',
    },
  },
  {
    id: 'dem_thanh_xuan',
    name: 'Đêm Thanh Xuân',
    subtitle: 'Chế độ tối · Ảnh bìa toàn rộng',
    canvasPreview: '#09090b',
    cardPreview: '#18181b',
    accentPreview: '#fb7185',
    patch: {
      darkMode: true,
      accentTheme: 'cinnabar',
      surfaceTone: 'paper',
      heroLayout: 'banner',
      headingFont: 'editorial',
    },
  },
];

interface ThemeAndCoverModalProps {
  open: boolean;
  initialTab: 'cover' | 'theme';
  onClose: () => void;
  settings: Omit<UserSettings, 'ownerId'>;
  appearance: ClassAppearance;
  posts: MemoryPost[];
  isSignedIn: boolean;
  onUpdateSettings: (partial: Partial<Omit<UserSettings, 'ownerId'>>) => Promise<void>;
  onUpdateAppearance: (
    partial: Partial<Omit<ClassAppearance, 'id' | 'classCode' | 'updatedBy' | 'updatedByName' | 'updatedAtMs'>>
  ) => Promise<void>;
  onLogin: () => Promise<void>;
  onToast: (title: string, body: string, kind?: 'info' | 'success' | 'error') => void;
}

export const ThemeAndCoverModal: React.FC<ThemeAndCoverModalProps> = ({
  open,
  initialTab,
  onClose,
  settings,
  appearance,
  posts,
  isSignedIn,
  onUpdateSettings,
  onUpdateAppearance,
  onLogin,
  onToast,
}) => {
  const [tab, setTab] = useState<'cover' | 'theme'>(initialTab);
  const [coverUrl, setCoverUrl] = useState(appearance.coverImageUrl);
  const [coverPosition, setCoverPosition] = useState<CoverPosition>(appearance.coverPosition);
  const [coverKicker, setCoverKicker] = useState(appearance.coverKicker);
  const [coverCaption, setCoverCaption] = useState(appearance.coverCaption);
  const [heroTitle, setHeroTitle] = useState(appearance.heroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(appearance.heroSubtitle);
  const [urlInput, setUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [savingCover, setSavingCover] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setCoverUrl(appearance.coverImageUrl);
      setCoverPosition(appearance.coverPosition);
      setCoverKicker(appearance.coverKicker);
      setCoverCaption(appearance.coverCaption);
      setHeroTitle(appearance.heroTitle);
      setHeroSubtitle(appearance.heroSubtitle);
      setUrlInput('');
    }
  }, [open, initialTab, appearance]);

  const classGalleryPhotos = useMemo(() => {
    const seen = new Set(COVER_PRESETS.map((p) => p.url));
    return posts
      .filter((p) => p.status === 'approved' && p.mediaType === 'image' && p.mediaUrl && !seen.has(p.mediaUrl))
      .slice(0, 6);
  }, [posts]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressImageFile(file, 1440, 0.8);
      setCoverUrl(compressed);
      onToast('Đã tải ảnh bìa lên khung xem trước', 'Nhấn “Lưu ảnh bìa” để áp dụng cho trang chủ.', 'info');
    } catch (err) {
      console.error(err);
      onToast('Không thể đọc tệp ảnh', 'Vui lòng chọn tệp ảnh JPG, PNG hoặc WebP hợp lệ.', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\/|^\//i.test(trimmed)) {
      onToast('Đường dẫn chưa hợp lệ', 'Hãy dán đường dẫn ảnh bắt đầu bằng https:// hoặc /.', 'error');
      return;
    }
    setCoverUrl(trimmed);
    setUrlInput('');
  };

  const handleSaveCover = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCover(true);
    try {
      await onUpdateAppearance({
        coverImageUrl: coverUrl,
        coverPosition,
        coverKicker: coverKicker.trim(),
        coverCaption: coverCaption.trim(),
        heroTitle: heroTitle.trim() || DEFAULT_CLASS_APPEARANCE.heroTitle,
        heroSubtitle: heroSubtitle.trim() || DEFAULT_CLASS_APPEARANCE.heroSubtitle,
      });
      onClose();
    } finally {
      setSavingCover(false);
    }
  };

  const handleResetCover = () => {
    setCoverUrl(DEFAULT_CLASS_APPEARANCE.coverImageUrl);
    setCoverPosition(DEFAULT_CLASS_APPEARANCE.coverPosition);
    setCoverKicker(DEFAULT_CLASS_APPEARANCE.coverKicker);
    setCoverCaption(DEFAULT_CLASS_APPEARANCE.coverCaption);
    setHeroTitle(DEFAULT_CLASS_APPEARANCE.heroTitle);
    setHeroSubtitle(DEFAULT_CLASS_APPEARANCE.heroSubtitle);
  };

  const objectPosClass =
    coverPosition === 'top' ? 'object-top' : coverPosition === 'bottom' ? 'object-bottom' : 'object-center';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tùy chỉnh giao diện và ảnh bìa"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[90vh] rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-zinc-900 dark:text-zinc-100">
              Tùy chỉnh Giao diện & Ảnh bìa
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Thay đổi ảnh bìa trang chủ của lớp 10A2 và phong cách hiển thị theo ý thích
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Switcher */}
        <div className="px-6 pt-4 pb-3 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setTab('cover')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'cover'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              Đổi ảnh bìa lớp
            </button>
            <button
              type="button"
              onClick={() => setTab('theme')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'theme'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              Đổi giao diện & màu sắc
            </button>
          </div>

          {!isSignedIn && tab === 'cover' && (
            <button
              type="button"
              onClick={() => void onLogin()}
              className="text-xs font-medium accent-text hover:underline whitespace-nowrap"
            >
              Đăng nhập để đồng bộ ảnh bìa cho cả lớp
            </button>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {tab === 'cover' ? (
            <form id="cover-customization-form" onSubmit={handleSaveCover} className="space-y-6">
              {/* Live Preview */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Xem trước ảnh bìa
                  </span>
                  <div className="inline-flex p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                    {[
                      { id: 'top' as const, label: 'Canh trên' },
                      { id: 'center' as const, label: 'Canh giữa' },
                      { id: 'bottom' as const, label: 'Canh dưới' },
                    ].map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => setCoverPosition(pos.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                          coverPosition === pos.id
                            ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                            : 'text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative h-56 sm:h-64 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900">
                  <SafeMediaImage
                    src={coverUrl}
                    alt="Xem trước ảnh bìa lớp 10A2"
                    className={`w-full h-full object-cover ${objectPosClass}`}
                    fallbackTitle="Ảnh bìa lớp 10A2"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex items-end p-5">
                    <div className="text-white space-y-1 max-w-xl">
                      {coverKicker && <p className="text-xs text-white/80">{coverKicker}</p>}
                      {coverCaption && (
                        <p className="font-editorial text-lg font-medium leading-snug">{coverCaption}</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Upload or Paste URL */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                <div className="md:col-span-5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full accent-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap disabled:opacity-50"
                  >
                    <Upload className="w-4 h-4" />
                    {uploading ? 'Đang xử lý ảnh...' : 'Tải ảnh bìa từ máy tính / điện thoại'}
                  </button>
                </div>

                <div className="md:col-span-7 flex items-center gap-2">
                  <div className="relative flex-1">
                    <Link2 className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="Hoặc dán liên kết ảnh bìa (https://...)"
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent pl-9 pr-3 py-2.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyUrl}
                    className="px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                  >
                    Áp dụng URL
                  </button>
                </div>
              </div>

              {/* Curated Class Presets */}
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Chọn nhanh ảnh bìa kỷ yếu có sẵn
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {COVER_PRESETS.map((preset) => {
                    const active = coverUrl === preset.url;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setCoverUrl(preset.url);
                          setCoverKicker(preset.kicker);
                          setCoverCaption(preset.caption);
                        }}
                        className={`group relative rounded-xl overflow-hidden border text-left transition-all ${
                          active
                            ? 'border-zinc-900 dark:border-zinc-100 ring-2 ring-zinc-900/20 dark:ring-zinc-100/25'
                            : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                        }`}
                      >
                        <div className="aspect-[16/10] bg-zinc-100 dark:bg-zinc-900 overflow-hidden">
                          <SafeMediaImage
                            src={preset.url}
                            alt={preset.label}
                            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                            fallbackTitle={preset.label}
                          />
                        </div>
                        <div className="px-2.5 py-2 flex items-center justify-between gap-1.5">
                          <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">
                            {preset.label}
                          </span>
                          {active && <Check className="w-3.5 h-3.5 accent-text shrink-0" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Class Uploaded Photos */}
              {classGalleryPhotos.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Hoặc chọn từ ảnh kỷ niệm lớp đã đăng
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                    {classGalleryPhotos.map((p) => {
                      const active = coverUrl === p.mediaUrl;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setCoverUrl(p.mediaUrl);
                            setCoverKicker(`${p.category} · ${p.location || 'Lớp 10A2'}`);
                            setCoverCaption(p.title);
                          }}
                          title={p.title}
                          className={`relative aspect-[4/3] rounded-lg overflow-hidden border ${
                            active
                              ? 'border-zinc-900 dark:border-zinc-100 ring-2 ring-zinc-900/20 dark:ring-zinc-100/25'
                              : 'border-zinc-200 dark:border-zinc-800'
                          }`}
                        >
                          <SafeMediaImage
                            src={p.mediaUrl}
                            alt={p.title}
                            className="w-full h-full object-cover"
                            fallbackTitle={p.title}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Cover Text Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Nhãn phụ trên ảnh bìa
                  </span>
                  <input
                    type="text"
                    maxLength={100}
                    value={coverKicker}
                    onChange={(e) => setCoverKicker(e.target.value)}
                    placeholder="Ảnh bìa niên khóa · Sân trường khu A"
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                  />
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Chú thích hiển thị trên ảnh bìa
                  </span>
                  <input
                    type="text"
                    maxLength={160}
                    value={coverCaption}
                    onChange={(e) => setCoverCaption(e.target.value)}
                    placeholder="Mùa phượng đỏ đầu tiên cùng 40 gương mặt 10A2"
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                  />
                </label>

                <label className="space-y-1.5 block sm:col-span-2">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Tiêu đề lớn trang chủ
                  </span>
                  <input
                    type="text"
                    maxLength={140}
                    value={heroTitle}
                    onChange={(e) => setHeroTitle(e.target.value)}
                    placeholder="Gìn giữ trọn vẹn thanh xuân lớp 10A2."
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2 text-sm text-zinc-900 dark:text-zinc-100"
                  />
                </label>

                <label className="space-y-1.5 block sm:col-span-2">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Đoạn giới thiệu trang chủ
                  </span>
                  <textarea
                    rows={2}
                    maxLength={360}
                    value={heroSubtitle}
                    onChange={(e) => setHeroSubtitle(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2 text-sm text-zinc-900 dark:text-zinc-100 resize-none"
                  />
                </label>
              </div>
            </form>
          ) : (
            <div className="space-y-7">
              {/* 1-Click Quick Interface Presets */}
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Bộ giao diện chọn nhanh
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Chọn một phong cách hoàn chỉnh để thay đổi tức thì màu sắc, phông chữ và bố cục ảnh bìa
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {QUICK_THEME_PRESETS.map((preset) => {
                    const isSelected =
                      settings.darkMode === preset.patch.darkMode &&
                      settings.accentTheme === preset.patch.accentTheme &&
                      settings.heroLayout === preset.patch.heroLayout &&
                      settings.headingFont === preset.patch.headingFont &&
                      (preset.patch.darkMode || settings.surfaceTone === preset.patch.surfaceTone);

                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => void onUpdateSettings(preset.patch)}
                        className={`p-3.5 rounded-xl border text-left transition-all flex flex-col gap-3 ${
                          isSelected
                            ? 'border-zinc-900 dark:border-zinc-100 surface-card ring-2 ring-zinc-900/15 dark:ring-zinc-100/20'
                            : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
                        }`}
                      >
                        {/* Mini UI Swatch */}
                        <div
                          className="h-12 rounded-lg border border-black/10 p-2 flex items-center justify-between gap-2"
                          style={{ backgroundColor: preset.canvasPreview }}
                        >
                          <div
                            className="h-full flex-1 rounded-md border border-black/5"
                            style={{ backgroundColor: preset.cardPreview }}
                          />
                          <div
                            className="w-7 h-7 rounded-md shrink-0"
                            style={{ backgroundColor: preset.accentPreview }}
                          />
                        </div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {preset.name}
                            </p>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                              {preset.subtitle}
                            </p>
                          </div>
                          {isSelected && <Check className="w-4 h-4 accent-text shrink-0 mt-0.5" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Display Mode & Cover Layout */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5 border-t border-zinc-200 dark:border-zinc-800">
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Chế độ Sáng / Tối</p>
                  <div className="inline-flex p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => void onUpdateSettings({ darkMode: false })}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        !settings.darkMode
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                          : 'text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5" />
                      Chế độ sáng
                    </button>
                    <button
                      type="button"
                      onClick={() => void onUpdateSettings({ darkMode: true })}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        settings.darkMode
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                          : 'text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5" />
                      Chế độ tối
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                    <LayoutTemplate className="w-3.5 h-3.5" />
                    Bố cục ảnh bìa trang chủ
                  </p>
                  <div className="inline-flex p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                    {[
                      { id: 'split' as HeroLayout, label: 'Tạp chí 2 cột' },
                      { id: 'banner' as HeroLayout, label: 'Ảnh bìa toàn rộng' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => void onUpdateSettings({ heroLayout: opt.id })}
                        className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                          settings.heroLayout === opt.id
                            ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                            : 'text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Accent Swatches */}
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Tông màu chủ đạo</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {ACCENT_THEME_OPTIONS.map((opt) => {
                    const selected = settings.accentTheme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => void onUpdateSettings({ accentTheme: opt.id })}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-colors ${
                          selected
                            ? 'border-zinc-900 dark:border-zinc-100 surface-card font-semibold'
                            : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full shrink-0 border border-black/15"
                          style={{ backgroundColor: opt.swatch }}
                        />
                        <span className="text-xs text-zinc-900 dark:text-zinc-100 truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Surface, Heading Font, Font Scale */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-zinc-200 dark:border-zinc-800">
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Chất liệu nền (chế độ sáng)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SURFACE_TONE_OPTIONS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => void onUpdateSettings({ surfaceTone: s.id })}
                        className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                          settings.surfaceTone === s.id
                            ? 'border-zinc-900 dark:border-zinc-100 surface-card text-zinc-900 dark:text-zinc-100'
                            : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-zinc-300"
                          style={{ backgroundColor: s.previewBg }}
                        />
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                      <Type className="w-3.5 h-3.5" />
                      Kiểu chữ tiêu đề
                    </p>
                    <div className="inline-flex p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                      {[
                        { id: 'editorial' as HeadingFont, label: 'Lưu bút cổ điển' },
                        { id: 'modern' as HeadingFont, label: 'Hiện đại tối giản' },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => void onUpdateSettings({ headingFont: f.id })}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                            settings.headingFont === f.id
                              ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                              : 'text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Cỡ chữ đọc lưu bút</p>
                    <div className="inline-flex p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                      {FONT_SCALE_OPTIONS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => void onUpdateSettings({ fontScale: f.id })}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                            settings.fontScale === f.id
                              ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                              : 'text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          {tab === 'cover' ? (
            <>
              <button
                type="button"
                onClick={handleResetCover}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Khôi phục ảnh bìa mặc định
              </button>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  form="cover-customization-form"
                  disabled={savingCover || uploading}
                  className="accent-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap disabled:opacity-50"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  {savingCover ? 'Đang lưu ảnh bìa...' : 'Lưu ảnh bìa'}
                </button>
              </div>
            </>
          ) : (
            <>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                Mọi thay đổi giao diện được áp dụng và lưu tự động ngay lập tức.
              </span>
              <button
                type="button"
                onClick={onClose}
                className="accent-btn px-5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap"
              >
                Xong
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
