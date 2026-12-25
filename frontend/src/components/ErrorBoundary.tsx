import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Page crashed:", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="panel mx-auto my-8 max-w-md p-6 text-center">
        <h1 className="text-xl">This page stopped working</h1>
        <p className="mt-2 text-muted-foreground">Reload to try again.</p>
        <button type="button" onClick={() => window.location.reload()} className="btn btn-primary mt-4">
          Reload
        </button>
      </div>
    );
  }
}
