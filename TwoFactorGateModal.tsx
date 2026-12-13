import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import type { UserSecurity } from '../types';
import { hashRecoveryCode, verifyTotpCode } from '../utils/totp';

interface TwoFactorGateModalProps {
  open: boolean;
  onClose: () => void;
  security: UserSecurity | null;
  onVerified: (remainingRecoveryHashes: string[]) => Promise<void>;
}

export const TwoFactorGateModal: React.FC<TwoFactorGateModalProps> = ({
  open,
  onClose,
  security,
  onVerified,
}) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  if (!open || !security) return null;

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setChecking(true);
    try {
      const trimmed = code.trim();
      if (/^\d{6}$/.test(trimmed)) {
        const ok = await verifyTotpCode(security.totpSecret, trimmed);
        if (ok) {
          await onVerified(security.recoveryCodeHashes);
          setCode('');
          onClose();
          return;
        }
      } else {
        const hashed = await hashRecoveryCode(trimmed);
        if (security.recoveryCodeHashes.includes(hashed)) {
          const remaining = security.recoveryCodeHashes.filter((h) => h !== hashed);
          await onVerified(remaining);
          setCode('');
          onClose();
          return;
        }
      }
      setError('Mã 6 chữ số hoặc mã khôi phục không chính xác.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <Lock className="w-5 h-5 accent-text" />
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Xác minh hai lớp (2FA)
            </h3>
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

        <form onSubmit={handleVerify} className="mt-5 space-y-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Nhập mã TOTP 6 chữ số từ ứng dụng xác thực hoặc nhập một mã khôi phục dạng <span className="font-mono">10A2-XXXX-XXXX</span>.
          </p>
          <input
            type="text"
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Mã 6 chữ số hoặc mã khôi phục"
            className="w-full font-mono text-center tracking-widest rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-3 text-base"
          />
          {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm text-zinc-600 dark:text-zinc-400"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={checking}
              className="accent-btn px-5 py-2 rounded-lg text-sm font-medium disabled:opacity-50"
            >
              {checking ? 'Đang kiểm tra...' : 'Xác minh'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
