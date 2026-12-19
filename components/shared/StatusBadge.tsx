type StatusStyle = { label: string; className: string };

const REQUEST_STYLES: Record<string, StatusStyle> = {
  broadcasting: { label: "Broadcasting", className: "bg-warning/10 text-warning" },
  matched: { label: "Matched", className: "bg-warning/10 text-warning" },
  confirmed: { label: "Confirmed", className: "bg-primary/10 text-primary" },
  fulfilled: { label: "Fulfilled", className: "bg-success/10 text-success" },
  expired: { label: "Expired", className: "bg-ink-muted/10 text-ink-muted" },
  cancelled: { label: "Cancelled", className: "bg-danger/10 text-danger" },
};

const ORDER_STYLES: Record<string, StatusStyle> = {
  awaiting_pickup: { label: "Awaiting pickup", className: "bg-primary/10 text-primary" },
  fulfilled: { label: "Fulfilled", className: "bg-success/10 text-success" },
  no_show: { label: "No-show", className: "bg-ink-muted/10 text-ink-muted" },
  mismatched: { label: "Mismatch", className: "bg-danger/10 text-danger" },
  cancelled: { label: "Cancelled", className: "bg-danger/10 text-danger" },
};

const RESPONSE_STYLES: Record<string, StatusStyle> = {
  pending: { label: "Pending", className: "bg-ink-muted/10 text-ink-muted" },
  sent: { label: "Responded", className: "bg-warning/10 text-warning" },
  confirmed: { label: "Selected", className: "bg-primary/10 text-primary" },
  released: { label: "Released", className: "bg-ink-muted/10 text-ink-muted" },
  expired: { label: "Expired", className: "bg-ink-muted/10 text-ink-muted" },
};

const VERIFICATION_STYLES: Record<string, StatusStyle> = {
  registered: { label: "Registered", className: "bg-ink-muted/10 text-ink-muted" },
  documents_submitted: {
    label: "Documents submitted",
    className: "bg-warning/10 text-warning",
  },
  needs_more_information: {
    label: "Needs info",
    className: "bg-warning/10 text-warning",
  },
  verified: { label: "Verified", className: "bg-success/10 text-success" },
  expired: { label: "Expired", className: "bg-danger/10 text-danger" },
  suspended: { label: "Suspended", className: "bg-danger/10 text-danger" },
  rejected: { label: "Rejected", className: "bg-danger/10 text-danger" },
};

interface StatusBadgeProps {
  status: string;
  kind?: "request" | "order" | "response" | "verification";
}

/** Small colored status pill shared across all workflows. */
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
      <span className="inline-flex items-center rounded-full bg-ink-muted/10 px-2.5 py-0.5 text-xs font-medium text-ink-muted">
        {pretty}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.className}`}
    >
      {style.label}
    </span>
  );
}
