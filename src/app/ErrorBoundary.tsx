import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertOctagon, RotateCcw, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface State {
  error: Error | null;
}

/** Catches render errors so a failing page never blanks the whole application. */
export class RouteErrorBoundary extends Component<{ children: ReactNode; fullPage?: boolean }, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    // Hook point for client telemetry (e.g. Application Insights) — never log PII here.
    console.error('[CrewRail] UI error', error.message, info.componentStack?.split('\n').slice(0, 4).join('\n'));
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className={this.props.fullPage ? 'flex min-h-screen items-center justify-center p-6' : 'py-16'}>
        <div className="mx-auto max-w-md text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertOctagon className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-semibold">This screen ran into a problem</h1>
          <p className="mt-1 text-sm text-muted-foreground">The error has been contained; the rest of CrewRail is still working. Try reloading this view.</p>
          <pre className="mt-3 max-h-24 overflow-auto rounded bg-muted p-2 text-left text-[11px] text-muted-foreground">{this.state.error.message}</pre>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="outline" onClick={() => (window.location.href = '/')}><Home /> Home</Button>
            <Button onClick={() => this.setState({ error: null })}><RotateCcw /> Retry</Button>
          </div>
        </div>
      </div>
    );
  }
}
