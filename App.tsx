import { useMemo, useState } from 'react';
import {
  Bell,
  Camera,
  FileDown,
  Film,
  FolderPlus,
  Heart,
  Image as ImageIcon,
  LayoutGrid,
  LogOut,
  MessageSquare,
  Moon,
  Palette,
  Plus,
  Search,
  Settings,
  Shield,
  Sun,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { AppSection, ClassMember, ClassNotification, MemoryPost } from './types';
import { MEMORY_CATEGORIES } from './data/seedData';
import { useYearbookData } from './hooks/useYearbookData';
import {
  filterAndRankPosts,
  formatVietnameseDate,
  searchAlbums,
  searchMembers,
} from './utils/search';
import { exportFullYearbookPdf } from './utils/pdfExport';
import { SafeMediaImage } from './components/SafeMediaImage';
import { OfflineIndicator, PWAInstallButton } from './components/PWAWidgets';
import { UploadMemoryModal } from './components/UploadMemoryModal';
import { CreateAlbumModal } from './components/CreateAlbumModal';
import { CreateMemberModal } from './components/CreateMemberModal';
import { LightboxModal } from './components/LightboxModal';
import { MemberDetailModal } from './components/MemberDetailModal';
import { SettingsAndSecurityView } from './components/SettingsAndSecurityView';
import { AdminConsoleView } from './components/AdminConsoleView';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { TwoFactorGateModal } from './components/TwoFactorGateModal';
import { SeatingChartView } from './components/SeatingChartView';
import { ThemeAndCoverModal } from './components/ThemeAndCoverModal';

const NAV_ITEMS: Array<{ id: AppSection; label: string }> = [
  { id: 'gallery', label: 'Khoảnh khắc' },
  { id: 'members', label: 'Thành viên' },
  { id: 'seating', label: 'Sơ đồ lớp' },
  { id: 'albums', label: 'Album riêng' },
  { id: 'settings', label: 'Cá nhân hóa' },
];

export default function App() {
  const yb = useYearbookData();

  const [section, setSection] = useState<AppSection>('gallery');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Tất cả');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'image' | 'video'>('all');
  const [memberFilter, setMemberFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'likes' | 'comments'>('newest');
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadDefaults, setUploadDefaults] = useState<{ memberId?: string; albumId?: string }>({});
  const [createAlbumOpen, setCreateAlbumOpen] = useState(false);
  const [createAlbumMemberId, setCreateAlbumMemberId] = useState<string | undefined>(undefined);
  const [createMemberOpen, setCreateMemberOpen] = useState(false);
  const [activePost, setActivePost] = useState<MemoryPost | null>(null);
  const [activeMember, setActiveMember] = useState<ClassMember | null>(null);
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [twoFactorGateOpen, setTwoFactorGateOpen] = useState(false);
  const [appearanceModal, setAppearanceModal] = useState<{ open: boolean; tab: 'cover' | 'theme' }>({
    open: false,
    tab: 'cover',
  });
  const [pdfExporting, setPdfExporting] = useState(false);

  const visiblePosts = useMemo(
    () => yb.posts.filter((p) => p.status === 'approved'),
    [yb.posts]
  );

  const filteredPosts = useMemo(
    () =>
      filterAndRankPosts(visiblePosts, {
        query: searchQuery,
        category: selectedCategory,
        mediaType: mediaFilter,
        memberId: memberFilter,
        sortBy,
      }),
    [visiblePosts, searchQuery, selectedCategory, mediaFilter, memberFilter, sortBy]
  );

  const filteredMembers = useMemo(
    () => searchMembers(yb.members, searchQuery),
    [yb.members, searchQuery]
  );

  const filteredAlbums = useMemo(() => {
    const byQuery = searchAlbums(yb.albums, searchQuery);
    if (memberFilter === 'all') return byQuery;
    return byQuery.filter((a) => a.memberId === memberFilter);
  }, [yb.albums, searchQuery, memberFilter]);

  const selectedAlbum = useMemo(
    () => yb.albums.find((a) => a.id === selectedAlbumId) || null,
    [yb.albums, selectedAlbumId]
  );

  const albumPosts = useMemo(
    () =>
      selectedAlbum
        ? visiblePosts.filter(
            (p) => p.albumId === selectedAlbum.id || (!p.albumId && p.memberId === selectedAlbum.memberId)
          )
        : [],
    [selectedAlbum, visiblePosts]
  );

  const handleExportFullPdf = async () => {
    setPdfExporting(true);
    try {
      await exportFullYearbookPdf(yb.members, yb.albums, visiblePosts);
      yb.pushToast('Đã xuất tệp PDF kỷ yếu', 'Tệp Kỷ Yếu Lớp 10A2 đã tải xuống để lưu trữ ngoại tuyến.', 'success');
    } catch (err) {
      console.error(err);
      yb.pushToast('Không thể xuất PDF', 'Vui lòng thử lại sau giây lát.', 'error');
    } finally {
      setPdfExporting(false);
    }
  };

  const handleOpenUpload = (memberId?: string, albumId?: string) => {
    if (!yb.user) {
      void yb.login();
      return;
    }
    setUploadDefaults({ memberId, albumId });
    setUploadModalOpen(true);
  };

  const handleOpenCreateAlbum = (memberId?: string) => {
    if (!yb.user) {
      void yb.login();
      return;
    }
    setCreateAlbumMemberId(memberId);
    setCreateAlbumOpen(true);
  };

  const handleOpenNotification = (n: ClassNotification) => {
    if (n.targetPostId) {
      const found = yb.posts.find((p) => p.id === n.targetPostId);
      if (found) {
        setSection('gallery');
        setActivePost(found);
        return;
      }
    }
    if (n.targetMemberId) {
      const foundMember = yb.members.find((m) => m.id === n.targetMemberId);
      if (foundMember) {
        setSection('members');
        setActiveMember(foundMember);
      }
    }
  };

  const nextRollNumber = String(yb.members.length + 1).padStart(2, '0');

  return (
    <div className="min-h-screen flex flex-col text-zinc-900 dark:text-zinc-100 pb-16 md:pb-0">
      {/* STRICT 3-ZONE TOP BAR CONTRACT */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800 bg-stone-50/92 dark:bg-zinc-950/92 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setSection('gallery');
              setSelectedAlbumId(null);
            }}
            className="font-editorial text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 whitespace-nowrap shrink-0"
          >
            Kỷ Yếu 10A2
          </button>

          {/* Zone 2: 5 clean single-line text nav links */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setSelectedAlbumId(null);
                  }}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
                      : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="shrink-0">
            {yb.user ? (
              <button
                type="button"
                onClick={() => handleOpenUpload()}
                className="accent-btn inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Đăng kỷ niệm
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void yb.login()}
                className="accent-btn inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Đăng nhập lớp
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 space-y-10">
        {/* EDITORIAL HERO: Supports both Split Editorial & Full-Width Cover Banner layouts */}
        {section === 'gallery' && (
          <section className="space-y-8">
            {yb.settings.heroLayout === 'banner' ? (
              <div className="relative rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 min-h-[360px] sm:min-h-[430px] flex items-end">
                <SafeMediaImage
                  src={yb.classAppearance.coverImageUrl}
                  alt={yb.classAppearance.coverCaption || 'Ảnh bìa tập thể lớp 10A2'}
                  className={`absolute inset-0 w-full h-full object-cover ${
                    yb.classAppearance.coverPosition === 'top'
                      ? 'object-top'
                      : yb.classAppearance.coverPosition === 'bottom'
                        ? 'object-bottom'
                        : 'object-center'
                  }`}
                  fallbackTitle="Tập thể lớp 10A2"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15" />

                {/* Top-right Quick Customize Controls on Cover */}
                <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAppearanceModal({ open: true, tab: 'cover' })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-950/70 hover:bg-zinc-950/90 text-white border border-white/15 backdrop-blur-md text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Đổi ảnh bìa
                  </button>
                  <button
                    type="button"
                    onClick={() => setAppearanceModal({ open: true, tab: 'theme' })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-950/70 hover:bg-zinc-950/90 text-white border border-white/15 backdrop-blur-md text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    <Palette className="w-3.5 h-3.5" />
                    Đổi giao diện
                  </button>
                </div>

                <div className="relative z-10 w-full p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                  <div className="text-white space-y-3 max-w-2xl">
                    <p className="text-xs font-medium text-white/80">
                      {yb.classAppearance.coverKicker || 'Niên khóa 2025 – 2026 · Lưu bút số tập thể 10A2'}
                    </p>
                    <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.12]">
                      {yb.classAppearance.heroTitle}
                    </h1>
                    <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-[58ch]">
                      {yb.classAppearance.heroSubtitle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => (yb.user ? handleOpenUpload() : void yb.login())}
                      className="accent-btn inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      {yb.user ? 'Đăng ảnh hoặc video mới' : 'Đăng nhập bằng Google'}
                    </button>
                    <button
                      type="button"
                      disabled={pdfExporting}
                      onClick={() => void handleExportFullPdf()}
                      className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-md text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-50"
                    >
                      <FileDown className="w-4 h-4" />
                      {pdfExporting ? 'Đang tạo PDF...' : 'Xuất sách PDF'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-between py-2 space-y-6">
                  <div className="space-y-4">
                    <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Niên khóa 2025 – 2026 · Lưu bút số tập thể 10A2
                    </p>
                    <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 leading-[1.12]">
                      {yb.classAppearance.heroTitle}
                    </h1>
                    <p className="text-base text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-[54ch]">
                      {yb.classAppearance.heroSubtitle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <button
                      type="button"
                      onClick={() => (yb.user ? handleOpenUpload() : void yb.login())}
                      className="accent-btn inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      {yb.user ? 'Đăng ảnh hoặc video mới' : 'Đăng nhập bằng Google'}
                    </button>
                    <button
                      type="button"
                      disabled={pdfExporting}
                      onClick={() => void handleExportFullPdf()}
                      className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap disabled:opacity-50"
                    >
                      <FileDown className="w-4 h-4" />
                      {pdfExporting ? 'Đang tạo PDF...' : 'Xuất sách PDF'}
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <div className="relative rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 h-[300px] sm:h-[380px] lg:h-full min-h-[340px]">
                    <SafeMediaImage
                      src={yb.classAppearance.coverImageUrl}
                      alt={yb.classAppearance.coverCaption || 'Tập thể lớp 10A2'}
                      className={`w-full h-full object-cover ${
                        yb.classAppearance.coverPosition === 'top'
                          ? 'object-top'
                          : yb.classAppearance.coverPosition === 'bottom'
                            ? 'object-bottom'
                            : 'object-center'
                      }`}
                      fallbackTitle="Tập thể lớp 10A2"
                    />
                    <button
                      type="button"
                      onClick={() => setAppearanceModal({ open: true, tab: 'cover' })}
                      className="absolute top-4 right-4 z-10 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-950/70 hover:bg-zinc-950/90 text-white border border-white/15 backdrop-blur-md text-xs font-medium transition-colors whitespace-nowrap"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Đổi ảnh bìa
                    </button>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex items-end p-6 pointer-events-none">
                      <div className="text-white space-y-1">
                        {yb.classAppearance.coverKicker && (
                          <p className="text-xs text-white/80">{yb.classAppearance.coverKicker}</p>
                        )}
                        {yb.classAppearance.coverCaption && (
                          <p className="font-editorial text-lg sm:text-xl font-medium">
                            {yb.classAppearance.coverCaption}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Full-width 4-column editorial metrics row below split */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-6 border-y border-zinc-200 dark:border-zinc-800">
              <div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Thành viên 10A2</p>
                <p className="font-editorial text-2xl sm:text-3xl font-semibold text-zinc-900 dark:text-zinc-100 mt-1 tabular-nums">
                  {yb.members.length} hồ sơ
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Album cá nhân</p>
                <p className="font-editorial text-2xl sm:text-3xl font-semibold text-zinc-900 dark:text-zinc-100 mt-1 tabular-nums">
                  {yb.albums.length} tập ảnh
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Khoảnh khắc lưu giữ</p>
                <p className="font-editorial text-2xl sm:text-3xl font-semibold text-zinc-900 dark:text-zinc-100 mt-1 tabular-nums">
                  {visiblePosts.length} kỷ niệm
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Chế độ đồng bộ</p>
                <p className="font-editorial text-2xl sm:text-3xl font-semibold text-zinc-900 dark:text-zinc-100 mt-1">
                  {yb.user ? (yb.syncReady ? 'Trực tiếp' : 'Đang đồng bộ') : 'Xem trước'}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* WORKSPACE UTILITY TOOLBAR (Smart Search, Notifications, Dark Mode, Account, PWA) */}
        <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Vietnamese diacritic-insensitive Smart Search */}
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm thông minh không dấu: tên bạn, địa điểm, 'da lat', 'van nghe'..."
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 surface-card pl-10 pr-9 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setNotifDrawerOpen(true);
                if (yb.unreadNotificationsCount > 0) {
                  void yb.markNotificationsRead();
                }
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Thông báo</span>
              {yb.unreadNotificationsCount > 0 && (
                <span className="font-mono font-semibold accent-text tabular-nums">
                  ({yb.unreadNotificationsCount})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setAppearanceModal({ open: true, tab: 'theme' })}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
            >
              <Palette className="w-3.5 h-3.5" />
              Giao diện & Bìa
            </button>

            <button
              type="button"
              onClick={() => void yb.updateUserSettings({ darkMode: !yb.settings.darkMode })}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
            >
              {yb.settings.darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {yb.settings.darkMode ? 'Sáng' : 'Tối'}
            </button>

            <button
              type="button"
              onClick={() => {
                setSection('admin');
                setSelectedAlbumId(null);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                section === 'admin'
                  ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                  : 'border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              Quản trị
            </button>

            <PWAInstallButton compact />

            {yb.user && (
              <button
                type="button"
                onClick={() => void yb.logout()}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors whitespace-nowrap"
                title={yb.user.email || undefined}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="max-w-[110px] truncate">{yb.user.displayName || 'Đăng xuất'}</span>
              </button>
            )}
          </div>
        </section>

        {/* ==================== SECTION 1: GALLERY & SMART FILTERS ==================== */}
        {section === 'gallery' && (
          <section className="space-y-6">
            {/* Filter Controls Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {MEMORY_CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Media Type Segmented Filter */}
                <div className="inline-flex p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  {[
                    { id: 'all' as const, label: 'Tất cả' },
                    { id: 'image' as const, label: 'Ảnh' },
                    { id: 'video' as const, label: 'Video' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMediaFilter(opt.id)}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        mediaFilter === opt.id
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                          : 'text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Lọc theo thành viên"
                  value={memberFilter}
                  onChange={(e) => setMemberFilter(e.target.value)}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 surface-card px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                >
                  <option value="all">Mọi thành viên</option>
                  {yb.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      #{m.rollNumber} {m.fullName}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Sắp xếp bài viết"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'newest' | 'likes' | 'comments')}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 surface-card px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                >
                  <option value="newest">Mới nhất</option>
                  <option value="likes">Nhiều yêu thích</option>
                  <option value="comments">Nhiều bình luận</option>
                </select>
              </div>
            </div>

            {/* Bento Photography Grid */}
            {filteredPosts.length === 0 ? (
              <div className="py-16 text-center border border-dashed border-zinc-300 dark:border-zinc-800 rounded-2xl space-y-3">
                <p className="text-base font-medium text-zinc-800 dark:text-zinc-200">
                  Không tìm thấy khoảnh khắc nào khớp với bộ lọc hiện tại.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('Tất cả');
                    setMediaFilter('all');
                    setMemberFilter('all');
                  }}
                  className="text-xs font-semibold accent-text hover:underline"
                >
                  Đặt lại toàn bộ bộ lọc
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredPosts.map((post, idx) => {
                  const isFeatured = idx === 0 && filteredPosts.length >= 4 && !searchQuery;
                  const liked = yb.likedPostIds.has(post.id);
                  return (
                    <article
                      key={post.id}
                      className={`group rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 ${
                        isFeatured ? 'md:col-span-2 lg:col-span-2' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActivePost(post)}
                        className={`relative w-full overflow-hidden text-left bg-zinc-100 dark:bg-zinc-900 ${
                          isFeatured ? 'aspect-[16/9]' : 'aspect-[4/3]'
                        }`}
                      >
                        <SafeMediaImage
                          src={post.mediaType === 'image' ? post.mediaUrl : post.posterUrl}
                          alt={post.title}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          fallbackTitle={post.title}
                        />
                        {post.mediaType === 'video' && (
                          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                            <div className="w-12 h-12 rounded-full bg-white/90 text-zinc-900 flex items-center justify-center shadow-lg">
                              <Film className="w-5 h-5" />
                            </div>
                          </div>
                        )}
                      </button>

                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            {post.category} · {post.eventDate || formatVietnameseDate(post.createdAtMs)}
                            {post.mediaType === 'video' ? ' · Video' : ''}
                          </p>
                          <button
                            type="button"
                            onClick={() => setActivePost(post)}
                            className="text-left block"
                          >
                            <h3 className="font-editorial text-xl font-semibold text-zinc-900 dark:text-zinc-100 leading-snug group-hover:underline">
                              {post.title}
                            </h3>
                          </button>
                          <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                            {post.caption}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                          <span className="truncate">
                            {post.memberName || post.authorName}
                          </span>
                          <div className="flex items-center gap-4 shrink-0">
                            <button
                              type="button"
                              onClick={() => void yb.toggleLikePost(post)}
                              className={`inline-flex items-center gap-1.5 font-medium transition-colors ${
                                liked ? 'accent-text' : 'hover:text-zinc-900 dark:hover:text-zinc-100'
                              }`}
                            >
                              <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                              <span className="tabular-nums">{post.likesCount}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setActivePost(post)}
                              className="inline-flex items-center gap-1.5 font-medium hover:text-zinc-900 dark:hover:text-zinc-100"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span className="tabular-nums">{post.commentsCount}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ==================== SECTION 2: CLASS 10A2 MEMBERS DIRECTORY ==================== */}
        {section === 'members' && (
          <section className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Danh bạ niên khóa 2025 – 2026 · {filteredMembers.length} gương mặt
                </p>
                <h2 className="text-3xl md:text-4xl font-semibold text-zinc-900 dark:text-zinc-100 mt-1.5">
                  Thành viên lớp 10A2
                </h2>
              </div>
              <button
                type="button"
                onClick={() => (yb.user ? setCreateMemberOpen(true) : void yb.login())}
                className="accent-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                Thêm thành viên mới
              </button>
            </div>

            {/* 3-in-a-Row Editorial Student Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredMembers.map((member) => {
                const albumCount = yb.albums.filter((a) => a.memberId === member.id).length;
                const postCount = visiblePosts.filter((p) => p.memberId === member.id).length;
                return (
                  <article
                    key={member.id}
                    className="rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card p-6 flex flex-col justify-between gap-5 transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <div className="space-y-4">
                      <div className="flex items-start gap-4">
                        <SafeMediaImage
                          src={member.avatarUrl}
                          alt={member.fullName}
                          className="w-24 h-24 rounded-xl object-cover shrink-0 border border-zinc-200 dark:border-zinc-800"
                          fallbackTitle={member.fullName}
                        />
                        <div className="min-w-0">
                          <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                            #{member.rollNumber} · {member.birthDayLabel}
                          </p>
                          <h3 className="font-editorial text-xl font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                            {member.fullName}
                          </h3>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                            {member.nickname} · {member.roleTitle}
                          </p>
                        </div>
                      </div>

                      <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                        {member.quote ? `“${member.quote}”` : member.bio}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-2 text-xs">
                      <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {albumCount} album · {postCount} kỷ niệm
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveMember(member)}
                        className="font-semibold accent-text hover:underline whitespace-nowrap"
                      >
                        Mở hồ sơ & Lưu bút →
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* ==================== SECTION 2.5: 3-YEAR CLASSROOM SEATING CHART ==================== */}
        {section === 'seating' && (
          <SeatingChartView
            charts={yb.seatingCharts}
            members={yb.members}
            searchQuery={searchQuery}
            isSignedIn={!!yb.user}
            onSaveChart={yb.saveSeatingChart}
            onSelectMember={(member) => setActiveMember(member)}
            onLogin={yb.login}
            onToast={yb.pushToast}
          />
        )}

        {/* ==================== SECTION 3: INDIVIDUAL MEMBER ALBUMS ==================== */}
        {section === 'albums' && (
          <section className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Bộ sưu tập phân chia riêng biệt cho từng bạn lớp 10A2
                </p>
                <h2 className="text-3xl md:text-4xl font-semibold text-zinc-900 dark:text-zinc-100 mt-1.5">
                  {selectedAlbum ? selectedAlbum.title : 'Album riêng từng thành viên'}
                </h2>
              </div>

              <div className="flex items-center gap-2.5">
                {selectedAlbum && (
                  <button
                    type="button"
                    onClick={() => setSelectedAlbumId(null)}
                    className="px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium"
                  >
                    ← Tất cả album
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    selectedAlbum
                      ? handleOpenUpload(selectedAlbum.memberId, selectedAlbum.id)
                      : handleOpenCreateAlbum()
                  }
                  className="accent-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap"
                >
                  {selectedAlbum ? (
                    <>
                      <Plus className="w-4 h-4" /> Thêm ảnh / video vào album
                    </>
                  ) : (
                    <>
                      <FolderPlus className="w-4 h-4" /> Tạo album thành viên
                    </>
                  )}
                </button>
              </div>
            </div>

            {selectedAlbum ? (
              <div className="space-y-6">
                <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
                  Album thuộc về <strong className="text-zinc-900 dark:text-zinc-100">{selectedAlbum.memberName}</strong> · {selectedAlbum.description}
                </p>

                {albumPosts.length === 0 ? (
                  <div className="py-14 text-center border border-dashed border-zinc-300 dark:border-zinc-800 rounded-2xl space-y-3">
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      Album này chưa có ảnh hoặc video nào.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleOpenUpload(selectedAlbum.memberId, selectedAlbum.id)}
                      className="accent-btn px-4 py-2 rounded-lg text-xs font-medium"
                    >
                      Đăng khoảnh khắc đầu tiên vào album
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {albumPosts.map((post) => (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => setActivePost(post)}
                        className="group rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card overflow-hidden text-left"
                      >
                        <div className="aspect-[4/3] overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                          <SafeMediaImage
                            src={post.mediaType === 'image' ? post.mediaUrl : post.posterUrl}
                            alt={post.title}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            fallbackTitle={post.title}
                          />
                        </div>
                        <div className="p-4">
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            {post.eventDate || formatVietnameseDate(post.createdAtMs)} · {post.location}
                          </p>
                          <h3 className="font-editorial text-lg font-semibold text-zinc-900 dark:text-zinc-100 mt-1 line-clamp-1">
                            {post.title}
                          </h3>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMemberFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      memberFilter === 'all'
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                    }`}
                  >
                    Tất cả thành viên
                  </button>
                  {yb.members.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMemberFilter(m.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        memberFilter === m.id
                          ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                      }`}
                    >
                      {m.fullName}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredAlbums.map((alb) => {
                    const count = visiblePosts.filter((p) => p.albumId === alb.id).length;
                    return (
                      <button
                        key={alb.id}
                        type="button"
                        onClick={() => setSelectedAlbumId(alb.id)}
                        className="group rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card overflow-hidden text-left flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                      >
                        <div className="aspect-[16/10] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                          <SafeMediaImage
                            src={alb.coverUrl}
                            alt={alb.title}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            fallbackTitle={alb.title}
                          />
                        </div>
                        <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                          <div>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                              {alb.memberName} · {count} ảnh & video · {alb.visibility === 'private' ? 'Riêng tư' : 'Cả lớp'}
                            </p>
                            <h3 className="font-editorial text-xl font-semibold text-zinc-900 dark:text-zinc-100 mt-1 group-hover:underline">
                              {alb.title}
                            </h3>
                            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1.5 line-clamp-2 leading-relaxed">
                              {alb.description}
                            </p>
                          </div>
                          <span className="text-xs font-semibold accent-text">
                            Mở tập album →
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* ==================== SECTION 4: PERSONALIZATION, 2FA, BACKUP ==================== */}
        {section === 'settings' && (
          <SettingsAndSecurityView
            userEmail={yb.user?.email || null}
            userUid={yb.user?.uid || null}
            isSignedIn={!!yb.user}
            settings={yb.settings}
            classAppearance={yb.classAppearance}
            security={yb.security}
            backups={yb.backups}
            onUpdateSettings={yb.updateUserSettings}
            onOpenCoverEditor={() => setAppearanceModal({ open: true, tab: 'cover' })}
            onUpdateSecurity={yb.updateUserSecurity}
            onManualBackup={() => yb.createCloudBackup('manual')}
            onExportJson={yb.exportBackupJson}
            onExportFullPdf={handleExportFullPdf}
            onLogin={yb.login}
            onToast={yb.pushToast}
          />
        )}

        {/* ==================== SECTION 5: ADMIN RBAC CONSOLE ==================== */}
        {section === 'admin' && (
          <AdminConsoleView
            isSignedIn={!!yb.user}
            isAdmin={yb.isAdmin}
            isBootstrapAdmin={yb.isBootstrapAdmin}
            currentUid={yb.user?.uid || null}
            currentEmail={yb.user?.email || null}
            twoFactorEnabled={Boolean(yb.security?.twoFactorEnabled)}
            twoFactorUnlocked={yb.twoFactorSessionUnlocked}
            onRequest2FAUnlock={() => setTwoFactorGateOpen(true)}
            posts={yb.posts}
            albums={yb.albums}
            admins={yb.admins}
            onModeratePost={yb.moderatePostStatus}
            onDeletePost={yb.deletePost}
            onDeleteAlbum={yb.deleteAlbum}
            onGrantAdmin={yb.grantAdminRole}
            onRevokeAdmin={yb.revokeAdminRole}
            onSendAnnouncement={yb.sendAdminAnnouncement}
            onLogin={yb.login}
          />
        )}
      </main>

      {/* QUIET EDITORIAL FOOTER */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 mt-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <p>
            Kỷ Yếu Lớp 10A2 · Niên khóa 2025 – 2026 · Lưu trữ thanh xuân trọn vẹn
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setSection('seating')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              Sơ đồ lớp 3 năm
            </button>
            <button
              type="button"
              onClick={() => void handleExportFullPdf()}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              Xuất sách PDF
            </button>
            <button
              type="button"
              onClick={() => setSection('settings')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              Cài đặt & 2FA
            </button>
            <button
              type="button"
              onClick={() => setSection('admin')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              Quản trị lớp
            </button>
          </div>
        </div>
      </footer>

      {/* COMPACT MOBILE BOTTOM NAVIGATION (≤ 56px, keeps total sticky height under 15% cap) */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-zinc-200 dark:border-zinc-800 bg-stone-50/95 dark:bg-zinc-950/95 backdrop-blur-md grid grid-cols-5"
      >
        {[
          { id: 'gallery' as const, label: 'Ảnh', icon: ImageIcon },
          { id: 'members' as const, label: 'Lớp', icon: Users },
          { id: 'seating' as const, label: 'Sơ đồ', icon: LayoutGrid },
          { id: 'albums' as const, label: 'Album', icon: FolderPlus },
          { id: 'settings' as const, label: 'Cài đặt', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSection(tab.id);
                setSelectedAlbumId(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? 'accent-text' : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* REAL-TIME TOAST ALERTS */}
      {yb.toasts.length > 0 && (
        <div className="fixed top-20 right-4 z-50 space-y-2 max-w-sm w-[calc(100vw-2rem)]">
          {yb.toasts.map((t) => (
            <div
              key={t.id}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 surface-card p-4 shadow-lg flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{t.title}</p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 leading-relaxed">
                  {t.body}
                </p>
              </div>
              <button
                type="button"
                onClick={() => yb.dismissToast(t.id)}
                aria-label="Đóng thông báo"
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <OfflineIndicator />

      {/* MODALS */}
      <UploadMemoryModal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        members={yb.members}
        albums={yb.albums}
        defaultMemberId={uploadDefaults.memberId}
        defaultAlbumId={uploadDefaults.albumId}
        onSubmit={yb.createMemoryPost}
      />

      <CreateAlbumModal
        open={createAlbumOpen}
        onClose={() => setCreateAlbumOpen(false)}
        members={yb.members}
        defaultMemberId={createAlbumMemberId}
        onSubmit={yb.createMemberAlbum}
      />

      <CreateMemberModal
        open={createMemberOpen}
        onClose={() => setCreateMemberOpen(false)}
        nextRollNumber={nextRollNumber}
        onSubmit={yb.createClassMember}
      />

      <LightboxModal
        post={activePost ? yb.posts.find((p) => p.id === activePost.id) || activePost : null}
        onClose={() => setActivePost(null)}
        currentUid={yb.user?.uid || null}
        isAdmin={yb.isAdmin}
        isLiked={activePost ? yb.likedPostIds.has(activePost.id) : false}
        onToggleLike={yb.toggleLikePost}
        onDeletePost={yb.deletePost}
        subscribeComments={yb.subscribePostComments}
        onAddComment={yb.addPostComment}
        onDeleteComment={yb.deletePostComment}
      />

      <MemberDetailModal
        member={activeMember}
        onClose={() => setActiveMember(null)}
        albums={yb.albums}
        posts={visiblePosts}
        currentUid={yb.user?.uid || null}
        subscribeGuestbook={yb.subscribeMemberGuestbook}
        onAddGuestbookNote={yb.addGuestbookNote}
        onOpenCreateAlbum={(memberId) => {
          setActiveMember(null);
          handleOpenCreateAlbum(memberId);
        }}
        onOpenUploadForMember={(memberId, albumId) => {
          setActiveMember(null);
          handleOpenUpload(memberId, albumId);
        }}
        onSelectPost={(post) => {
          setActiveMember(null);
          setActivePost(post);
        }}
      />

      <NotificationsDrawer
        open={notifDrawerOpen}
        onClose={() => setNotifDrawerOpen(false)}
        notifications={yb.notifications}
        lastReadMs={yb.settings.lastReadNotificationMs}
        onMarkAllRead={yb.markNotificationsRead}
        onOpenNotification={handleOpenNotification}
      />

      <ThemeAndCoverModal
        open={appearanceModal.open}
        initialTab={appearanceModal.tab}
        onClose={() => setAppearanceModal((prev) => ({ ...prev, open: false }))}
        settings={yb.settings}
        appearance={yb.classAppearance}
        posts={visiblePosts}
        isSignedIn={!!yb.user}
        onUpdateSettings={yb.updateUserSettings}
        onUpdateAppearance={yb.updateClassAppearance}
        onLogin={yb.login}
        onToast={yb.pushToast}
      />

      <TwoFactorGateModal
        open={twoFactorGateOpen}
        onClose={() => setTwoFactorGateOpen(false)}
        security={yb.security}
        onVerified={async (remainingHashes) => {
          if (!yb.security) return;
          await yb.updateUserSecurity({
            twoFactorEnabled: yb.security.twoFactorEnabled,
            totpSecret: yb.security.totpSecret,
            recoveryCodeHashes: remainingHashes,
            lastVerifiedMs: Date.now(),
          });
          yb.setTwoFactorSessionUnlocked(true);
          yb.pushToast('Xác minh 2FA thành công', 'Phiên quản trị đã được mở khóa.', 'success');
        }}
      />
    </div>
  );
}
