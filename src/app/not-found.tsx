import Link from "next/link";

export default function NotFound() {
  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#0b0d12", color: "#f3f5f7", fontFamily: "system-ui, sans-serif" }}>
    <div style={{ textAlign: "center", padding: 24 }}>
      <p style={{ color: "#ed2946", letterSpacing: ".14em", fontSize: 11 }}>XANOUAR / KEYAUTH SQL</p>
      <h1 style={{ fontSize: 30, margin: "12px 0" }}>Page not found</h1>
      <p style={{ color: "#8b93a2", fontSize: 13 }}>The requested page is not part of this control panel.</p>
      <Link href="/" style={{ color: "#ed2946", fontSize: 12 }}>Return to dashboard</Link>
    </div>
  </main>;
}
