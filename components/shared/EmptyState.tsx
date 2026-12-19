import type { ReactNode } from "react";

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
  tone?: "default" | "primary" | "accent";
}

/**
 * Reusable empty / zero-state — used on dashboards, lists, and the live
 * matching screen when there's nothing to show yet. Tones tint the icon
 * halo so the visual weight matches the call-to-action.
 */
export function EmptyState({
  icon,
  title,
  body,
  action,
  tone = "default",
}: EmptyStateProps) {
  const halo =
    tone === "primary"
      ? "bg-primary/10 text-primary ring-4 ring-primary/5"
      : tone === "accent"
        ? "bg-accent/10 text-accent ring-4 ring-accent/5"
        : "bg-surface-muted text-ink-muted ring-4 ring-surface-muted/50";

  return (
    <div className="rounded-3xl border border-dashed border-border bg-surface/80 px-6 py-12 text-center shadow-sm backdrop-blur-sm">
      <span
        className={`mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl ${halo}`}
      >
        {icon}
      </span>
      <h3 className="font-display mt-4 text-lg font-bold text-ink">
        {title}
      </h3>
      {body ? (
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted leading-relaxed">{body}</p>
      ) : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
