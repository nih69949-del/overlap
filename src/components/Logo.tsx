import Link from "next/link";

// Two overlapping circles: the "overlap" of everyone's free time.
export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="12" cy="16" r="9" fill="#4f46e5" opacity="0.35" />
      <circle cx="20" cy="16" r="9" fill="#4f46e5" opacity="0.35" />
      <path d="M16 8.6a9 9 0 0 1 0 14.8a9 9 0 0 1 0-14.8z" fill="#4f46e5" />
    </svg>
  );
}

export default function Logo({ small }: { small?: boolean }) {
  return (
    <Link href="/" className={"logo" + (small ? " small" : "")}>
      <LogoMark size={small ? 22 : 28} />
      Overlap
    </Link>
  );
}
