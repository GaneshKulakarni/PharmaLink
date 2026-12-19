/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Reveal } from "@/components/shared/Reveal";
import { LogoMark } from "@/components/icons";
import { APP_NAME } from "@/lib/constants";
import type { UserRole } from "@/models/User";

interface UpcomingRequestSummary {
  id: string;
  items: { name: string; quantity: number }[];
  radiusKm: number;
  pickupBy: string;
  status: string;
  createdAt: string;
}

function getDashboardHref(role?: UserRole): string {
  if (role === "admin") return "/admin";
  if (role === "pharmacy") return "/pharmacy";
  return "/dashboard";
}

function getRoleLabel(role?: UserRole): string {
  if (role === "admin") return "Admin";
  if (role === "pharmacy") return "Pharmacy";
  return "Patient";
}

function formatPickupShort(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function Home() {
  const { data: session, status } = useSession();
  const isSignedIn = status === "authenticated" && Boolean(session?.user);
  const role = session?.user?.role;
  const userName = session?.user?.name ?? undefined;
  const [requests, setRequests] = useState<UpcomingRequestSummary[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);

  useEffect(() => {
    if (!isSignedIn || role !== "patient") {
      setRequests([]);
      setRequestsLoading(false);
      return;
    }

    let cancelled = false;
    setRequestsLoading(true);
    (async () => {
      try {
        const res = await fetch("/api/requests", { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (!cancelled && res.ok && Array.isArray(body?.data)) {
          setRequests(body.data);
        }
      } catch {
        // leave empty state if request fetch fails transiently
      } finally {
        if (!cancelled) setRequestsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isSignedIn, role]);

  return (
    <div className="min-h-screen bg-canvas text-ink font-sans antialiased">
      <SiteAnnouncement />
      <MainHeader isSignedIn={isSignedIn} role={role} userName={userName} />
      <main>
        <HeroSection
          isSignedIn={isSignedIn}
          role={role}
          userName={userName}
          requests={requests}
          requestsLoading={requestsLoading}
        />
        <MetricBarSection />
        <HowItWorksSection />
        <WhyPharmaLinkSection />
        <ChooseRoleSection isSignedIn={isSignedIn} role={role} />
        <PreFooterBanner isSignedIn={isSignedIn} role={role} />
      </main>
      <MainFooter />
    </div>
  );
}

/**
 * Top Regulatory / Pilot Announcement Banner
 */
function SiteAnnouncement() {
  return (
    <aside
      className="relative overflow-hidden border-b border-emerald-800/40 bg-gradient-to-r from-[#04241b] via-[#06382b] to-[#04241b] px-4 py-2 text-xs text-emerald-100"
      data-purpose="regulatory-banner"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-400/15 via-transparent to-transparent" />
      <div className="relative z-10 mx-auto flex max-w-7xl items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#04241b] shadow-sm shadow-emerald-400/30">
            <span className="h-1.5 w-1.5 rounded-full bg-[#04241b] animate-pulse" />
            LIVE PILOT
          </span>
          <span className="truncate text-emerald-50/90">
            Live pilot with verified local pharmacies in your neighbourhood.
          </span>
        </div>
        <div className="hidden items-center gap-4 text-[11px] font-medium text-emerald-200/90 md:flex shrink-0">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
            Verified pharmacies only
          </span>
          <span className="text-emerald-700" aria-hidden="true">
            •
          </span>
          <span className="rounded border border-emerald-600/40 bg-emerald-950/60 px-2 py-0.5 text-amber-200">
            Reserve first · <strong className="font-bold text-white">Pay at pickup</strong>
          </span>
        </div>
      </div>
    </aside>
  );
}

/**
 * Main Glass Header / Navbar (unified with AppHeader)
 */
function MainHeader({
  isSignedIn,
  role,
  userName,
}: {
  isSignedIn: boolean;
  role?: UserRole;
  userName?: string;
}) {
  const dashboardHref = getDashboardHref(role);
  const firstName = userName?.split(" ")[0];

  return (
    <header className="glass-nav sticky top-0 z-50 transition-colors">
      <nav className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link className="group flex items-center gap-3 focus:outline-none" href="/">
          <LogoMark className="h-10 w-10 text-primary shadow-md shadow-primary/20 transition-transform duration-200 group-hover:scale-105" />
          <div className="flex flex-col leading-none">
            <span className="flex items-center gap-0.5 text-xl font-bold tracking-tight text-ink">
              {APP_NAME}
              <span className="text-2xl font-black leading-none text-primary">.</span>
            </span>
            <span className="mt-0.5 text-[10px] font-bold tracking-wider text-ink-muted uppercase">
              Verified Local Chemist Network
            </span>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <div className="hidden items-center space-x-7 text-sm font-medium text-ink-muted md:flex">
          <a className="transition-colors hover:text-primary" href="#how-it-works">
            How it works
          </a>
          <a className="transition-colors hover:text-primary" href="#for-pharmacies">
            For pharmacies
          </a>
          <a className="transition-colors hover:text-primary" href="#why-local">
            Why local stores
          </a>
          <a className="transition-colors hover:text-primary" href="#roles">
            Choose role
          </a>
        </div>

        {/* Action CTAs */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <ThemeToggle />
          {isSignedIn ? (
            <>
              <NotificationBell />
              <span className="hidden items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-[10px] font-bold tracking-wider text-primary uppercase lg:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                {getRoleLabel(role)}
                {firstName ? ` · ${firstName}` : ""}
              </span>
              <Link
                className="btn-shimmer group inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-gradient-to-r from-[#04241b] via-[#063d2e] to-[#0a5a44] px-5 py-2.5 text-xs font-semibold text-emerald-50 shadow-lg shadow-[#04241b]/25 transition-all hover:-translate-y-0.5 hover:shadow-emerald-500/20 dark:border-primary/40 dark:from-primary dark:via-emerald-400 dark:to-teal-300 dark:text-[#041812] sm:text-sm"
                href={dashboardHref}
              >
                <span>My dashboard</span>
                <svg
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M14 5l7 7m0 0l-7 7m7-7H3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                  />
                </svg>
              </Link>
            </>
          ) : (
            <>
              <Link
                className="hidden rounded-xl border border-transparent px-3.5 py-2 text-xs font-semibold text-ink-muted transition hover:border-border hover:bg-surface-muted hover:text-ink sm:inline-flex"
                href="/login?role=pharmacy"
              >
                I own a pharmacy
              </Link>
              <Link
                className="btn-shimmer group inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-gradient-to-r from-[#04241b] via-[#063d2e] to-[#0a5a44] px-5 py-2.5 text-xs font-semibold text-emerald-50 shadow-lg shadow-[#04241b]/25 transition-all hover:-translate-y-0.5 hover:shadow-emerald-500/20 dark:border-primary/40 dark:from-primary dark:via-emerald-400 dark:to-teal-300 dark:text-[#041812] sm:text-sm"
                href="/login?role=patient"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-300 animate-ping dark:bg-[#041812]" />
                <span>Find medicines</span>
                <svg
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M14 5l7 7m0 0l-7 7m7-7H3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                  />
                </svg>
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

/**
 * Hero Section with Search Hub Card, Animated Radar Rings, and Live Composite
 */
function HeroSection({
  isSignedIn,
  role,
  userName,
  requests,
  requestsLoading,
}: {
  isSignedIn: boolean;
  role?: UserRole;
  userName?: string;
  requests: UpcomingRequestSummary[];
  requestsLoading: boolean;
}) {
  const router = useRouter();
  const dashboardHref = getDashboardHref(role);
  const firstName = userName?.split(" ")[0];
  const upcomingRequests = requests
    .filter((r) => ["broadcasting", "matched", "confirmed"].includes(r.status))
    .sort(
      (a, b) => new Date(a.pickupBy).getTime() - new Date(b.pickupBy).getTime()
    )
    .slice(0, 3);
  const recentFallback = upcomingRequests.length === 0 ? requests.slice(0, 2) : [];

  const [chips, setChips] = useState<string[]>([
    "Paracetamol 650mg",
    "Cetirizine 10mg",
    "Amoxicillin 500mg",
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const handleRemoveChip = (indexToRemove: number) => {
    setChips(chips.filter((_, idx) => idx !== indexToRemove));
  };

  const handleAddMedicine = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (trimmed) {
      setChips([...chips, trimmed]);
      setInputValue("");
      setIsAdding(false);
    }
  };

  const handleBroadcast = () => {
    if (isSignedIn) {
      router.push(role === "patient" ? "/dashboard/new" : dashboardHref);
    } else {
      router.push("/login?role=patient");
    }
  };

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-surface via-canvas to-surface pt-12 pb-20 lg:pt-16 lg:pb-28 dark:from-[#06100d] dark:via-[#081713] dark:to-[#071310]">
      {/* Luminous Drifting Aurora Gradients */}
      <div className="animate-aurora pointer-events-none absolute top-10 left-1/4 -z-0 h-[500px] w-[500px] rounded-full bg-emerald-400/15 blur-[120px] dark:bg-emerald-500/12" />
      <div
        className="animate-aurora pointer-events-none absolute top-40 right-6 -z-0 h-[420px] w-[420px] rounded-full bg-teal-300/20 blur-[110px] dark:bg-teal-400/10"
        style={{ animationDelay: "3s" }}
      />
      <div className="pointer-events-none absolute bottom-10 left-10 -z-0 h-[300px] w-[300px] rounded-full bg-amber-400/10 blur-[100px] dark:bg-amber-400/6" />
      <div className="hero-grid pointer-events-none absolute inset-0" />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Hero Left Column */}
          <div className="flex flex-col space-y-6 text-left lg:col-span-6">
            {/* Eyebrow Pill */}
            <div
              className="animate-fade-up inline-flex w-fit flex-wrap items-center gap-2.5 rounded-full border border-primary/25 bg-primary/10 px-4 py-1.5 shadow-sm backdrop-blur-md"
              style={{ animationDelay: "40ms" }}
            >
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
              </span>
              <span className="text-[11px] font-bold tracking-wider text-primary uppercase">
                Real-time local medicine availability
              </span>
              <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold text-accent">
                Instant Pickup
              </span>
            </div>

            {/* Headline */}
            <h1
              className="animate-fade-up font-editorial text-4xl leading-[1.08] font-bold tracking-tight text-ink sm:text-5xl lg:text-6xl"
              style={{ animationDelay: "120ms" }}
            >
              Stop store-hopping.
              <br />
              <span className="bg-gradient-to-r from-[#146350] via-emerald-600 to-teal-600 bg-clip-text font-normal italic text-transparent dark:from-emerald-300 dark:via-primary dark:to-teal-200">
                Find your medicines
              </span>{" "}
              at every nearby pharmacy at once.
            </h1>

            {/* Subtitle */}
            <p
              className="animate-fade-up max-w-xl text-base leading-relaxed font-normal text-ink-muted sm:text-lg"
              style={{ animationDelay: "200ms" }}
            >
              PharmaLink broadcasts your medicine list to every verified licensed chemist around you at once, gets live availability confirmations back, and reserves your pickup — no more frantic phone calls, no more stock-outs.
            </p>

            {/* Search & Broadcast Hub Card */}
            <div
              className="animate-fade-up glow-aura-emerald relative max-w-xl rounded-3xl border border-border bg-surface/95 p-5 backdrop-blur-xl sm:p-6 dark:border-primary/25 dark:bg-surface/90"
              id="search-medicine"
              style={{ animationDelay: "280ms" }}
            >
              <div className="absolute -top-3 right-6 rounded-full bg-gradient-to-r from-[#146350] to-emerald-600 px-3 py-1 text-[10px] font-bold tracking-widest text-white uppercase shadow-md dark:from-primary dark:to-teal-400 dark:text-[#041812]">
                Live Broadcast Ready
              </div>

              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-medium text-ink-muted">
                  <span className="font-semibold text-ink">
                    Enter prescribed medicines or generics:
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 font-bold text-primary">
                    <svg
                      className="h-3.5 w-3.5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                      />
                      <path
                        d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                      />
                    </svg>
                    Within your radius
                  </span>
                </div>

                {/* Chips Container */}
                <div className="flex min-h-[68px] flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface-muted/70 p-3 transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25">
                  {chips.map((item, idx) => (
                    <span
                      key={item + idx}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-primary/25 bg-surface px-3 py-1.5 text-xs font-semibold text-ink shadow-sm transition hover:border-primary/50"
                    >
                      <span className="h-2 w-2 rounded-full bg-primary" />
                      {item}
                      <button
                        aria-label={`Remove ${item}`}
                        className="ml-1 text-xs font-bold text-ink-muted transition-colors hover:text-danger"
                        type="button"
                        onClick={() => handleRemoveChip(idx)}
                      >
                        ×
                      </button>
                    </span>
                  ))}

                  {isAdding ? (
                    <form onSubmit={handleAddMedicine} className="inline-flex items-center gap-1.5">
                      <input
                        type="text"
                        autoFocus
                        placeholder="Type medicine name..."
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onBlur={() => {
                          if (!inputValue.trim()) setIsAdding(false);
                        }}
                        className="w-40 rounded-lg border border-primary/50 bg-surface px-2.5 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:ring-1 focus:ring-primary focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-primary px-2.5 py-1.5 text-xs font-bold text-primary-foreground transition hover:opacity-90"
                      >
                        Add
                      </button>
                    </form>
                  ) : (
                    <button
                      className="flex items-center gap-1 rounded-lg border border-dashed border-primary/40 px-2.5 py-1.5 text-xs font-bold text-primary transition hover:bg-primary/10"
                      type="button"
                      onClick={() => setIsAdding(true)}
                    >
                      <span>+</span> Add medicine
                    </button>
                  )}
                </div>

                {/* Action Button Group */}
                <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                  <button
                    className="btn-shimmer group flex flex-1 items-center justify-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-[#04241b] via-[#063d2e] to-[#0a5a44] px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#04241b]/25 transition hover:-translate-y-0.5 hover:shadow-emerald-500/20 dark:border-primary/40 dark:from-primary dark:via-emerald-400 dark:to-teal-300 dark:text-[#041812]"
                    type="button"
                    onClick={handleBroadcast}
                  >
                    <svg
                      className="h-4 w-4 text-emerald-300 animate-pulse dark:text-[#041812]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      viewBox="0 0 24 24"
                    >
                      <circle cx="12" cy="12" r="2" />
                      <path d="M16.2 7.8a6 6 0 0 1 0 8.4m-8.4-8.4a6 6 0 0 0 0 8.4m11.3-11.3a10 10 0 0 1 0 14.2m-14.2-14.2a10 10 0 0 0 0 14.2" />
                    </svg>
                    <span>Broadcast my medicine list</span>
                    <svg
                      className="h-4 w-4 transition-transform group-hover:translate-x-1"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        d="M14 5l7 7m0 0l-7 7m7-7H3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                      />
                    </svg>
                  </button>
                  <Link
                    className="rounded-2xl border border-border bg-surface-muted/60 px-4 py-3.5 text-center text-sm font-semibold text-ink transition hover:border-primary/40 hover:bg-surface-muted sm:w-auto"
                    href={isSignedIn ? dashboardHref : "/login?role=pharmacy"}
                  >
                    {isSignedIn ? "My dashboard" : "I own a pharmacy"}
                  </Link>
                </div>
              </div>
            </div>

            {/* Trust Micro-Badges */}
            <div
              className="animate-fade-up flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs font-medium text-ink-muted"
              style={{ animationDelay: "360ms" }}
            >
              {[
                "No delivery fees, no markup",
                "Reserve and walk in",
                "Verified neighborhood stores",
              ].map((label) => (
                <div key={label} className="flex items-center gap-2">
                  <div className="flex h-4 w-4 items-center justify-center rounded-full bg-primary/15 text-primary">
                    <svg
                      className="h-3 w-3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      viewBox="0 0 24 24"
                    >
                      <path d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Hero Right Column: Photography + Live Radar Composite */}
          <div
            className="animate-fade-up relative lg:col-span-6"
            style={{ animationDelay: "220ms" }}
          >
            {/* Concentric Animated Radar Rings Behind Card */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible">
              <div className="radar-ring radar-ring-animated h-[320px] w-[320px]" />
              <div
                className="radar-ring radar-ring-animated h-[440px] w-[440px]"
                style={{ animationDelay: "1.5s" }}
              />
              <div
                className="radar-ring radar-ring-animated h-[560px] w-[560px]"
                style={{ animationDelay: "3s" }}
              />
            </div>

            {/* Radiant Aura Glow */}
            <div className="pointer-events-none absolute -inset-4 -z-0 rounded-3xl bg-gradient-to-tr from-emerald-500/20 via-teal-400/15 to-primary/20 blur-3xl dark:from-emerald-500/18 dark:via-teal-400/12 dark:to-amber-400/10" />

            {/* Composite Main Card */}
            <div className="animate-float-slow relative z-10 overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl shadow-[#04241b]/15 dark:border-primary/30 dark:shadow-black/60">
              {/* Photography Header */}
              <div className="group relative h-[280px] w-full overflow-hidden sm:h-[320px]">
                <img
                  alt="Modern neighborhood pharmacist handing packaged medicine over the counter"
                  className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-105 dark:brightness-90 dark:contrast-105"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDZXPCmgbvGi77e1XWhztuvIdKRmM1MmLnCVTBeSHJc1vvaNa9eWFzUwEmvy_ycfXGgivpP1BvVBmVzsOt53YnkNpTuZBgKs3Kev9hRSPFaFRNcHSq_Lm7SwgTkMEug9U1mAk3DLJ9D5EQ0mDn1WYX7I7JeeiqZMMDU1E6OLOS3Z7W6W8ZSjUMP162aAu4vQop9Ki10plALINyfCyuxzwrZuQlG7zdnLnqeCXMZYbQTFjEdv0TUvscfsg"
                />
                {/* Ambient Vignette Gradient */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#041812]/90 via-[#041812]/20 to-[#041812]/10" />

                {/* Neutral Network Tag */}
                <div className="badge-glass-dark absolute top-4 left-4 flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                  <span>Verified network</span>
                </div>

                {/* Reserve & Pickup Badge */}
                <div className="badge-glass-light absolute top-4 right-4 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-[#04241b] shadow-lg dark:border-primary/35 dark:bg-[#071a14]/85 dark:text-emerald-200">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-primary" />
                  <span>Reserve &amp; Pickup</span>
                </div>

                {/* Neutral Photo Caption (no fake pharmacy or live stock exposed before login) */}
                <div className="absolute right-4 bottom-4 left-4 flex items-end justify-between gap-4 text-white">
                  <div>
                    <div className="text-[10px] font-bold tracking-wider text-emerald-300 uppercase">
                      How PharmaLink protects privacy
                    </div>
                    <div className="text-sm font-bold text-white sm:text-base">
                      Real-time stock &amp; pickup pass unlock after sign-in
                    </div>
                  </div>
                </div>
              </div>

              {/* Lower Deck: Real Upcoming Requests when signed in, Privacy-First Preview when signed out */}
              <div className="border-t border-border bg-gradient-to-b from-surface to-surface-muted/40 p-5 sm:p-6">
                {isSignedIn && role === "patient" ? (
                  <>
                    <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-border pb-3.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                          <span className="h-2 w-2 rounded-full bg-primary" />
                          {upcomingRequests.length > 0 ? (
                            <span className="absolute inset-0 animate-ping rounded-full border border-primary/50 opacity-50" />
                          ) : null}
                        </div>
                        <span className="truncate text-xs font-bold text-ink">
                          {upcomingRequests.length > 0
                            ? `${firstName ? `${firstName}'s` : "Your"} upcoming requests`
                            : `${firstName ? `Welcome back, ${firstName}` : "Your requests"}`}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-full border border-success/30 bg-success/10 px-2.5 py-0.5 text-[10px] font-bold text-success">
                        {upcomingRequests.length > 0
                          ? `${upcomingRequests.length} active`
                          : "Signed in"}
                      </span>
                    </div>

                    {requestsLoading ? (
                      <div className="space-y-2.5">
                        <div className="h-14 animate-pulse rounded-xl bg-surface-muted" />
                        <div className="h-14 animate-pulse rounded-xl bg-surface-muted" />
                      </div>
                    ) : upcomingRequests.length > 0 ? (
                      <ul className="space-y-2.5">
                        {upcomingRequests.map((req) => {
                          const summary =
                            req.items.length <= 2
                              ? req.items.map((i) => `${i.name} ×${i.quantity}`).join(", ")
                              : `${req.items
                                  .slice(0, 2)
                                  .map((i) => `${i.name} ×${i.quantity}`)
                                  .join(", ")} +${req.items.length - 2}`;
                          return (
                            <li key={req.id}>
                              <Link
                                href={`/dashboard/requests/${req.id}`}
                                className="group relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-primary/40 bg-gradient-to-r from-primary/15 via-primary/5 to-surface p-3.5 pl-4 shadow-md shadow-primary/15 ring-1 ring-primary/15 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:shadow-lg hover:shadow-primary/20"
                              >
                                <span
                                  aria-hidden="true"
                                  className={`absolute inset-y-0 left-0 w-1.5 ${
                                    req.status === "confirmed"
                                      ? "bg-primary"
                                      : req.status === "matched"
                                        ? "bg-accent"
                                        : "bg-warning"
                                  }`}
                                />
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-bold text-ink group-hover:text-primary">
                                    {summary}
                                  </p>
                                  <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-ink-muted">
                                    <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-ink/90">
                                      {req.radiusKm} km radius
                                    </span>
                                    <span>Pickup {formatPickupShort(req.pickupBy)}</span>
                                  </p>
                                </div>
                                <div className="flex shrink-0 flex-col items-end gap-1">
                                  <StatusBadge status={req.status} />
                                  <span className="text-[10px] font-bold text-primary transition-transform group-hover:translate-x-0.5">
                                    Open →
                                  </span>
                                </div>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    ) : recentFallback.length > 0 ? (
                      <div className="space-y-2.5">
                        <p className="text-[11px] font-medium text-ink-muted">
                          No active broadcasts right now. Your latest request:
                        </p>
                        {recentFallback.map((req) => (
                          <Link
                            key={req.id}
                            href={`/dashboard/requests/${req.id}`}
                            className="group relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-primary/35 bg-gradient-to-r from-primary/10 via-primary/5 to-surface p-3.5 pl-4 shadow-sm shadow-primary/10 transition-all hover:-translate-y-0.5 hover:border-primary"
                          >
                            <span
                              aria-hidden="true"
                              className="absolute inset-y-0 left-0 w-1.5 bg-primary/70"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-ink group-hover:text-primary">
                                {req.items.map((i) => i.name).slice(0, 2).join(", ")}
                              </p>
                              <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
                                {req.radiusKm} km · {formatPickupShort(req.pickupBy)}
                              </p>
                            </div>
                            <StatusBadge status={req.status} />
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-border bg-surface p-4 text-center">
                        <p className="text-xs font-bold text-ink">
                          No upcoming requests yet
                        </p>
                        <p className="mt-1 text-[11px] text-ink-muted">
                          Start a broadcast to check nearby verified pharmacies.
                        </p>
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-primary/40 bg-primary/10 p-3.5">
                      <Link
                        href="/dashboard"
                        className="text-xs font-bold text-primary hover:underline"
                      >
                        View all requests →
                      </Link>
                      <Link
                        href="/dashboard/new"
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm transition hover:opacity-90"
                      >
                        <span>+ New request</span>
                      </Link>
                    </div>
                  </>
                ) : isSignedIn ? (
                  <>
                    <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-border pb-3.5">
                      <span className="text-xs font-bold text-ink">
                        Welcome back{firstName ? `, ${firstName}` : ""}
                      </span>
                      <span className="shrink-0 rounded-full border border-success/30 bg-success/10 px-2.5 py-0.5 text-[10px] font-bold text-success">
                        Signed in · {getRoleLabel(role)}
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      {role === "pharmacy" ? (
                        <>
                          <Link
                            href="/pharmacy"
                            className="flex items-center justify-between rounded-xl border border-border bg-surface p-3 text-xs font-bold text-ink transition hover:border-primary/45 hover:text-primary"
                          >
                            <span>Incoming patient requests</span>
                            <span aria-hidden="true">→</span>
                          </Link>
                          <Link
                            href="/pharmacy/orders"
                            className="flex items-center justify-between rounded-xl border border-border bg-surface p-3 text-xs font-bold text-ink transition hover:border-primary/45 hover:text-primary"
                          >
                            <span>Active counter pickups</span>
                            <span aria-hidden="true">→</span>
                          </Link>
                          <Link
                            href="/pharmacy/inventory"
                            className="flex items-center justify-between rounded-xl border border-border bg-surface p-3 text-xs font-bold text-ink transition hover:border-primary/45 hover:text-primary"
                          >
                            <span>Manage saved inventory</span>
                            <span aria-hidden="true">→</span>
                          </Link>
                        </>
                      ) : (
                        <Link
                          href="/admin"
                          className="flex items-center justify-between rounded-xl border border-border bg-surface p-3 text-xs font-bold text-ink transition hover:border-primary/45 hover:text-primary"
                        >
                          <span>Open Admin Verification Queue</span>
                          <span aria-hidden="true">→</span>
                        </Link>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    {/* Status Header */}
                    <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-border pb-3.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                            <rect x="4" y="11" width="16" height="10" rx="2" />
                            <path d="M8 11V7a4 4 0 018 0v4" strokeLinecap="round" />
                          </svg>
                        </div>
                        <span className="truncate text-xs font-bold text-ink">
                          Live availability preview
                        </span>
                      </div>
                      <span className="shrink-0 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-primary">
                        Sign-in required
                      </span>
                    </div>

                    {/* Locked Workflow Steps */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/15 font-mono text-[11px] font-bold text-primary">
                            01
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-ink">
                              Broadcast your medicine list
                            </p>
                            <p className="truncate text-[11px] text-ink-muted">
                              Sent to verified pharmacies inside your chosen radius
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/15 font-mono text-[11px] font-bold text-primary">
                            02
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-ink">
                              Live pharmacy confirmations
                            </p>
                            <p className="truncate text-[11px] text-ink-muted">
                              Store names &amp; item stock appear once pharmacists respond
                            </p>
                          </div>
                        </div>
                        <span className="hidden shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-ink-muted sm:inline-block">
                          Private
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-accent/15 font-mono text-[11px] font-bold text-accent">
                            03
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-ink">
                              One-time pickup code
                            </p>
                            <p className="truncate text-[11px] text-ink-muted">
                              Issued securely only after you confirm a pharmacy
                            </p>
                          </div>
                        </div>
                        <span className="hidden shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-ink-muted sm:inline-block">
                          Hidden
                        </span>
                      </div>
                    </div>

                    {/* Sign-In Prompt Bar */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-primary/40 bg-primary/10 p-3.5">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-ink">
                          Verify your email to check live stock
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          No pre-filled listings · Pay standard MRP at counter
                        </p>
                      </div>
                      <Link
                        href="/login?role=patient"
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm transition hover:opacity-90"
                      >
                        <span>Sign in</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Metric Bar Section — Clean Editorial Manifesto Strip (no repetitive card boxes)
 */
function MetricBarSection() {
  const metrics = [
    {
      index: "01 / SPEED",
      val: "1 ping",
      title: "Every nearby store at once",
      sub: "Stop repeating the same medicine list over five phone calls.",
    },
    {
      index: "02 / REACH",
      val: "1–5 km",
      title: "Your chosen radius",
      sub: "Broadcast only to licensed pharmacies within walking or quick-ride reach.",
    },
    {
      index: "03 / PRICING",
      val: "₹0",
      title: "Platform or delivery fee",
      sub: "No surge pricing, no cart markup — pay printed retail MRP at the counter.",
    },
    {
      index: "04 / CONTROL",
      val: "Yours",
      title: "Pick the store you trust",
      sub: "Compare fulfillment, distance, and reliability before you step out.",
    },
  ];

  return (
    <section className="border-y border-border bg-surface py-14 dark:bg-[#081612]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-y-0 md:grid-cols-4 md:divide-x">
          {metrics.map((m, idx) => (
            <Reveal
              key={m.index}
              delayMs={idx * 70}
              className="flex flex-col justify-between py-6 first:pt-0 last:pb-0 sm:px-6 sm:py-4 md:py-0 first:md:pl-0 last:md:pr-0"
            >
              <div>
                <p className="font-mono text-[10px] font-bold tracking-[0.18em] text-primary uppercase">
                  {m.index}
                </p>
                <p className="mt-2 font-editorial text-4xl font-bold tracking-tight text-ink sm:text-5xl">
                  {m.val}
                </p>
                <p className="mt-2 text-sm font-bold text-ink/90">{m.title}</p>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                {m.sub}
              </p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * How It Works Section — Connected 3-step visual flow with bespoke mini product previews
 */
function HowItWorksSection() {
  return (
    <section className="relative bg-canvas py-20 lg:py-28" id="how-it-works">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="mb-14 max-w-2xl">
          <p className="mb-3 font-mono text-[11px] font-bold tracking-[0.2em] text-primary uppercase">
            How it actually works
          </p>
          <h2 className="font-editorial text-3xl font-bold tracking-tight text-ink sm:text-4xl lg:text-5xl">
            One broadcast. Many confirmations. One short trip.
          </h2>
        </Reveal>

        <div className="relative grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-8">
          {/* Connecting dashed rail behind cards on desktop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[104px] right-[16%] left-[16%] hidden border-t-2 border-dashed border-primary/25 md:block"
          />

          {/* Step 1 — Mini List + Radius UI */}
          <Reveal delayMs={0} className="relative z-10 flex flex-col">
            <div className="mb-6 flex h-52 flex-col justify-between overflow-hidden rounded-[2rem] border border-border bg-surface p-5 shadow-sm transition-transform duration-300 hover:-translate-y-1 hover:border-primary/40">
              <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                <span>Your list</span>
                <span className="font-mono text-primary">STEP 01</span>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between rounded-xl bg-surface-muted px-3 py-2 text-xs font-semibold text-ink">
                  <span>Medicine A</span>
                  <span className="font-mono text-[11px] text-ink-muted">Qty 2</span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-surface-muted px-3 py-2 text-xs font-semibold text-ink">
                  <span>Medicine B</span>
                  <span className="font-mono text-[11px] text-ink-muted">Qty 1</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="rounded-lg border border-border px-2.5 py-1 font-mono text-[10px] text-ink-muted">
                  1 km
                </span>
                <span className="rounded-lg bg-primary px-2.5 py-1 font-mono text-[10px] font-bold text-primary-foreground">
                  2 km
                </span>
                <span className="rounded-lg border border-border px-2.5 py-1 font-mono text-[10px] text-ink-muted">
                  5 km
                </span>
                <span className="ml-auto h-2 w-2 rounded-full bg-primary animate-pulse" />
              </div>
            </div>
            <h3 className="text-xl font-bold tracking-tight text-ink">
              1. Post your list once
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Add medicines with quantities, pick a search radius and pickup deadline. Every verified store inside that circle gets pinged together.
            </p>
          </Reveal>

          {/* Step 2 — Mini Radar Match Bars UI */}
          <Reveal delayMs={100} className="relative z-10 flex flex-col">
            <div className="mb-6 flex h-52 flex-col justify-between overflow-hidden rounded-[2rem] border border-border bg-surface p-5 shadow-sm transition-transform duration-300 hover:-translate-y-1 hover:border-primary/40">
              <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-ink-muted uppercase">
                <span>Live ranking</span>
                <span className="font-mono text-primary">STEP 02</span>
              </div>
              <div className="space-y-3">
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-semibold text-ink">
                    <span>Best match</span>
                    <span className="font-mono text-success">100%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div className="h-full w-full rounded-full bg-success" />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-semibold text-ink-muted">
                    <span>Partial stock</span>
                    <span className="font-mono text-accent">66%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div className="h-full w-2/3 rounded-full bg-accent" />
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-semibold text-ink-muted">
                    <span>Checking shelf…</span>
                    <span className="font-mono text-warning">Pending</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div className="h-full w-1/3 animate-pulse rounded-full bg-warning" />
                  </div>
                </div>
              </div>
              <p className="font-mono text-[10px] text-ink-muted">
                Sorted by stock · distance · reliability
              </p>
            </div>
            <h3 className="text-xl font-bold tracking-tight text-ink">
              2. Watch pharmacies respond
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Pharmacists tick yes or no per item right from the floor. Smart ranking pushes full, nearby, reliable matches to the top in real time.
            </p>
          </Reveal>

          {/* Step 3 — Perforated Counter Ticket Stub (no fake code exposed!) */}
          <Reveal delayMs={200} className="relative z-10 flex flex-col">
            <div className="relative mb-6 flex h-52 flex-col justify-between overflow-hidden rounded-[2rem] border border-primary/30 bg-gradient-to-br from-emerald-50 via-teal-50/80 to-surface p-5 text-ink shadow-sm transition-transform duration-300 hover:-translate-y-1 hover:border-primary/50 dark:border-primary/35 dark:from-[#07261d] dark:via-[#062119] dark:to-[#041712] dark:text-emerald-50 dark:shadow-md">
              {/* Semicircular ticket notches pinned cleanly to the outer card edges */}
              <span
                aria-hidden="true"
                className="absolute top-1/2 -left-2.5 h-5 w-5 -translate-y-1/2 rounded-full border-r border-primary/30 bg-canvas dark:border-primary/35"
              />
              <span
                aria-hidden="true"
                className="absolute top-1/2 -right-2.5 h-5 w-5 -translate-y-1/2 rounded-full border-l border-primary/30 bg-canvas dark:border-primary/35"
              />

              <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-primary uppercase dark:text-emerald-300/90">
                <span>Counter pickup pass</span>
                <span className="font-mono">STEP 03</span>
              </div>
              <div className="border-y border-dashed border-primary/30 py-4 text-center dark:border-emerald-400/35">
                <p className="font-mono text-2xl font-bold tracking-[0.35em] text-primary dark:text-emerald-300">
                  • • • • •
                </p>
                <p className="mt-1 text-[10px] font-medium text-ink-muted dark:text-emerald-200/75">
                  Private code issued only after confirmation
                </p>
              </div>
              <div className="flex items-center justify-between text-[11px] font-semibold text-ink/85 dark:text-emerald-100/85">
                <span>Packed before you arrive</span>
                <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-primary dark:border-emerald-400/25 dark:bg-emerald-400/20 dark:text-emerald-300">
                  Pay MRP
                </span>
              </div>
            </div>
            <h3 className="text-xl font-bold tracking-tight text-ink">
              3. Reserve and walk in
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Confirm the store you want, lock your reservation, and walk straight to the counter with your private pickup code.
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/**
 * Why PharmaLink Section — Asymmetric Bento Editorial Layout
 */
function WhyPharmaLinkSection() {
  return (
    <section
      className="border-t border-border bg-surface py-20 lg:py-24 dark:bg-[#091814]"
      id="why-local"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="mb-12 max-w-3xl">
          <p className="mb-3 font-mono text-[11px] font-bold tracking-[0.2em] text-primary uppercase">
            Why PharmaLink exists
          </p>
          <h2 className="font-editorial text-3xl font-bold tracking-tight text-ink sm:text-4xl lg:text-5xl">
            Designed for one neighbourhood, not a warehouse continent.
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Featured Story Block (Deep Forest) */}
          <Reveal className="lg:col-span-7">
            <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-[2.25rem] bg-gradient-to-br from-[#062920] via-[#07362a] to-[#041812] p-8 text-emerald-50 shadow-xl sm:p-10">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-16 -bottom-16 h-64 w-64 rounded-full bg-emerald-400/15 blur-3xl"
              />
              <div>
                <span className="font-mono text-[11px] font-bold tracking-[0.2em] text-emerald-300 uppercase">
                  9:00 PM · Real problem
                </span>
                <h3 className="mt-4 font-editorial text-2xl leading-snug font-bold text-white sm:text-4xl">
                  A child has a fever at 9 pm. Calling five medical stores just to hear &ldquo;out of stock&rdquo; isn&apos;t a workflow.
                </h3>
                <p className="mt-4 max-w-xl text-sm leading-relaxed text-emerald-100/80 sm:text-base">
                  Multi-day shipping apps don&apos;t help when you need medicine tonight. PharmaLink asks every verified store around you in parallel so you make one calm trip.
                </p>
              </div>

              {/* Old vs New Mini Comparison */}
              <div className="relative z-10 mt-8 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                  <p className="font-mono text-[10px] font-bold tracking-widest text-rose-300/90 uppercase">
                    Without PharmaLink
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-emerald-100/65 line-through decoration-rose-400/60">
                    Call Store 1 → Busy · Drive to Store 2 → Missing 1 item · Queue at Store 3
                  </p>
                </div>
                <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4">
                  <p className="font-mono text-[10px] font-bold tracking-widest text-emerald-300 uppercase">
                    With PharmaLink
                  </p>
                  <p className="mt-2 text-xs leading-relaxed font-semibold text-white">
                    One broadcast → Verified replies in minutes → One reserved pickup
                  </p>
                </div>
              </div>
            </div>
          </Reveal>

          {/* Right Stacked Asymmetric Blocks */}
          <div className="flex flex-col gap-6 lg:col-span-5">
            {/* Top: Warm editorial callout */}
            <Reveal delayMs={100} className="flex-1">
              <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-[2rem] border border-accent/25 bg-accent/10 p-7 transition hover:border-accent/45">
                <div className="flex items-start justify-between gap-4">
                  <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-accent uppercase">
                    Zero guesswork
                  </span>
                  <span className="rounded-full border border-accent/30 bg-surface/80 px-2.5 py-0.5 font-mono text-[10px] font-bold text-accent">
                    Floor-checked
                  </span>
                </div>
                <div className="mt-6">
                  <h3 className="text-xl font-bold text-ink">
                    Pharmacy-controlled stock
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    We don&apos;t scrape stale catalogs. Every availability reply is ticked by a registered pharmacist on the floor and timestamped for freshness.
                  </p>
                </div>
              </div>
            </Reveal>

            {/* Bottom: Subtle concentric radar graphic */}
            <Reveal delayMs={180} className="flex-1">
              <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-[2rem] border border-border bg-surface-muted/70 p-7 transition hover:border-primary/40">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 180 180"
                  className="pointer-events-none absolute -right-10 -bottom-10 h-44 w-44 text-primary/20"
                  fill="none"
                  stroke="currentColor"
                >
                  <circle cx="110" cy="110" r="28" strokeWidth="1.5" strokeDasharray="4 4" />
                  <circle cx="110" cy="110" r="56" strokeWidth="1.5" strokeDasharray="4 4" />
                  <circle cx="110" cy="110" r="84" strokeWidth="1.5" />
                  <circle cx="110" cy="110" r="5" fill="currentColor" />
                </svg>
                <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-primary uppercase">
                  Hyperlocal by design
                </span>
                <div className="relative z-10 mt-6 max-w-xs">
                  <h3 className="text-xl font-bold text-ink">
                    Built around real walking circles
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    Reliability scores reward neighbourhood stores that consistently keep their confirmed items ready on the shelf.
                  </p>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Choose Role Section — Contrasted 3-column architectural layout (inverted center pillar)
 */
function ChooseRoleSection({
  isSignedIn,
  role,
}: {
  isSignedIn: boolean;
  role?: UserRole;
}) {
  return (
    <section
      className="border-t border-border bg-canvas py-20 lg:py-28"
      id="roles"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="mb-14 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="mb-3 font-mono text-[11px] font-bold tracking-[0.2em] text-primary uppercase">
              Choose your workspace
            </p>
            <h2 className="font-editorial text-3xl font-bold tracking-tight text-ink sm:text-4xl lg:text-5xl">
              Three sides of the same counter.
            </h2>
          </div>
          <p className="max-w-sm text-sm text-ink-muted">
            One verified email sign-in routes you straight to the tools built for your role.
          </p>
        </Reveal>

        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
          {/* 01 Patient */}
          <Reveal delayMs={0} className="h-full">
            <div className="group flex h-full flex-col justify-between rounded-[2rem] border border-border bg-surface p-8 transition-all duration-300 hover:-translate-y-1 hover:border-primary/45 hover:shadow-lg">
              <div>
                <div className="flex items-baseline justify-between border-b border-border pb-5">
                  <span className="font-mono text-3xl font-bold tracking-tight text-primary/35 transition-colors group-hover:text-primary">
                    01
                  </span>
                  <span className="font-mono text-[10px] font-bold tracking-[0.18em] text-ink-muted uppercase">
                    Patients
                  </span>
                </div>
                <h3 className="mt-6 text-2xl font-bold tracking-tight text-ink">
                  I need medicines
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
                  Post one medicine list, watch local stores confirm live stock, and reserve your express counter pickup.
                </p>
                <ul className="mt-6 space-y-2 text-xs font-medium text-ink/85">
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    Multi-item broadcast inside 1–5 km
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    Prescription upload gate when required
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    Private pickup code on confirmation
                  </li>
                </ul>
              </div>
              <Link
                href={isSignedIn && role === "patient" ? "/dashboard" : "/login?role=patient"}
                className="mt-8 inline-flex items-center justify-between border-t border-border pt-5 text-sm font-bold text-primary transition hover:text-ink"
              >
                <span>
                  {isSignedIn && role === "patient"
                    ? "Open patient dashboard"
                    : "Continue as patient"}
                </span>
                <span aria-hidden="true" className="text-lg transition-transform group-hover:translate-x-1.5">
                  →
                </span>
              </Link>
            </div>
          </Reveal>

          {/* 02 Pharmacy — Stands out through inverted contrast & scale, not stickers */}
          <Reveal delayMs={90} className="h-full">
            <div
              id="for-pharmacies"
              className="group relative flex h-full flex-col justify-between overflow-hidden rounded-[2rem] bg-gradient-to-b from-[#073428] via-[#06281f] to-[#041913] p-8 text-emerald-50 shadow-2xl shadow-[#04241b]/25 transition-all duration-300 hover:-translate-y-1.5 lg:-my-3"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -right-20 h-48 w-48 rounded-full bg-emerald-400/20 blur-3xl"
              />
              <div className="relative z-10">
                <div className="flex items-baseline justify-between border-b border-emerald-400/20 pb-5">
                  <span className="font-mono text-3xl font-bold tracking-tight text-emerald-300">
                    02
                  </span>
                  <span className="font-mono text-[10px] font-bold tracking-[0.18em] text-amber-300 uppercase">
                    Pharmacy Partner
                  </span>
                </div>
                <h3 className="mt-6 text-2xl font-bold tracking-tight text-white">
                  I run a pharmacy
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-emerald-100/80">
                  Answer nearby requests item-by-item with zero delivery headaches. Confirmed items stay reserved until walk-in pickup.
                </p>
                <ul className="mt-6 space-y-2 text-xs font-medium text-emerald-50/90">
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Saved inventory pre-checks for faster replies
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Simple pickup-code verification at the desk
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Earn higher reliability scores automatically
                  </li>
                </ul>
              </div>
              <Link
                href={isSignedIn && role === "pharmacy" ? "/pharmacy" : "/login?role=pharmacy"}
                className="btn-shimmer relative z-10 mt-8 inline-flex items-center justify-between rounded-2xl bg-emerald-400 px-5 py-3.5 text-sm font-bold text-[#041d15] shadow-lg transition hover:bg-emerald-300"
              >
                <span>
                  {isSignedIn && role === "pharmacy"
                    ? "Open pharmacy dashboard"
                    : "Register or sign in"}
                </span>
                <span aria-hidden="true" className="text-lg transition-transform group-hover:translate-x-1">
                  →
                </span>
              </Link>
            </div>
          </Reveal>

          {/* 03 Admin */}
          <Reveal delayMs={180} className="h-full">
            <div className="group flex h-full flex-col justify-between rounded-[2rem] border border-border bg-surface p-8 transition-all duration-300 hover:-translate-y-1 hover:border-primary/45 hover:shadow-lg">
              <div>
                <div className="flex items-baseline justify-between border-b border-border pb-5">
                  <span className="font-mono text-3xl font-bold tracking-tight text-primary/35 transition-colors group-hover:text-primary">
                    03
                  </span>
                  <span className="font-mono text-[10px] font-bold tracking-[0.18em] text-ink-muted uppercase">
                    Verifiers
                  </span>
                </div>
                <h3 className="mt-6 text-2xl font-bold tracking-tight text-ink">
                  I&apos;m an admin / verifier
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
                  Review submitted licenses, run consistency checks, and protect trust across every neighbourhood pharmacy.
                </p>
                <ul className="mt-6 space-y-2 text-xs font-medium text-ink/85">
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    Document &amp; pharmacist audit queue
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    Approve, request info, or suspend stores
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    Live response &amp; fulfillment metrics
                  </li>
                </ul>
              </div>
              <Link
                href={isSignedIn && role === "admin" ? "/admin" : "/login?role=admin"}
                className="mt-8 inline-flex items-center justify-between border-t border-border pt-5 text-sm font-bold text-primary transition hover:text-ink"
              >
                <span>
                  {isSignedIn && role === "admin"
                    ? "Open admin console"
                    : "Admin sign-in"}
                </span>
                <span aria-hidden="true" className="text-lg transition-transform group-hover:translate-x-1.5">
                  →
                </span>
              </Link>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/**
 * Pre-Footer Banner
 */
function PreFooterBanner({
  isSignedIn,
  role,
}: {
  isSignedIn: boolean;
  role?: UserRole;
}) {
  const dashboardHref = getDashboardHref(role);
  return (
    <section className="relative overflow-hidden border-t border-emerald-900/40 bg-gradient-to-br from-[#04241b] via-[#073b2d] to-[#052920] py-16 text-white sm:py-24">
      <div className="animate-aurora pointer-events-none absolute -right-20 -bottom-20 h-96 w-96 rounded-full bg-emerald-400/20 blur-[110px]" />
      <div
        className="animate-aurora pointer-events-none absolute -top-20 -left-20 h-96 w-96 rounded-full bg-teal-300/15 blur-[110px]"
        style={{ animationDelay: "4s" }}
      />

      <Reveal className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-1 text-[11px] font-bold tracking-widest text-emerald-200 uppercase">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          Ready when you need it
        </span>
        <h2 className="mb-5 font-editorial text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
          Find your medicines before you leave home.
        </h2>
        <p className="mx-auto mb-8 max-w-2xl text-base leading-relaxed font-normal text-emerald-100/90 sm:text-lg">
          A pilot for one neighbourhood. Verified pharmacies. One short trip when you need it most.
        </p>
        <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link
            className="group inline-flex w-full items-center justify-center gap-2 rounded-full border border-emerald-200 bg-white px-8 py-3.5 font-bold text-[#04241b] shadow-xl shadow-black/30 transition hover:-translate-y-0.5 hover:bg-emerald-50 sm:w-auto"
            href={isSignedIn ? dashboardHref : "/login"}
          >
            <span>{isSignedIn ? "Open my dashboard" : "Sign in to PharmaLink"}</span>
            <svg
              className="h-4 w-4 transition-transform group-hover:translate-x-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                d="M14 5l7 7m0 0l-7 7m7-7H3"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
              />
            </svg>
          </Link>
          <Link
            className="inline-flex w-full items-center justify-center rounded-full border border-emerald-400/40 px-6 py-3.5 text-sm font-semibold text-emerald-100 backdrop-blur-sm transition hover:bg-emerald-900/50 sm:w-auto"
            href={isSignedIn && role === "patient" ? "/dashboard/new" : "/login?role=pharmacy"}
          >
            {isSignedIn && role === "patient"
              ? "Create new request"
              : "Register your medical store"}
          </Link>
        </div>
      </Reveal>
    </section>
  );
}

/**
 * Main Footer (harmonized light & dark mode)
 */
function MainFooter() {
  return (
    <footer className="border-t border-border bg-surface py-16 text-sm text-ink-muted dark:bg-[#050e0b]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 border-b border-border pb-12 md:grid-cols-5">
          {/* Col 1: Brand Info */}
          <div className="space-y-4 md:col-span-2">
            <div className="flex items-center gap-3">
              <LogoMark className="h-9 w-9 text-primary" />
              <span className="text-xl font-bold tracking-tight text-ink">
                {APP_NAME}
                <span className="text-primary">.</span>
              </span>
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-ink-muted">
              Real-time local medicine availability, built around the way neighbourhood pharmacies actually work.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2 text-xs text-ink-muted">
              <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 font-semibold text-primary">
                Pilot Phase 1
              </span>
              <span aria-hidden="true">•</span>
              <span>No delivery markups</span>
              <span aria-hidden="true">•</span>
              <span>Zero online payments</span>
            </div>
          </div>

          {/* Col 2: Product */}
          <div>
            <h4 className="mb-4 text-xs font-bold tracking-wider text-ink uppercase">
              Product
            </h4>
            <ul className="space-y-2.5 text-xs text-ink-muted">
              <li>
                <Link className="transition hover:text-primary" href="/login?role=patient">
                  Find my medicines
                </Link>
              </li>
              <li>
                <Link className="transition hover:text-primary" href="/login?role=pharmacy">
                  For pharmacies
                </Link>
              </li>
              <li>
                <Link className="transition hover:text-primary" href="/login?role=admin">
                  For admins
                </Link>
              </li>
              <li>
                <a className="transition hover:text-primary" href="#search-medicine">
                  Broadcast status
                </a>
              </li>
            </ul>
          </div>

          {/* Col 3: Pilot */}
          <div>
            <h4 className="mb-4 text-xs font-bold tracking-wider text-ink uppercase">
              Pilot
            </h4>
            <ul className="space-y-2.5 text-xs text-ink-muted">
              <li>
                <a className="transition hover:text-primary" href="#how-it-works">
                  How it works
                </a>
              </li>
              <li>
                <a className="transition hover:text-primary" href="#search-medicine">
                  Coverage area
                </a>
              </li>
              <li>
                <a className="transition hover:text-primary" href="#why-local">
                  Store verification
                </a>
              </li>
              <li>
                <a className="transition hover:text-primary" href="#roles">
                  Roles &amp; Access
                </a>
              </li>
            </ul>
          </div>

          {/* Col 4: Project */}
          <div>
            <h4 className="mb-4 text-xs font-bold tracking-wider text-ink uppercase">
              Project
            </h4>
            <ul className="space-y-2.5 text-xs text-ink-muted">
              <li>
                <span className="cursor-default transition hover:text-ink">About</span>
              </li>
              <li>
                <span className="cursor-default transition hover:text-ink">Privacy policy</span>
              </li>
              <li>
                <span className="cursor-default transition hover:text-ink">Drug store compliance</span>
              </li>
              <li>
                <span className="cursor-default transition hover:text-ink">Contact team</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="flex flex-col items-center justify-between gap-4 pt-8 text-xs text-ink-muted sm:flex-row">
          <div>© 2026 {APP_NAME}. Pilot for one neighbourhood.</div>
          <div className="rounded-lg border border-border bg-surface-muted/60 px-2.5 py-1 font-mono text-[11px] text-ink-muted">
            v1 • reserve &amp; pickup, no delivery, no online payment
          </div>
        </div>
      </div>
    </footer>
  );
}
