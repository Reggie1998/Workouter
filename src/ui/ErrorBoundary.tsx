import { Component, type ReactNode } from 'react';

/** Keeps one broken page from blanking the whole app (and the running workout). */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(prev: { resetKey?: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mt-10 rounded-2xl bg-rose-500/10 p-4 text-sm ring-1 ring-rose-500/40">
        <div className="font-semibold text-rose-200">Something went wrong on this page.</div>
        <div className="mt-1 text-rose-200/70">{this.state.error.message}</div>
        <div className="mt-2 text-slate-400">Your data is safe. Switch tabs or reload.</div>
      </div>
    );
  }
}
