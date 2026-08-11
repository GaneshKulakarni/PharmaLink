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
      ? "bg-primary/10 text-primary"
      : tone === "accent"
        ? "bg-accent/10 text-accent"
        : "bg-surface-muted text-ink-muted";

  return (
    <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-12 text-center">
      <span
        className={`mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl ${halo}`}
      >
        {icon}
      </span>
      <h3 className="font-display mt-4 text-lg font-semibold text-ink">
        {title}
      </h3>
      {body ? (
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">{body}</p>
      ) : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
