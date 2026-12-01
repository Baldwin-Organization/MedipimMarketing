import { Component, type ReactNode } from 'react';
import { t } from '../i18n';
import { Button, EmptyState } from './ui';

/** Keeps a failing page from blanking the whole app: shows a message with a reload button instead. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mc-crashed" role="alert">
        <EmptyState icon="warning" title={t.app.crashed}>{t.app.crashedHint}</EmptyState>
        <Button startIcon="refresh" onClick={() => window.location.reload()}>{t.app.reload}</Button>
      </div>
    );
  }
}
