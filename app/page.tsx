import Link from "next/link";
import { APP_DESCRIPTION, APP_NAME, APP_TAGLINE } from "@/lib/constants";
import {
  ArrowRightIcon,
  BroadcastIcon,
  CheckSealIcon,
  ClockIcon,
  LogoMark,
  PinIcon,
  PulseIcon,
  ShieldCheckIcon,
  SparkIcon,
  StoreIcon,
  UserIcon,
} from "@/components/icons";

/**
 * Marketing landing page — the public face of PharmaLink. Hero, three-step
 * "how it works", role callouts (patient / pharmacy / admin), and a footer
 * with project context. Every CTA routes to /login because every meaningful
 * action needs a verified phone identity (PRD §13).
 */
export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-surface text-ink">
      <Header />
      <Hero />
      <Stats />
      <HowItWorks />
      <WhyItMatters />
      <RoleCallouts />
      <FinalCta />
      <Footer />
    </main>
  );
}

function Header() {
  return (
    <header className="border-b border-border/60 bg-surface/80 backdrop-blur supports-[backdrop-filter]:bg-surface/60">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-2.5 text-primary">
          <LogoMark className="h-8 w-8 text-primary" />
          <span className="font-display text-xl font-semibold tracking-tight">
            {APP_NAME}
          </span>
        </Link>
        <nav className="hidden items-center gap-1 text-sm font-medium text-ink-muted sm:flex">
          <Link
            href="#how-it-works"
            className="rounded-md px-3 py-1.5 transition-colors hover:bg-surface-muted hover:text-ink"
          >
            How it works
          </Link>
          <Link
            href="#for-pharmacies"
            className="rounded-md px-3 py-1.5 transition-colors hover:bg-surface-muted hover:text-ink"
          >
            For pharmacies
          </Link>
          <Link
            href="#for-admins"
            className="rounded-md px-3 py-1.5 transition-colors hover:bg-surface-muted hover:text-ink"
          >
            For admins
          </Link>
        </nav>
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Sign in
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative">
      {/* Decorative gradient backdrop — purely CSS, no third-party art. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div className="absolute left-1/2 top-0 h-[520px] w-[1100px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -top-12 right-0 h-72 w-72 rounded-full bg-accent/10 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, var(--color-border) 1px, transparent 0)",
            backgroundSize: "32px 32px",
          }}
        />
      </div>

      <div className="mx-auto grid max-w-6xl gap-16 px-6 pt-20 pb-24 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:pt-28 lg:pb-32">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold tracking-wide text-primary uppercase">
            <SparkIcon className="h-3.5 w-3.5" />
            Real-time local medicine availability
          </span>
          <h1 className="font-display mt-5 text-4xl font-semibold text-balance sm:text-5xl lg:text-6xl">
            Stop store-hopping.{" "}
            <span className="relative inline-block text-primary">
              Find your medicines
              <span
                aria-hidden="true"
                className="absolute -bottom-1 left-0 h-1 w-full rounded-full bg-accent/70"
              />
            </span>{" "}
            at every nearby pharmacy at once.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-muted">
            {APP_DESCRIPTION}
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-7 py-3.5 text-base font-semibold text-primary-foreground shadow-sm shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Find my medicines
              <ArrowRightIcon className="h-5 w-5" />
            </Link>
            <Link
              href="#for-pharmacies"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-surface px-7 py-3.5 text-base font-semibold text-ink transition-colors hover:border-primary/40 hover:bg-surface-muted"
            >
              I own a pharmacy
            </Link>
          </div>
          <ul className="mt-8 grid max-w-xl grid-cols-1 gap-2 text-sm text-ink-muted sm:grid-cols-3">
            {[
              "No delivery, no payment",
              "Reserve and walk in",
              "Verified neighbourhood stores",
            ].map((item) => (
              <li
                key={item}
                className="flex items-center gap-2"
              >
                <CheckSealIcon className="h-4 w-4 text-primary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <HeroIllustration />
      </div>
    </section>
  );
}

/**
 * Hero illustration — a stylised "broadcast tower + patient phone"
 * composition built entirely from CSS + inline SVG so we don't ship any
 * binary art assets. The circles pulse outward like a live broadcast.
 */
function HeroIllustration() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-md">
      <div className="absolute inset-0 rounded-[2.5rem] border border-border bg-gradient-to-br from-surface to-surface-muted shadow-xl shadow-primary/5" />
      <div className="absolute inset-6 rounded-[2rem] bg-surface">
        <div className="relative flex h-full flex-col items-center justify-center p-6">
          {/* Patient + pharmacy avatars */}
          <div className="absolute top-6 left-6 flex items-center gap-2 rounded-full border border-border bg-surface-muted px-3 py-1.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-primary">
              <UserIcon className="h-4 w-4" />
            </span>
            <span className="text-xs font-semibold text-ink">Patient</span>
            <span className="rounded-full bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
              live
            </span>
          </div>

          <div className="absolute top-6 right-6 flex items-center gap-2 rounded-full border border-border bg-surface-muted px-3 py-1.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-success/15 text-success">
              <StoreIcon className="h-4 w-4" />
            </span>
            <span className="text-xs font-semibold text-ink">Pharmacy</span>
          </div>

          {/* Broadcast circles */}
          <div className="relative flex items-center justify-center">
            <BroadcastIcon className="relative z-10 h-16 w-16 text-primary" />
            <span
              aria-hidden="true"
              className="absolute h-28 w-28 rounded-full border-2 border-primary/30"
            />
            <span
              aria-hidden="true"
              className="absolute h-44 w-44 rounded-full border border-primary/20"
            />
            <span
              aria-hidden="true"
              className="absolute h-60 w-60 rounded-full border border-primary/10"
            />
          </div>

          {/* Sample medicine lines */}
          <ul className="absolute right-6 bottom-6 left-6 space-y-1.5">
            {[
              { name: "Paracetamol 650mg", status: "Available" },
              { name: "Cetirizine 10mg", status: "Available" },
              { name: "Amoxicillin 500mg", status: "Out of stock" },
            ].map((m) => (
              <li
                key={m.name}
                className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-3 py-2 text-xs"
              >
                <span className="font-medium text-ink">{m.name}</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold ${
                    m.status === "Available"
                      ? "bg-success/10 text-success"
                      : "bg-danger/10 text-danger"
                  }`}
                >
                  {m.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Floating "Pickup code" card */}
      <div className="absolute -right-4 -bottom-6 hidden rotate-3 rounded-2xl border border-border bg-surface p-4 shadow-lg shadow-primary/10 sm:block">
        <p className="text-[10px] font-semibold tracking-wider text-success uppercase">
          Pickup code
        </p>
        <p className="font-mono text-2xl font-semibold tracking-[0.3em] text-ink">
          47291
        </p>
        <p className="text-[10px] text-ink-muted">Reserved · valid 3 hr</p>
      </div>
    </div>
  );
}

function Stats() {
  const stats = [
    { label: "Avg time saved per request", value: "47 min" },
    { label: "Pharmacies pinged at once", value: "All in radius" },
    { label: "Delivery / payment", value: "None" },
    { label: "How pharmacies are picked", value: "By you" },
  ];
  return (
    <section className="border-y border-border/60 bg-surface-muted/50">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-px overflow-hidden border-border sm:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="bg-surface px-6 py-7 text-center"
          >
            <p className="font-display text-2xl font-semibold text-ink">
              {s.value}
            </p>
            <p className="mt-1 text-xs font-medium tracking-wide text-ink-muted uppercase">
              {s.label}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    {
      icon: PinIcon,
      title: "Post your list",
      body: "Add medicines with quantity, choose a radius and a pickup deadline. Every verified pharmacy around you is notified at the same time.",
    },
    {
      icon: PulseIcon,
      title: "Watch responses live",
      body: "Pharmacies tick yes/no per item. The best match rises to the top by fulfillment, distance, and reliability — as it happens.",
    },
    {
      icon: CheckSealIcon,
      title: "Reserve and walk in",
      body: "Confirm a store, get a pickup code, and visit once. The store packs while you are on your way.",
    },
  ];
  return (
    <section id="how-it-works" className="bg-surface py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <p className="font-mono text-xs tracking-widest text-primary uppercase">
            How it works
          </p>
          <h2 className="font-display mt-3 text-3xl font-semibold text-balance sm:text-4xl">
            One broadcast. Many confirmations. One short trip.
          </h2>
          <p className="mt-4 text-base text-ink-muted">
            {APP_TAGLINE} Designed around the way neighbourhood pharmacies
            actually work — call once, check shelf, hand over the package.
          </p>
        </div>

        <ol className="mt-14 grid gap-6 sm:grid-cols-3">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="group relative flex flex-col rounded-2xl border border-border bg-surface p-6 transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <step.icon className="h-6 w-6" />
                </span>
                <span className="font-mono text-3xl font-semibold text-ink-muted/30 group-hover:text-primary/40">
                  0{index + 1}
                </span>
              </div>
              <h3 className="font-display mt-5 text-lg font-semibold text-ink">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function WhyItMatters() {
  const items = [
    {
      icon: ClockIcon,
      title: "Built for urgent moments",
      body: "A child has a fever at 9 pm. Calling five pharmacies to hear 'out of stock' five times is not a workflow — PharmaLink fixes that.",
    },
    {
      icon: ShieldCheckIcon,
      title: "Pharmacy-controlled stock",
      body: "We don't guess. Every availability is ticked by the pharmacist on the floor, time-stamped, and rechecked if needed.",
    },
    {
      icon: PinIcon,
      title: "Local by design",
      body: "Pilot scoped to one neighbourhood, not a fake nationwide network. Reliability scores reward stores that show up consistently.",
    },
  ];
  return (
    <section className="bg-surface-muted/60 py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <p className="font-mono text-xs tracking-widest text-primary uppercase">
            Why PharmaLink
          </p>
          <h2 className="font-display mt-3 text-3xl font-semibold text-balance sm:text-4xl">
            Designed for a single neighbourhood, not a continent.
          </h2>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {items.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-border bg-surface p-6"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10 text-accent">
                <item.icon className="h-5 w-5" />
              </span>
              <h3 className="font-display mt-4 text-lg font-semibold text-ink">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function RoleCallouts() {
  return (
    <section className="bg-surface py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <p className="font-mono text-xs tracking-widest text-primary uppercase">
            Choose your role
          </p>
          <h2 className="font-display mt-3 text-3xl font-semibold text-balance sm:text-4xl">
            Three ways to use PharmaLink.
          </h2>
          <p className="mt-4 text-base text-ink-muted">
            Every account is a single sign-in — pick the role that fits you.
            You can be both a patient and a pharmacy owner with the same
            number.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          <RoleCard
            tone="primary"
            icon={UserIcon}
            title="I need medicines"
            body="Search, broadcast a list to nearby stores, watch availability come back live, and reserve your pickup."
            cta="Get started as a patient"
          />
          <RoleCard
            tone="accent"
            icon={StoreIcon}
            title="I run a pharmacy"
            body="Answer patient broadcasts item-by-item. Confirm stock once, and it stays reserved until the patient arrives."
            cta="Get started as a pharmacy"
            anchor="for-pharmacies"
          />
          <RoleCard
            tone="muted"
            icon={ShieldCheckIcon}
            title="I'm an admin / verifier"
            body="Review store documents, approve verifications, and watch network health — pharmacy-by-pharmacy."
            cta="Admin sign-in"
            anchor="for-admins"
          />
        </div>
      </div>
    </section>
  );
}

function RoleCard({
  tone,
  icon: Icon,
  title,
  body,
  cta,
  anchor,
}: {
  tone: "primary" | "accent" | "muted";
  icon: typeof UserIcon;
  title: string;
  body: string;
  cta: string;
  anchor?: string;
}) {
  const toneClass =
    tone === "primary"
      ? "border-primary/30 bg-primary/5 hover:border-primary"
      : tone === "accent"
        ? "border-accent/30 bg-accent/5 hover:border-accent"
        : "border-border bg-surface-muted hover:border-ink-muted/40";
  const iconClass =
    tone === "primary"
      ? "bg-primary/15 text-primary"
      : tone === "accent"
        ? "bg-accent/15 text-accent"
        : "bg-ink-muted/15 text-ink-muted";

  return (
    <Link
      href={`/login${anchor ? `#${anchor}` : ""}`}
      className={`group flex flex-col rounded-2xl border p-6 transition-all hover:-translate-y-1 hover:shadow-lg hover:shadow-ink/5 ${toneClass}`}
    >
      <span
        className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${iconClass}`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="font-display mt-5 text-lg font-semibold text-ink">
        {title}
      </h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">
        {body}
      </p>
      <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-ink transition-colors group-hover:text-primary">
        {cta}
        <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  );
}

function FinalCta() {
  return (
    <section className="relative overflow-hidden bg-primary py-20 text-primary-foreground">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-0 opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.18) 1px, transparent 0)",
          backgroundSize: "24px 24px",
        }}
      />
      <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center gap-6 px-6 text-center">
        <h2 className="font-display text-3xl font-semibold text-balance sm:text-4xl">
          Find your medicines before you leave home.
        </h2>
        <p className="max-w-2xl text-base text-primary-foreground/80">
          A pilot for one neighbourhood. Five to ten verified pharmacies. One
          short trip when you need it most.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 rounded-lg bg-surface px-7 py-3.5 text-base font-semibold text-primary shadow-lg shadow-ink/20 transition-all hover:-translate-y-0.5"
        >
          Sign in to PharmaLink
          <ArrowRightIcon className="h-5 w-5" />
        </Link>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-border bg-surface-muted/40">
      <div className="mx-auto grid max-w-6xl gap-8 px-6 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5 text-primary">
            <LogoMark className="h-7 w-7 text-primary" />
            <span className="font-display text-lg font-semibold">
              {APP_NAME}
            </span>
          </div>
          <p className="text-sm text-ink-muted">
            Real-time local medicine availability, built around the way
            neighbourhood pharmacies actually work.
          </p>
        </div>
        <FooterColumn
          title="Product"
          links={[
            { href: "/login", label: "Find my medicines" },
            { href: "/login#for-pharmacies", label: "For pharmacies" },
            { href: "/login#for-admins", label: "For admins" },
          ]}
        />
        <FooterColumn
          title="Pilot"
          links={[
            { href: "#how-it-works", label: "How it works" },
            { href: "#", label: "Coverage area" },
            { href: "#", label: "FAQ" },
          ]}
        />
        <FooterColumn
          title="Project"
          links={[
            { href: "#", label: "About" },
            { href: "#", label: "Privacy" },
            { href: "#", label: "Contact" },
          ]}
        />
      </div>
      <div className="border-t border-border/60">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-6 py-5 text-xs text-ink-muted sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {APP_NAME}. Pilot for one
            neighbourhood.
          </p>
          <p className="font-mono">
            v1 · reserve &amp; pickup, no delivery, no online payment
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { href: string; label: string }[];
}) {
  return (
    <div>
      <p className="font-mono text-xs tracking-widest text-ink-muted uppercase">
        {title}
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {links.map((link) => (
          <li key={link.label}>
            <Link
              href={link.href}
              className="text-ink transition-colors hover:text-primary"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
