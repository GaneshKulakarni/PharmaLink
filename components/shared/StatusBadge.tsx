type StatusStyle = {
  label: string;
  className: string;
  dotClass: string;
  pulse?: boolean;
};

const REQUEST_STYLES: Record<string, StatusStyle> = {
  broadcasting: {
    label: "Broadcasting",
    className: "border-warning/25 bg-warning/10 text-warning",
    dotClass: "bg-warning",
    pulse: true,
  },
  matched: {
    label: "Matched",
    className: "border-accent/25 bg-accent/10 text-accent",
    dotClass: "bg-accent",
    pulse: true,
  },
  confirmed: {
    label: "Confirmed",
    className: "border-primary/25 bg-primary/10 text-primary",
    dotClass: "bg-primary",
  },
  fulfilled: {
    label: "Fulfilled",
    className: "border-success/25 bg-success/10 text-success",
    dotClass: "bg-success",
  },
  expired: {
    label: "Expired",
    className: "border-border bg-surface-muted text-ink-muted",
    dotClass: "bg-ink-muted",
  },
  cancelled: {
    label: "Cancelled",
    className: "border-danger/25 bg-danger/10 text-danger",
    dotClass: "bg-danger",
  },
};

const ORDER_STYLES: Record<string, StatusStyle> = {
  awaiting_pickup: {
    label: "Awaiting pickup",
    className: "border-primary/25 bg-primary/10 text-primary",
    dotClass: "bg-primary",
    pulse: true,
  },
  fulfilled: {
    label: "Fulfilled",
    className: "border-success/25 bg-success/10 text-success",
    dotClass: "bg-success",
  },
  no_show: {
    label: "No-show",
    className: "border-border bg-surface-muted text-ink-muted",
    dotClass: "bg-ink-muted",
  },
  mismatched: {
    label: "Mismatch",
    className: "border-danger/25 bg-danger/10 text-danger",
    dotClass: "bg-danger",
  },
  cancelled: {
    label: "Cancelled",
    className: "border-danger/25 bg-danger/10 text-danger",
    dotClass: "bg-danger",
  },
};

const RESPONSE_STYLES: Record<string, StatusStyle> = {
  pending: {
    label: "Pending",
    className: "border-border bg-surface-muted text-ink-muted",
    dotClass: "bg-ink-muted",
  },
  sent: {
    label: "Responded",
    className: "border-warning/25 bg-warning/10 text-warning",
    dotClass: "bg-warning",
  },
  confirmed: {
    label: "Selected",
    className: "border-primary/25 bg-primary/10 text-primary",
    dotClass: "bg-primary",
  },
  released: {
    label: "Released",
    className: "border-border bg-surface-muted text-ink-muted",
    dotClass: "bg-ink-muted",
  },
  expired: {
    label: "Expired",
    className: "border-border bg-surface-muted text-ink-muted",
    dotClass: "bg-ink-muted",
  },
};

const VERIFICATION_STYLES: Record<string, StatusStyle> = {
  registered: {
    label: "Registered",
    className: "border-border bg-surface-muted text-ink-muted",
    dotClass: "bg-ink-muted",
  },
  documents_submitted: {
    label: "Documents submitted",
    className: "border-warning/25 bg-warning/10 text-warning",
    dotClass: "bg-warning",
    pulse: true,
  },
  needs_more_information: {
    label: "Needs info",
    className: "border-warning/25 bg-warning/10 text-warning",
    dotClass: "bg-warning",
  },
  verified: {
    label: "Verified",
    className: "border-success/25 bg-success/10 text-success",
    dotClass: "bg-success",
  },
  expired: {
    label: "Expired",
    className: "border-danger/25 bg-danger/10 text-danger",
    dotClass: "bg-danger",
  },
  suspended: {
    label: "Suspended",
    className: "border-danger/25 bg-danger/10 text-danger",
    dotClass: "bg-danger",
  },
  rejected: {
    label: "Rejected",
    className: "border-danger/25 bg-danger/10 text-danger",
    dotClass: "bg-danger",
  },
};

interface StatusBadgeProps {
  status: string;
  kind?: "request" | "order" | "response" | "verification";
}

/** Small colored status pill with leading indicator dot shared across all workflows. */
export function StatusBadge({ status, kind = "request" }: StatusBadgeProps) {
  const map: Record<string, StatusStyle> =
    kind === "order"
      ? ORDER_STYLES
      : kind === "response"
        ? RESPONSE_STYLES
        : kind === "verification"
          ? VERIFICATION_STYLES
          : REQUEST_STYLES;

  const style = map[status];
  if (!style) {
    const pretty = status
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-ink-muted">
        <span className="h-1.5 w-1.5 rounded-full bg-ink-muted" aria-hidden="true" />
        {pretty}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.className}`}
    >
      <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
        {style.pulse ? (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${style.dotClass}`}
          />
        ) : null}
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${style.dotClass}`} />
      </span>
      {style.label}
    </span>
  );
}
