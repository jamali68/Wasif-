import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while syncing global data.';
      if (this.state.message.includes('Quota exceeded')) {
        friendly =
          'Daily global leaderboard quota is temporarily full. Offline play still works normally!';
      } else if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly =
          'Account verification or permission check failed. Please sign in again.';
      }

      return (
        <div className="min-h-[100dvh] w-full bg-[#091024] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-[#17213E] border border-slate-700/80 rounded-2xl p-6 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-amber-500/15 border border-amber-400/40 flex items-center justify-center mx-auto mb-3 text-amber-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="font-display text-lg font-bold text-slate-50 mb-1.5">
              Wasif Game Notice
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed mb-4">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reload Game</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
