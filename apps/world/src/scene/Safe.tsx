import { Component, type ReactNode } from "react";

/** Keeps one failing scene part from taking down the whole world; logs the error instead. */
export class Safe extends Component<{ name: string; children: ReactNode }, { err: string | null }> {
  state = { err: null as string | null };
  static getDerivedStateFromError(e: Error) { return { err: e.message }; }
  componentDidCatch(e: Error) { console.warn(`[${this.props.name}] failed:`, e); (window as any).__failed = { ...(window as any).__failed, [this.props.name]: `${e.message}\n${e.stack}` }; }
  render() { return this.state.err ? null : this.props.children; }
}
