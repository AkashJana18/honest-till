import { Component, type ReactNode } from "react";

import { Notice } from "./parts";

/** Shows a way out if a screen crashes, so nobody is left with a blank page mid-sale. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Notice>
        <h1>This screen stopped working</h1>
        <p>No money was affected. The till keeps its records on the ledger, not in this page.</p>
        <button onClick={() => location.reload()}>Reload</button>
      </Notice>
    );
  }
}
