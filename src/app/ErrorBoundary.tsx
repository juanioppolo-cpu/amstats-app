import {
  Component,
  type ErrorInfo,
  type PropsWithChildren,
  type ReactNode,
} from 'react';

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<
  PropsWithChildren,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('AMS application render failed.', error, errorInfo);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main>
          <h1>No pudimos cargar esta pantalla</h1>
          <p>Recargá la página para volver a intentarlo.</p>
          <button type="button" onClick={() => window.location.reload()}>
            Recargar
          </button>
        </main>
      );
    }

    return this.props.children;
  }
}
