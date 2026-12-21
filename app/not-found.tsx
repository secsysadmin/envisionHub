import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="reading-column">
      <h1>Page Not Found</h1>
      <p className="page-intro">
        This page doesn’t exist, or it belongs to a different registration.
      </p>
      <p className="section-gap">
        <Link href="/">Go to the home page</Link> or <Link href="/register">resume a registration</Link>.
      </p>
    </main>
  );
}
