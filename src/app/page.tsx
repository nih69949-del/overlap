import CreateForm from "@/components/CreateForm";
import Logo from "@/components/Logo";

export default function Home() {
  return (
    <main className="home">
      <section className="hero">
        <Logo />
        <h1>Find a time that works for everyone.</h1>
        <p className="lead">
          Pick some days, send one link to the group chat, and everyone drags over when they&apos;re free. Overlap
          shows the best time. No accounts, no app to download.
        </p>
        <ol className="steps">
          <li>
            <strong>Create</strong> an event and pick possible days
          </li>
          <li>
            <strong>Share</strong> the link with your group
          </li>
          <li>
            <strong>See</strong> when the most people are free
          </li>
        </ol>
      </section>
      <CreateForm />
    </main>
  );
}
