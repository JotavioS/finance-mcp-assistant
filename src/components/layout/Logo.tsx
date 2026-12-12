import { cn } from "@/lib/utils";

/** Marca do app: balão de conversa com barras em alta. Espelhada em public/favicon.svg. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn("size-9 shrink-0", className)}>
      <rect width="64" height="64" rx="15" className="fill-primary" />
      <path
        d="M14 18a6 6 0 0 1 6-6h24a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6H30l-10 8v-8a6 6 0 0 1-6-6z"
        className="fill-primary-foreground"
      />
      <rect x="22" y="29" width="5" height="9" rx="1.5" className="fill-primary" />
      <rect x="30" y="24" width="5" height="14" rx="1.5" className="fill-primary" />
      <rect x="38" y="18" width="5" height="20" rx="1.5" className="fill-success" />
    </svg>
  );
}