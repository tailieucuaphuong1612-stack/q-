import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = 'Đã xảy ra sự cố không mong muốn trong quá trình tải dữ liệu.';
    if (error.message.includes('Missing or insufficient permissions') || error.message.includes('permission-denied')) {
      readable = 'Tài khoản của bạn chưa có quyền thực hiện thao tác này hoặc phiên đăng nhập đã hết hạn.';
    } else if (error.message) {
      readable = error.message.slice(0, 220);
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-stone-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
          <div className="max-w-md w-full border border-zinc-200 dark:border-zinc-800 rounded-2xl p-8 surface-card">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400 mb-4">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h2 className="text-xl font-semibold">Thông báo hệ thống</h2>
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed mb-6">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="accent-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              Tải lại ứng dụng
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
