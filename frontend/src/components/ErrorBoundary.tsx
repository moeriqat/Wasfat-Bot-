import { Component } from "react";
import type { ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error) {
    console.error("Error caught by boundary:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-cream p-4">
          <div className="max-w-md text-center">
            <h1 className="mb-2 font-display text-2xl text-ink">
              Something went wrong
            </h1>
            <p className="mb-4 text-muted">
              An unexpected error occurred. Please try refreshing the page.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="rounded-full bg-accent px-6 py-2 text-cream transition-colors hover:bg-accent-hover"
            >
              Refresh page
            </button>
            {this.state.error && (
              <details className="mt-4 text-left text-xs text-muted">
                <summary>Error details</summary>
                <pre className="mt-2 overflow-auto rounded bg-surface p-2">
                  {this.state.error.message}
                </pre>
              </details>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
