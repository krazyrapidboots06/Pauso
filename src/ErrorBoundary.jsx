import { Component } from "react";

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { hasError: false, error: null }; }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  componentDidCatch(error, info) { console.error("ErrorBoundary caught:", error, info); }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: "100vh", background: "#FEF2F2", display: "flex", alignItems: "center", justifyContent: "center", padding: 40 }}>
          <div style={{ background: "#fff", borderRadius: 16, padding: "40px 32px", maxWidth: 600, width: "100%", boxShadow: "0 8px 30px rgba(0,0,0,0.1)", border: "2px solid #FECACA" }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: "#DC2626", marginBottom: 12 }}>Something went wrong</h2>
            <pre style={{ fontSize: 12, color: "#7F1D1D", background: "#FEF2F2", padding: 16, borderRadius: 8, overflow: "auto", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{String(this.state.error)}</pre>
            <button onClick={() => { this.setState({ hasError: false, error: null }); }} style={{ marginTop: 16, padding: "10px 24px", background: "#3B82F6", color: "#fff", border: "none", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>Try Again</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}


export default ErrorBoundary;
