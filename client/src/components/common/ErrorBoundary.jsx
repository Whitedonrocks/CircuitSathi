import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error.',
    };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center bg-base-100 text-base-content px-4">
          <div className="max-w-md w-full border border-base-300 bg-base-200/50 p-8 text-center space-y-4">
            <AlertTriangle className="size-8 text-error mx-auto" aria-hidden="true" />
            <h1 className="font-display text-2xl font-medium">Something went wrong</h1>
            <p className="text-xs text-base-content/70">{this.state.errorMessage}</p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="btn-arch-solid"
              >
                <RotateCcw className="size-3.5" /> Reload Page
              </button>
              <a href="/" className="btn-arch">
                Go Home
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
