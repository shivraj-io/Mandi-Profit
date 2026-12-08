import Image from "next/image";

/**
 * Brand logo component rendering the MandiProfit emblem in a crisp white badge
 * so it stands out cleanly against the deep krishi-green header.
 */
export function MandiLogo({ className = "h-12 w-12" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-xs ring-1 ring-black/10 ${className}`}
    >
      <Image
        src="/logo.png"
        alt="MandiProfit"
        width={48}
        height={48}
        priority
        className="h-full w-full object-contain"
      />
    </span>
  );
}
