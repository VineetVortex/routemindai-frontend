import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return <div className="empty" role="alert">
      <h2>We couldn’t display this view.</h2>
      <button className="btn" onClick={() => window.location.reload()}>Reload application</button>
    </div>
    return this.props.children
  }
}
