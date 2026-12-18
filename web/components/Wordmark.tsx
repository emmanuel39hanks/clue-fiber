/** The Clue wordmark, set in type. There is no logo image. */
export function Wordmark({ className = "text-[22px]", tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  return (
    <span
      className={`font-display font-semibold leading-none tracking-[-0.04em] ${tone === "light" ? "text-white" : "text-black"} ${className}`}
    >
      Clue
    </span>
  );
}
