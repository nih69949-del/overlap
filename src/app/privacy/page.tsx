import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";

export const metadata: Metadata = {
  title: "Privacy Policy · Overlap",
  description: "What Overlap collects, why, and how to delete it. No accounts, no ads, no selling your data.",
};

const UPDATED = "December 23, 2026";

export default function PrivacyPage() {
  return (
    <main className="doc">
      <Logo small />
      <h1>Privacy Policy</h1>
      <p className="muted small">Last updated {UPDATED}</p>

      <div className="summary">
        <strong>The short version:</strong> Overlap has no accounts and asks for no email, phone number, or
        password. We only keep what you type into an event so the people you share it with can see it. We
        don&apos;t show ads, don&apos;t sell or share your information, and don&apos;t use tracking cookies.
      </div>

      <h2>What we collect</h2>
      <table>
        <thead>
          <tr>
            <th>What</th>
            <th>Why</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Event details you type: name, dates, times, time zone, and (for set-time events) place and notes</td>
            <td>To show the event to the people you share the link with</td>
          </tr>
          <tr>
            <td>The name you enter when you respond</td>
            <td>So the group knows who&apos;s free or coming. Any name or nickname works.</td>
          </tr>
          <tr>
            <td>The times you mark as free, or your Going / Maybe / Can&apos;t go reply</td>
            <td>To find the best time and show who&apos;s coming</td>
          </tr>
          <tr>
            <td>A scrambled version (hash) of a secret key your browser creates</td>
            <td>So only you can change your own response, and only the organizer can pick the time or delete the event</td>
          </tr>
        </tbody>
      </table>

      <h2>Who can see it</h2>
      <p>
        Anyone who has an event&apos;s link can see that event, everyone&apos;s names, and their responses. Treat the
        link like you&apos;d treat a group chat: only share it with people you want to see it. Event pages are marked
        so search engines don&apos;t list them, and links are long random codes that can&apos;t be guessed.
      </p>

      <h2>What&apos;s stored on your device</h2>
      <p>
        Your browser saves your name and your secret keys (in &quot;local storage&quot;) so you can come back and edit
        your response. This never leaves your device except to prove a change is yours. We don&apos;t use cookies for
        tracking or ads. Clearing your browser data removes it.
      </p>

      <h2>What we don&apos;t do</h2>
      <ul>
        <li>No accounts, and we never ask for your email, phone number, or password.</li>
        <li>No ads, and no advertising or analytics trackers.</li>
        <li>We don&apos;t sell, rent, or share your information with anyone.</li>
        <li>We don&apos;t read your calendar. &quot;Add to calendar&quot; buttons send the event to your calendar app; nothing comes back to us.</li>
      </ul>

      <h2>Services we use</h2>
      <ul>
        <li>
          <strong>Vercel</strong> hosts the website. Like any web host, it briefly keeps basic request logs (such
          as IP address and browser type) to keep the site running and secure.
        </li>
        <li>
          <strong>Supabase</strong> stores event data in a database in the United States.
        </li>
        <li>
          When you tap <strong>Add to Google Calendar</strong> or <strong>Outlook</strong>, you go to Google&apos;s or
          Microsoft&apos;s site, and their privacy policies apply there.
        </li>
      </ul>

      <h2>Deleting your information</h2>
      <ul>
        <li>
          <strong>Your response:</strong> open the event on the device you used and tap <em>Remove me</em> (or change
          your reply).
        </li>
        <li>
          <strong>A whole event:</strong> the organizer can tap <em>Delete this event</em> at the bottom of the event
          page. This deletes the event and every response to it.
        </li>
        <li>Events stay saved until they&apos;re deleted.</li>
      </ul>

      <h2>Kids</h2>
      <p>
        Overlap isn&apos;t meant for children under 13, and we don&apos;t knowingly collect information from them. We
        never ask for age, email, or contact details from anyone.
      </p>

      <h2>Changes</h2>
      <p>If we change this policy, we&apos;ll update it on this page and change the date at the top.</p>

      <p>
        See also: <Link href="/security">how we keep Overlap secure</Link>.
      </p>
    </main>
  );
}
