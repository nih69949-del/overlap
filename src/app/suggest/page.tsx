import type { Metadata } from "next";
import Logo from "@/components/Logo";
import SuggestForm from "./SuggestForm";

export const metadata: Metadata = {
  title: "Suggest a feature · Overlap",
  description: "Tell us what would make Overlap better.",
};

export default function SuggestPage() {
  return (
    <main className="doc">
      <Logo small />
      <h1>Suggest a feature</h1>
      <p>
        What would make Overlap better for you? Something missing, something annoying, or an idea you&apos;d love?
        Every suggestion gets read.
      </p>
      <SuggestForm />
    </main>
  );
}
