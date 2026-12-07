import { Component, ErrorInfo, ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Kahaf ErrorBoundary caught error:', error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      let friendlyMessage =
        'Something went wrong while syncing with Kahaf. Please reload to continue.';
      if (this.state.message.includes('Quota exceeded')) {
        friendlyMessage =
          'Daily Firestore quota has been reached. Quota resets at midnight Pacific Time.';
      } else if (this.state.message.includes('Missing or insufficient permissions')) {
        friendlyMessage =
          'Your session could not be verified for this action. Please sign in again or reload.';
      }

      return (
        <div className="min-h-screen bg-[#0C0D10] text-[#F2EFE9] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#13151A] border border-white/[0.08] rounded-xl p-8 space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-mono text-[#D99B4E]">Kahaf</p>
              <h1 className="text-xl font-semibold tracking-tight text-[#F2EFE9]">
                Connection interrupted
              </h1>
              <p className="text-sm text-[#9A9891] leading-relaxed">
                {friendlyMessage}
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D99B4E] text-[#0C0D10] text-sm font-semibold hover:bg-[#E5A95E] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Kahaf
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
