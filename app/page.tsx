export default function Home() {
  return (
    <main style={{ fontFamily: "system-ui", padding: 40, maxWidth: 640 }}>
      <h1>Mikoroku OG Service</h1>
      <p>
        Endpoint: <code>/api/og</code>
      </p>
      <p>
        Protect with header <code>x-og-key</code> or query <code>key</code>.
      </p>
      <p style={{ color: "#666", marginTop: 24 }}>
        This is an internal microservice. Do not expose without API key.
      </p>
    </main>
  );
}
