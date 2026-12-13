import { Component, type ReactNode } from "react";

export class StudyBoundary extends Component<{ children: ReactNode; onClose: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <button className="study-pending" onClick={this.props.onClose}>
        The study could not load. Return to the walk
      </button>
    ) : (
      this.props.children
    );
  }
}
