import CreateForm from "@/components/CreateForm";
import Logo from "@/components/Logo";
import MyEvents from "@/components/MyEvents";

export default async function Home({ searchParams }: PageProps<"/">) {
  const deleted = (await searchParams).deleted === "1";
  return (
    <main className="home">
      <section className="hero">
        {deleted && <p className="notice-ok">Your event was deleted.</p>}
        <Logo />
        <h1>Find a time that works for everyone.</h1>
        <p className="lead">
          Pick some days, send one link to the group chat, and everyone drags over when they&apos;re free. Overlap
          shows the best time. Already know the time? Share it, and everyone adds it to their calendar in one tap.
          No accounts, no app to download.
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
        <MyEvents />
      </section>
      <CreateForm />
    </main>
  );
}
