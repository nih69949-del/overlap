import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";

export const metadata: Metadata = {
  title: "Security · Overlap",
  description: "How Overlap protects events and responses.",
};

export default function SecurityPage() {
  return (
    <main className="doc">
      <Logo small />
      <h1>Security</h1>

      <div className="summary">
        The safest data is data we never collect. Overlap has <strong>no accounts and no passwords</strong>, so
        there&apos;s no login to steal and no password list to leak.
      </div>

      <h2>How events are protected</h2>
      <ul>
        <li>
          <strong>Links can&apos;t be guessed.</strong> Every event link ends in a random 10-character code. There are
          over a quadrillion possible codes.
        </li>
        <li>
          <strong>Hidden from search engines.</strong> Event pages tell Google and others not to list them.
        </li>
        <li>
          <strong>Encrypted connection.</strong> The whole site only works over HTTPS, so what you type is encrypted
          on the way to us.
        </li>
      </ul>

      <h2>How your responses are protected</h2>
      <ul>
        <li>
          <strong>Only you can change your response.</strong> When you first respond, your browser gets a secret key.
          Changing or removing your response requires that key, so nobody else can edit your times or reply, even if
          they type your name.
        </li>
        <li>
          <strong>Only the organizer can pick the time or delete the event.</strong> Their browser holds a separate
          secret key.
        </li>
        <li>
          <strong>We never store the keys themselves.</strong> We keep only a one-way scrambled version (a SHA-256
          hash), which can&apos;t be turned back into the key.
        </li>
      </ul>

      <h2>How the database is protected</h2>
      <ul>
        <li>
          <strong>Locked down.</strong> The database has row-level security turned on with no public access. Browsers
          can&apos;t read or write it directly; only our server can.
        </li>
        <li>
          <strong>Every request is checked.</strong> The server checks each change: that dates and times are real,
          that text isn&apos;t too long, and that you have the right key.
        </li>
        <li>
          <strong>Secrets stay on the server.</strong> Database keys are stored as encrypted settings on our host and
          are never sent to your browser.
        </li>
      </ul>

      <h2>Staying safe with your own links</h2>
      <ul>
        <li>Anyone with an event&apos;s link can see it, so only share it with the people you mean to.</li>
        <li>Use a first name or nickname. You never need to enter anything private.</li>
        <li>
          Overlap will never ask you for a password, payment, or personal details. If a page that looks like Overlap
          does, it isn&apos;t us.
        </li>
      </ul>

      <p>
        See also: <Link href="/privacy">our privacy policy</Link>.
      </p>
    </main>
  );
}
