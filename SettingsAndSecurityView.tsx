import React, { useEffect, useState } from 'react';
import {
  Bell,
  Camera,
  Check,
  Cloud,
  Copy,
  Download,
  FileDown,
  KeyRound,
  LayoutTemplate,
  Lock,
  Moon,
  Palette,
  RefreshCw,
  ShieldCheck,
  Sun,
  Type,
} from 'lucide-react';
import type { ClassAppearance, CloudBackup, HeadingFont, HeroLayout, UserSecurity, UserSettings } from '../types';
import {
  buildOtpAuthUri,
  generateBase32Secret,
  generateRecoveryCodes,
  generateTotpCode,
  getTotpSecondsRemaining,
  hashRecoveryCode,
  verifyTotpCode,
} from '../utils/totp';
import { formatVietnameseDateTime } from '../utils/search';
import { PWAInstallButton } from './PWAWidgets';
import { SafeMediaImage } from './SafeMediaImage';
import {
  ACCENT_THEME_OPTIONS,
  FONT_SCALE_OPTIONS,
  QUICK_THEME_PRESETS,
  SURFACE_TONE_OPTIONS,
} from './ThemeAndCoverModal';

interface SettingsAndSecurityViewProps {
  userEmail: string | null;
  userUid: string | null;
  isSignedIn: boolean;
  settings: Omit<UserSettings, 'ownerId'>;
  classAppearance: ClassAppearance;
  security: UserSecurity | null;
  backups: CloudBackup[];
  onUpdateSettings: (partial: Partial<Omit<UserSettings, 'ownerId'>>) => Promise<void>;
  onOpenCoverEditor: () => void;
  onUpdateSecurity: (next: Omit<UserSecurity, 'ownerId' | 'updatedAt'>) => Promise<void>;
  onManualBackup: () => Promise<void>;
  onExportJson: () => void;
  onExportFullPdf: () => Promise<void>;
  onLogin: () => Promise<void>;
  onToast: (title: string, body: string, kind?: 'info' | 'success' | 'error') => void;
}

export const SettingsAndSecurityView: React.FC<SettingsAndSecurityViewProps> = ({
  userEmail,
  userUid,
  isSignedIn,
  settings,
  classAppearance,
  security,
  backups,
  onUpdateSettings,
  onOpenCoverEditor,
  onUpdateSecurity,
  onManualBackup,
  onExportJson,
  onExportFullPdf,
  onLogin,
  onToast,
}) => {
  const [setupSecret, setSetupSecret] = useState('');
  const [liveCode, setLiveCode] = useState('------');
  const [secondsLeft, setSecondsLeft] = useState(getTotpSecondsRemaining());
  const [verifyInput, setVerifyInput] = useState('');
  const [freshRecoveryCodes, setFreshRecoveryCodes] = useState<string[]>([]);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  const activeSecret = setupSecret || security?.totpSecret || '';

  useEffect(() => {
    if (!activeSecret) return;
    let active = true;
    const tick = async () => {
      const code = await generateTotpCode(activeSecret);
      if (active) {
        setLiveCode(code);
        setSecondsLeft(getTotpSecondsRemaining());
      }
    };
    void tick();
    const timer = window.setInterval(() => void tick(), 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [activeSecret]);

  const handleToggleBrowserPush = async () => {
    if (typeof Notification === 'undefined') {
      onToast('Không hỗ trợ thông báo đẩy', 'Trình duyệt hiện tại không hỗ trợ Web Notification API.', 'error');
      return;
    }
    if (!settings.browserPushEnabled) {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        await onUpdateSettings({ browserPushEnabled: true });
        onToast('Đã bật thông báo đẩy', 'Bạn sẽ nhận thông báo tức thì khi lớp 10A2 có bài viết mới.', 'success');
      } else {
        onToast('Chưa được cấp quyền', 'Hãy cho phép thông báo trong cài đặt trình duyệt của bạn.', 'error');
      }
    } else {
      await onUpdateSettings({ browserPushEnabled: false });
    }
  };

  const handleStart2FASetup = () => {
    setSetupSecret(generateBase32Secret(20));
    setVerifyInput('');
    setFreshRecoveryCodes([]);
  };

  const handleConfirm2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setupSecret) return;
    const valid = await verifyTotpCode(setupSecret, verifyInput);
    if (!valid) {
      onToast('Mã xác thực không khớp', 'Vui lòng nhập chính xác mã 6 chữ số đang hiển thị trên ứng dụng Authenticator.', 'error');
      return;
    }
    const recovery = generateRecoveryCodes(6);
    const hashes = await Promise.all(recovery.map((c) => hashRecoveryCode(c)));
    await onUpdateSecurity({
      twoFactorEnabled: true,
      totpSecret: setupSecret,
      recoveryCodeHashes: hashes,
      lastVerifiedMs: Date.now(),
    });
    setFreshRecoveryCodes(recovery);
    setSetupSecret('');
    setVerifyInput('');
    onToast('Đã kích hoạt bảo mật 2 lớp (2FA)', 'Hãy lưu giữ 6 mã khôi phục dự phòng ở nơi an toàn.', 'success');
  };

  const handleDisable2FA = async () => {
    await onUpdateSecurity({
      twoFactorEnabled: false,
      totpSecret: '',
      recoveryCodeHashes: [],
      lastVerifiedMs: Date.now(),
    });
    setFreshRecoveryCodes([]);
    setSetupSecret('');
    onToast('Đã tắt xác thực 2 lớp', 'Bạn có thể bật lại 2FA bất kỳ lúc nào.', 'info');
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSecret(true);
      window.setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      onToast('Sao chép thủ công', 'Vui lòng bôi đen và sao chép mã khóa.', 'info');
    }
  };

  return (
    <div className="space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Cài đặt tài khoản · Đồng bộ đa thiết bị
          </p>
          <h2 className="text-3xl md:text-4xl font-semibold text-zinc-900 dark:text-zinc-100 mt-1.5">
            Cá nhân hóa, Thông báo & Bảo mật
          </h2>
        </div>
        <PWAInstallButton />
      </div>

      {/* 1. Cover Photo, Theme & Dark Mode */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-10 border-b border-zinc-200 dark:border-zinc-800">
        <div className="lg:col-span-4 space-y-2">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <Palette className="w-5 h-5 accent-text" />
            <h3 className="text-xl font-semibold">Giao diện & Ảnh bìa</h3>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Đổi ảnh bìa trang chủ của lớp 10A2, chọn nhanh bộ giao diện, chế độ tối dịu mắt, kiểu bố cục bìa và bảng màu theo sở thích cá nhân.
          </p>
        </div>

        <div className="lg:col-span-8 space-y-7">
          {/* Class Cover Photo Preview & Editor Trigger */}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 surface-card p-4 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-full sm:w-44 aspect-[16/10] rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800 shrink-0 bg-zinc-100 dark:bg-zinc-900">
              <SafeMediaImage
                src={classAppearance.coverImageUrl}
                alt="Ảnh bìa hiện tại của lớp 10A2"
                className={`w-full h-full object-cover ${
                  classAppearance.coverPosition === 'top'
                    ? 'object-top'
                    : classAppearance.coverPosition === 'bottom'
                      ? 'object-bottom'
                      : 'object-center'
                }`}
                fallbackTitle="Ảnh bìa 10A2"
              />
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Ảnh bìa trang chủ lớp 10A2
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">
                {classAppearance.coverCaption || classAppearance.heroTitle}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Tải ảnh mới từ thiết bị, dán đường dẫn hoặc chọn từ kho ảnh kỷ niệm của lớp.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenCoverEditor}
              className="accent-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Camera className="w-3.5 h-3.5" />
              Đổi ảnh bìa
            </button>
          </div>

          {/* 1-Click Theme Presets */}
          <div className="space-y-3">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Bộ giao diện chọn nhanh</p>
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
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-2.5 ${
                      isSelected
                        ? 'border-zinc-900 dark:border-zinc-100 surface-card ring-2 ring-zinc-900/15 dark:ring-zinc-100/20'
                        : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
                    }`}
                  >
                    <div
                      className="h-10 rounded-lg border border-black/10 p-1.5 flex items-center justify-between gap-2"
                      style={{ backgroundColor: preset.canvasPreview }}
                    >
                      <div
                        className="h-full flex-1 rounded border border-black/5"
                        style={{ backgroundColor: preset.cardPreview }}
                      />
                      <div
                        className="w-6 h-6 rounded shrink-0"
                        style={{ backgroundColor: preset.accentPreview }}
                      />
                    </div>
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {preset.name}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {preset.subtitle}
                        </p>
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 accent-text shrink-0 mt-0.5" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Light / Dark & Cover Layout */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-4 border-y border-zinc-200 dark:border-zinc-800">
            <div className="space-y-2.5">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Chế độ hiển thị</p>
              <div className="inline-flex p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => void onUpdateSettings({ darkMode: false })}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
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
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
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
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                <LayoutTemplate className="w-4 h-4 text-zinc-500" />
                Bố cục trang bìa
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

          {/* Accent palette */}
          <div className="space-y-3">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Tông màu chủ đạo</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
                    <span className="text-xs text-zinc-900 dark:text-zinc-100 truncate">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Surface tone, Heading font & Font scale */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-2.5">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Chất liệu nền (chế độ sáng)</p>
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
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                  <Type className="w-4 h-4 text-zinc-500" />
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
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Cỡ chữ đọc lưu bút</p>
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
      </section>

      {/* 2. Personalized Push Notifications */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-10 border-b border-zinc-200 dark:border-zinc-800">
        <div className="lg:col-span-4 space-y-2">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <Bell className="w-5 h-5 accent-text" />
            <h3 className="text-xl font-semibold">Thông báo đẩy cá nhân hóa</h3>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Chọn chính xác loại thông báo bạn muốn nhận theo thời gian thực khi bạn bè đăng ảnh, gửi bình luận hoặc Ban cán sự phát thông báo mới.
          </p>
        </div>

        <div className="lg:col-span-8 space-y-4">
          {[
            {
              key: 'notifyNewPosts' as const,
              title: 'Bài viết ảnh & video mới của lớp 10A2',
              desc: 'Nhận thông báo ngay khi có thành viên đăng khoảnh khắc mới.',
            },
            {
              key: 'notifyComments' as const,
              title: 'Bình luận & lời nhắn lưu bút mới',
              desc: 'Cập nhật khi bạn bè bình luận kỷ niệm hoặc viết lưu bút.',
            },
            {
              key: 'notifyAlbums' as const,
              title: 'Album thành viên mới được tạo',
              desc: 'Thông báo khi có tập ảnh kỷ yếu mới của thành viên lớp.',
            },
            {
              key: 'notifyAnnouncements' as const,
              title: 'Thông báo chung từ Quản trị viên 10A2',
              desc: 'Lịch chụp kỷ yếu, họp lớp và thông tin quan trọng.',
            },
          ].map((item) => {
            const enabled = settings[item.key];
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 py-3 border-b border-zinc-100 dark:border-zinc-800/80 last:border-0"
              >
                <div>
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{item.title}</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{item.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => void onUpdateSettings({ [item.key]: !enabled })}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    enabled ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-zinc-300 dark:bg-zinc-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white dark:bg-zinc-900 transition-transform ${
                      enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            );
          })}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Thông báo đẩy trên thiết bị (Web Push)
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Hiển thị thông báo hệ thống ngay cả khi bạn đang mở thẻ trình duyệt khác.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleToggleBrowserPush()}
              className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              {settings.browserPushEnabled ? 'Đang bật · Nhấn để tắt' : 'Bật thông báo đẩy trình duyệt'}
            </button>
          </div>
        </div>
      </section>

      {/* 3. Two-Factor Authentication (2FA TOTP) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-10 border-b border-zinc-200 dark:border-zinc-800">
        <div className="lg:col-span-4 space-y-2">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <ShieldCheck className="w-5 h-5 accent-text" />
            <h3 className="text-xl font-semibold">Xác thực hai lớp (2FA)</h3>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Bảo vệ tài khoản và quyền quản trị bằng mã TOTP chuẩn RFC 6238 (tương thích Google Authenticator, Authy) cùng 6 mã khôi phục mã hóa SHA-256.
          </p>
        </div>

        <div className="lg:col-span-8 space-y-5">
          {!isSignedIn ? (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Đăng nhập để thiết lập bảo mật hai lớp
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Cấu hình 2FA được lưu riêng tư và cô lập hoàn toàn theo từng tài khoản.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onLogin()}
                className="accent-btn px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap"
              >
                Đăng nhập Google
              </button>
            </div>
          ) : security?.twoFactorEnabled && !setupSecret ? (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Lock className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      Xác thực hai lớp (2FA) đang hoạt động
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                      Xác minh gần nhất: {formatVietnameseDateTime(security.lastVerifiedMs || Date.now())} · Còn {security.recoveryCodeHashes.length} mã khôi phục
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDisable2FA()}
                  className="px-4 py-2 rounded-lg border border-rose-300 dark:border-rose-800 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap"
                >
                  Tắt bảo mật 2FA
                </button>
              </div>

              {freshRecoveryCodes.length > 0 && (
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    6 mã khôi phục dự phòng (chỉ hiển thị một lần — hãy lưu lại):
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-xs">
                    {freshRecoveryCodes.map((code) => (
                      <div
                        key={code}
                        className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-center tabular-nums"
                      >
                        {code}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : setupSecret ? (
            <form
              onSubmit={handleConfirm2FA}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-5"
            >
              <div className="space-y-1">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Bước 1: Nhập khóa bí mật vào Google Authenticator / Authy
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Chọn “Nhập khóa thiết lập” theo chuẩn Time-based (30 giây) với mã khóa bên dưới.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl surface-muted">
                <div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">Khóa bí mật Base32</p>
                  <p className="font-mono text-base font-semibold tracking-wider text-zinc-900 dark:text-zinc-100 mt-0.5">
                    {setupSecret}
                  </p>
                  <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 break-all">
                    {buildOtpAuthUri(setupSecret, userEmail || userUid || '10A2')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(setupSecret)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 whitespace-nowrap"
                >
                  {copiedSecret ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedSecret ? 'Đã sao chép' : 'Sao chép khóa'}
                </button>
              </div>

              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                <span>
                  Mã TOTP hiện tại (kiểm tra đồng bộ):{' '}
                  <strong className="font-mono text-sm text-zinc-900 dark:text-zinc-100 tabular-nums">
                    {liveCode}
                  </strong>
                </span>
                <span className="tabular-nums">Đổi sau {secondsLeft}s</span>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Bước 2: Nhập mã xác thực 6 chữ số để kích hoạt
                </label>
                <div className="flex flex-wrap gap-3">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={verifyInput}
                    onChange={(e) => setVerifyInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-44 font-mono text-center tracking-[0.25em] rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 text-base tabular-nums"
                  />
                  <button
                    type="submit"
                    className="accent-btn px-5 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap"
                  >
                    Xác nhận & Kích hoạt 2FA
                  </button>
                  <button
                    type="button"
                    onClick={() => setSetupSecret('')}
                    className="px-4 py-2.5 rounded-lg text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                  >
                    Hủy
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <KeyRound className="w-5 h-5 text-zinc-400 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Xác thực hai lớp chưa được bật
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Khuyên dùng cho ban cán sự và thành viên quản lý album kỷ yếu lớp 10A2.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleStart2FASetup}
                className="accent-btn px-4 py-2.5 rounded-lg text-xs font-medium whitespace-nowrap"
              >
                Thiết lập 2FA ngay
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 4. Cloud Backup & Offline PDF Export */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 space-y-2">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <Cloud className="w-5 h-5 accent-text" />
            <h3 className="text-xl font-semibold">Sao lưu đám mây & Ngoại tuyến</h3>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Dữ liệu lớp 10A2 được lưu đệm trực tiếp trên thiết bị để xem khi mất mạng, tự động sao lưu lên đám mây và xuất trọn bộ thành sách PDF ngoại tuyến.
          </p>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <div className="flex items-center justify-between gap-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Tự động sao lưu đám mây khi đăng bài mới
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Tự động ghi nhận bản chụp trạng thái trên máy chủ đám mây mỗi khi có kỷ niệm mới.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoCloudBackup}
              onClick={() => void onUpdateSettings({ autoCloudBackup: !settings.autoCloudBackup })}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                settings.autoCloudBackup ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white dark:bg-zinc-900 transition-transform ${
                  settings.autoCloudBackup ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={pdfBusy}
              onClick={async () => {
                setPdfBusy(true);
                try {
                  await onExportFullPdf();
                } finally {
                  setPdfBusy(false);
                }
              }}
              className="accent-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium whitespace-nowrap disabled:opacity-50"
            >
              <FileDown className="w-4 h-4" />
              {pdfBusy ? 'Đang kết xuất PDF...' : 'Xuất sách Kỷ Yếu 10A2 (.PDF)'}
            </button>

            {isSignedIn && (
              <button
                type="button"
                disabled={backupBusy}
                onClick={async () => {
                  setBackupBusy(true);
                  try {
                    await onManualBackup();
                  } finally {
                    setBackupBusy(false);
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${backupBusy ? 'animate-spin' : ''}`} />
                Sao lưu đám mây ngay
              </button>
            )}

            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Tải bản sao lưu JSON
            </button>
          </div>

          {/* Backup history */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Lịch sử sao lưu đám mây ({backups.length})
            </p>
            {backups.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isSignedIn
                  ? 'Chưa có bản sao lưu thủ công hoặc tự động nào. Nhấn “Sao lưu đám mây ngay” để tạo điểm khôi phục đầu tiên.'
                  : 'Đăng nhập Google để xem và tạo lịch sử sao lưu đám mây.'}
              </p>
            ) : (
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border-t border-b border-zinc-200 dark:border-zinc-800">
                {backups.slice(0, 6).map((b) => (
                  <div key={b.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-medium text-zinc-900 dark:text-zinc-100">{b.label}</p>
                      <p className="text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                        {b.triggerType === 'auto' ? 'Tự động' : 'Thủ công'} · {b.memberCount} thành viên · {b.albumCount} album · {b.postCount} bài viết
                      </p>
                    </div>
                    <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {formatVietnameseDateTime(b.createdAtMs)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
