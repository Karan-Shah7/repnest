"use client";

/** Shown only when the frame around every page breaks, so it brings its own styles. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: "48px 20px", background: "#000", color: "#fff", fontFamily: "system-ui, sans-serif", lineHeight: 1.5 }}>
        <title>Something went wrong | RepNest</title>
        <main style={{ maxWidth: 440, margin: "0 auto" }}>
          <h1 style={{ fontSize: 32, lineHeight: 1.1 }}>Something went wrong</h1>
          <p>RepNest could not open. What you saved is still there. Try again, and if that does not help, reload the page.</p>
          <button type="button" onClick={() => retry()} style={{ minHeight: 48, padding: "0 24px", border: 0, borderRadius: 24, background: "#ff5263", color: "#000", font: "inherit", fontWeight: 700 }}>Try again</button>
        </main>
      </body>
    </html>
  );
}
