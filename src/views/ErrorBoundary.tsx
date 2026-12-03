import { Component, type ErrorInfo, type ReactNode } from "react";
import { content } from "../helpers/content.ts";
import { reportError } from "../helpers/errorReporting.ts";

const copy = content.common.error;

type State = { failed: boolean };

/**
 * If rendering crashes, shows a short apology with a reload button instead
 * of a blank page, and reports the error to the server log.
 */
class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError(error, "render", info.componentStack ?? undefined);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-ink px-6 text-center text-parchment">
        <h1 className="font-serif text-4xl font-medium md:text-5xl">{copy.title}</h1>
        <p className="max-w-md font-serif text-lg text-parchment/80">{copy.body}</p>
        <button
          type="button"
          onClick={() => location.reload()}
          className="rounded-full border border-gold px-6 py-2 font-sans text-sm text-gold transition-colors hover:bg-gold hover:text-ink"
        >
          {copy.reload}
        </button>
      </main>
    );
  }
}

export default ErrorBoundary;
