import Link from "next/link";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/constants";

export default function Home() {
  return (
    <main className="min-h-screen bg-surface">
      <section className="mx-auto flex min-h-[70vh] max-w-5xl flex-col items-center justify-center px-6 py-20 text-center">
        <p className="font-mono text-sm tracking-widest text-ink-muted uppercase">
          Real-time local medicine availability
        </p>
        <h1 className="font-display mt-4 max-w-3xl text-4xl font-semibold text-balance sm:text-6xl">
          Stop store-hopping.{" "}
          <span className="text-primary">Find your medicines</span> at every
          nearby pharmacy at once.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-ink-muted">
          {APP_DESCRIPTION}
        </p>
        <div className="mt-10 flex flex-col gap-4 sm:flex-row">
          <Link
            href="/login"
            className="rounded-lg bg-primary px-8 py-3.5 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Find my medicines
          </Link>
          <Link
            href="/login"
            className="rounded-lg border border-border bg-surface px-8 py-3.5 font-semibold text-ink transition-colors hover:bg-surface-muted"
          >
            I own a pharmacy
          </Link>
        </div>
        <p className="mt-12 font-mono text-xs text-ink-muted">
          {APP_NAME} v1 — reserve &amp; pickup, no delivery, no online payment
        </p>
      </section>

      <section className="mx-auto max-w-5xl px-6 pb-24">
        <div className="grid gap-6 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-surface-muted p-6">
            <h2 className="font-display text-lg font-semibold">
              Broadcast once
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Post your list of medicines with quantity, radius, and a pickup
              deadline. Every pharmacy around you gets it at the same time.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-muted p-6">
            <h2 className="font-display text-lg font-semibold">
              Watch responses live
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Pharmacies tick yes/no per item. See the best match ranked by
              fulfillment, distance, and reliability — as it happens.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-muted p-6">
            <h2 className="font-display text-lg font-semibold">
              Confirm &amp; collect
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Reserve your items, get a pickup code, and walk in once. The
              store packs while you are on your way.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
