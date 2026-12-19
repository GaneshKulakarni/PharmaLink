import Link from "next/link";
import { APP_NAME } from "@/lib/constants";
import { LogoMark, ShieldCheckIcon, BroadcastIcon, ClockIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  badge?: string;
}

const TRUST_PILLARS = [
  {
    icon: ShieldCheckIcon,
    title: "Verified local pharmacies",
    body: "Drug license, pharmacist registration, and physical store reviewed before going live.",
  },
  {
    icon: BroadcastIcon,
    title: "Parallel stock broadcast",
    body: "Send one medicine list to every nearby store at once instead of calling one by one.",
  },
  {
    icon: ClockIcon,
    title: "Reserve first, pay at counter",
    body: "Walk in with your pickup code, check the batch, and pay standard retail MRP.",
  },
];

const SIGN_IN_STEPS = [
  { num: "01", label: "Enter email" },
  { num: "02", label: "Verify code" },
  { num: "03", label: "Check stock" },
];

/**
 * Split-screen editorial shell shared by auth screens. Pairs a deep forest
 * brand showcase panel (balanced vertically with sticky desktop framing)
 * with a clean, accessible form card matching the landing page and dashboards.
 */
export function AuthShell({ title, subtitle, children, badge }: AuthShellProps) {
  return (
    <main className="app-backdrop relative grid min-h-screen lg:grid-cols-12">
      {/* Left Brand Showcase Panel (Desktop) */}
      <aside className="relative hidden flex-col justify-center overflow-hidden border-emerald-400/15 bg-gradient-to-br from-[#04241b] via-[#07382b] to-[#051c15] lg:sticky lg:top-0 lg:col-span-5 lg:flex lg:h-screen lg:border-r">
        {/* Ambient aurora & radar rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="animate-aurora absolute -top-24 -left-24 h-80 w-80 rounded-full bg-emerald-400/20 blur-[90px]" />
          <div
            className="animate-aurora absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-teal-400/15 blur-[100px]"
            style={{ animationDelay: "4s" }}
          />
          <div className="radar-ring radar-ring-animated h-[320px] w-[320px] opacity-30" />
          <div
            className="radar-ring radar-ring-animated h-[480px] w-[480px] opacity-20"
            style={{ animationDelay: "2s" }}
          />
          <div
            className="absolute inset-0 opacity-15"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(68, 196, 159, 0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(68, 196, 159, 0.25) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />
        </div>

        {/* Scroll-safe inner container so nothing clips at top/bottom edges */}
        <div className="relative z-10 flex max-h-screen w-full flex-col overflow-y-auto px-8 py-6 xl:px-12 xl:py-8">
          <div className="my-auto flex flex-col gap-4 xl:gap-5">
            {/* Brand Lockup */}
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/"
              className="group inline-flex items-center gap-3 text-white transition-opacity hover:opacity-90"
            >
              <LogoMark className="h-9 w-9 shrink-0 text-emerald-400 transition-transform duration-200 group-hover:scale-105" />
              <span className="flex flex-col leading-none">
                <span className="font-display text-lg font-bold tracking-tight">
                  {APP_NAME}
                  <span className="text-emerald-400">.</span>
                </span>
                <span className="mt-1 text-[9px] font-bold tracking-widest text-emerald-300/80 uppercase">
                  Verified Local Network
                </span>
              </span>
            </Link>

            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-bold tracking-wider text-emerald-200 uppercase">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              Pilot Live
            </span>
          </div>

          {/* Core Headline */}
          <div className="space-y-2.5">
            <h2 className="font-editorial text-2xl leading-[1.14] font-bold tracking-tight text-white xl:text-3xl">
              Know they have it{" "}
              <span className="font-normal italic text-emerald-300">
                before you step out.
              </span>
            </h2>
            <p className="max-w-md text-xs leading-relaxed text-emerald-100/80 xl:text-sm">
              A reserve-and-pickup coordination network connecting patients, local
              licensed pharmacies, and verifiers in real time.
            </p>
          </div>

          {/* Quick 3-Step Visual Strip */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-emerald-400/20 bg-[#05231b]/70 p-2 backdrop-blur-md">
            {SIGN_IN_STEPS.map((s) => (
              <div
                key={s.num}
                className="rounded-xl border border-emerald-400/15 bg-emerald-400/5 px-2 py-1.5 text-center"
              >
                <span className="block font-mono text-[10px] font-bold text-emerald-300">
                  {s.num}
                </span>
                <span className="mt-0.5 block text-[11px] font-semibold text-white">
                  {s.label}
                </span>
              </div>
            ))}
          </div>

          {/* Trust Pillars */}
          <ul className="space-y-2.5">
            {TRUST_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.title}
                  className="flex items-start gap-3 rounded-2xl border border-emerald-400/15 bg-[#06271e]/55 px-3.5 py-2.5 backdrop-blur-sm"
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold leading-snug text-white">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-100/70">
                      {item.body}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Privacy Assurance Footer */}
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-400/25 bg-[#062a20]/80 px-3.5 py-2.5 shadow-xl shadow-black/30 backdrop-blur-md">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
              <ShieldCheckIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="text-[11px] leading-relaxed text-emerald-100/80">
              Live stock, store names, and pickup codes stay private until you
              verify your email and confirm a reservation.
            </p>
          </div>
          </div>
        </div>
      </aside>

      {/* Right Form Panel */}
      <section className="relative flex flex-col justify-between px-4 py-6 sm:px-8 lg:col-span-7 lg:px-12 lg:py-8">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="group inline-flex items-center gap-2 rounded-full border border-border bg-surface/80 px-3.5 py-1.5 text-xs font-semibold text-ink-muted backdrop-blur-md transition hover:border-primary/40 hover:text-ink"
          >
            <span aria-hidden="true" className="transition-transform group-hover:-translate-x-0.5">
              ←
            </span>
            <span>Back to home</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-ink lg:hidden"
            >
              <LogoMark className="h-8 w-8 text-primary" />
              <span className="font-display text-lg font-bold tracking-tight">
                {APP_NAME}
                <span className="text-primary">.</span>
              </span>
            </Link>
            <ThemeToggle />
          </div>
        </div>

        {/* Centered Auth Card */}
        <div className="mx-auto my-8 w-full max-w-md">
          {badge ? (
            <div className="mb-4 flex justify-center lg:justify-start">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-bold tracking-wider text-primary uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                {badge}
              </span>
            </div>
          ) : null}

          <div className="animate-fade-up glow-aura-emerald rounded-3xl border border-border bg-surface/95 p-6 shadow-xl backdrop-blur-xl sm:p-8">
            <h1 className="font-editorial text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {title}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              {subtitle}
            </p>
            <div className="mt-6">{children}</div>
          </div>

          <p className="mt-6 text-center text-xs leading-relaxed text-ink-muted">
            By continuing you agree to the pilot terms. We never share your email
            or contact details with pharmacies until you confirm a pickup.
          </p>
        </div>

        <div className="hidden text-center text-[11px] text-ink-muted lg:block">
          {APP_NAME} v1 • Reserve &amp; pickup coordination · No online payments
        </div>
      </section>
    </main>
  );
}
