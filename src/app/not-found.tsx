import Link from "next/link";
import Logo from "@/components/Logo";

export default function NotFound() {
  return (
    <main className="home narrow">
      <Logo />
      <h1>We couldn&apos;t find that event.</h1>
      <p className="lead">The link may have a typo, or the event may have been removed.</p>
      <Link href="/" className="primary big">
        Make a new event
      </Link>
    </main>
  );
}
