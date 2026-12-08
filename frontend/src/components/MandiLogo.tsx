import Image from "next/image";

/**
 * Transparent MandiProfit emblem (`512x445` aspect ratio) rendered directly
 * on the light masthead with no background box or border.
 */
export function MandiLogo({ className = "h-12 w-auto sm:h-14" }: { className?: string }) {
  return (
    <Image
      src="/logo.png"
      alt="MandiProfit"
      width={512}
      height={445}
      priority
      className={`shrink-0 object-contain ${className}`}
    />
  );
}
