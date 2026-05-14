import React from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
}

class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(_: Error): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="flex flex-col items-center justify-center h-full bg-[#1e1e1e] text-slate-400 p-8 text-center font-mono">
          <h2 className="text-rose-500 mb-4 font-bold text-lg">Something went wrong.</h2>
          <p className="text-xs mb-6">The editor crashed during rendering. This is usually due to a synchronization error or a connection loss.</p>
          <button 
            onClick={() => window.location.reload()}
            className="bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded text-xs transition-colors"
          >
            Reload IDE
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
