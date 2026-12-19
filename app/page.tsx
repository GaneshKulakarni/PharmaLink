/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

export default function Home() {
  return (
    <div className="min-h-screen bg-sage-50 text-slate-800 font-sans antialiased selection:bg-brand-500 selection:text-white dark:bg-slate-950 dark:text-slate-100">
      <SiteAnnouncement />
      <MainHeader />
      <main>
        <HeroSection />
        <MetricBarSection />
        <HowItWorksSection />
        <WhyPharmaLinkSection />
        <ChooseRoleSection />
        <PreFooterBanner />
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
      className="bg-gradient-to-r from-brand-950 via-[#06382B] to-brand-950 text-brand-100 text-xs py-2 px-4 border-b border-brand-800/40 relative overflow-hidden"
      data-purpose="regulatory-banner"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-500/10 via-transparent to-transparent pointer-events-none" />
      <div className="max-w-7xl mx-auto flex items-center justify-between relative z-10">
        <div className="flex items-center space-x-2.5">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-400 text-brand-950 shadow-sm shadow-emerald-400/30 tracking-wide">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-950 animate-pulse" />
            LIVE PILOT
          </span>
          <span className="text-slate-200">
            Live pilot with verified local pharmacies in your neighbourhood.
          </span>
        </div>
        <div className="hidden md:flex items-center space-x-4 text-[11px] text-emerald-200/90 font-medium">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            Verified pharmacies only
          </span>
          <span className="text-brand-700">•</span>
          <span className="text-amberAccent-200 bg-brand-900/60 px-2 py-0.5 rounded border border-brand-700/50">
            Reserve first · <strong className="text-white font-bold">Pay at pickup</strong>
          </span>
        </div>
      </div>
    </aside>
  );
}

/**
 * Main Glass Header / Navbar
 */
function MainHeader() {
  return (
    <header className="glass-nav sticky top-0 z-50 transition-all">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Brand Logo */}
        <Link className="flex items-center space-x-3 group focus:outline-none" href="/">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-brand-900 via-brand-800 to-emerald-900 flex items-center justify-center text-white shadow-md shadow-brand-950/20 group-hover:scale-105 transition-transform duration-200 border border-emerald-700/30">
            <svg
              className="w-5 h-5 text-emerald-400"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.5"
              viewBox="0 0 24 24"
            >
              <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
              <path d="m8.5 8.5 7 7" />
            </svg>
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-extrabold tracking-tight text-brand-950 flex items-center gap-0.5">
              PharmaLink
              <span className="text-emerald-500 font-black text-2xl leading-none">.</span>
            </span>
            <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-800/80 -mt-1">
              Verified Local Chemist Network
            </span>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <div className="hidden md:flex items-center space-x-8 text-sm font-medium text-slate-600 dark:text-slate-300">
          <a className="hover:text-brand-900 transition-colors" href="#how-it-works">
            How it works
          </a>
          <a className="hover:text-brand-900 transition-colors" href="#for-pharmacies">
            For pharmacies
          </a>
          <a className="hover:text-brand-900 transition-colors" href="#why-local">
            Why local stores
          </a>
          <a className="hover:text-brand-900 transition-colors" href="#roles">
            Choose role
          </a>
        </div>

        {/* Action CTAs */}
        <div className="flex items-center space-x-3 sm:space-x-4">
          <ThemeToggle />
          <Link
            className="hidden sm:inline-flex text-xs font-semibold text-slate-700 hover:text-brand-900 px-3 py-2 rounded-xl hover:bg-emerald-50/80 border border-transparent hover:border-brand-200 transition"
            href="/login?role=pharmacy"
          >
            I own a pharmacy
          </Link>
          <Link
            className="inline-flex items-center space-x-2 bg-gradient-to-r from-brand-950 via-brand-900 to-emerald-900 hover:from-brand-900 hover:to-emerald-800 text-white text-xs sm:text-sm font-semibold px-5 py-2.5 rounded-full shadow-lg shadow-brand-950/20 hover:shadow-emerald-900/30 transition-all group border border-emerald-600/30"
            href="/login?role=patient"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>Find medicines</span>
            <svg
              className="w-4 h-4 text-emerald-300 group-hover:translate-x-0.5 transition-transform"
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
        </div>
      </nav>
    </header>
  );
}

/**
 * Hero Section with Search Hub Card and Live Radar Composite
 */
function HeroSection() {
  const router = useRouter();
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
    if (inputValue.trim()) {
      setChips([...chips, inputValue.trim()]);
      setInputValue("");
      setIsAdding(false);
    }
  };

  const handleBroadcast = () => {
    router.push("/login?role=patient");
  };

  return (
    <section className="relative pt-12 pb-20 lg:pt-16 lg:pb-28 overflow-hidden bg-gradient-to-b from-white via-[#F2F8F5] to-white dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      {/* Luminous Aurora Gradients Background */}
      <div className="absolute top-10 left-1/4 w-[500px] h-[500px] bg-emerald-300/15 rounded-full filter blur-[120px] pointer-events-none -z-10" />
      <div className="absolute top-40 right-10 w-[420px] h-[420px] bg-teal-200/20 rounded-full filter blur-[100px] pointer-events-none -z-10" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#064e3b08_1px,transparent_1px),linear-gradient(to_bottom,#064e3b08_1px,transparent_1px)] bg-[size:44px_44px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Hero Left Column: Narrative & Action Search Hub */}
          <div className="lg:col-span-6 flex flex-col space-y-6 text-left">
            {/* Eyebrow Pill */}
            <div className="inline-flex items-center space-x-2.5 bg-gradient-to-r from-brand-50 to-emerald-100/60 border border-brand-300/80 px-4 py-1.5 rounded-full w-fit shadow-sm shadow-emerald-500/10">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              <span className="text-[11px] font-extrabold tracking-wider uppercase text-brand-900">
                Real-time local medicine availability
              </span>
              <span className="text-[10px] font-bold text-amberAccent-600 bg-amberAccent-100 px-2 py-0.5 rounded-full">
                Instant Pickup
              </span>
            </div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl text-brand-950 font-editorial leading-[1.08] tracking-tight dark:text-white">
              Stop store-hopping.
              <br />
              <span className="italic font-normal bg-gradient-to-r from-brand-800 via-emerald-700 to-teal-700 bg-clip-text text-transparent">
                Find your medicines
              </span>{" "}
              at every nearby pharmacy at once.
            </h1>

            {/* Subtitle */}
            <p className="text-slate-600 text-base sm:text-lg max-w-xl font-normal leading-relaxed dark:text-slate-300">
              PharmaLink broadcasts your medicine list to every verified licensed chemist around you at once, gets live availability confirmations back, and reserves your pickup — no more frantic phone calls, no more stock-outs.
            </p>

            {/* Search & Broadcast Hub Card */}
            <div
              className="bg-white/95 backdrop-blur-xl rounded-3xl p-5 sm:p-6 glow-aura-emerald border border-emerald-200/90 max-w-xl relative"
              id="search-medicine"
            >
              <div className="absolute -top-3 right-6 bg-gradient-to-r from-emerald-600 to-brand-700 text-white text-[10px] uppercase font-bold tracking-widest px-3 py-1 rounded-full shadow-md">
                Live Broadcast Ready
              </div>

              {/* Input Field with Chips */}
              <div className="space-y-3.5">
                <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
                  <span className="font-semibold text-slate-700">
                    Enter prescribed medicines or generics:
                  </span>
                  <span className="text-brand-800 font-bold flex items-center gap-1.5 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    <svg
                      className="w-3.5 h-3.5 text-emerald-600"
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
                <div className="flex flex-wrap gap-2 p-3 bg-gradient-to-b from-slate-50 to-emerald-50/30 rounded-2xl border border-slate-200/90 focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-400/20 transition min-h-[64px] items-center">
                  {chips.map((item, idx) => (
                    <span
                      key={item + idx}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-emerald-200 text-slate-800 shadow-sm transition hover:border-emerald-300"
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      {item}
                      <button
                        aria-label={`Remove ${item}`}
                        className="text-slate-400 hover:text-slate-700 text-xs font-bold ml-1"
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
                        className="text-xs px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500 w-36"
                      />
                      <button
                        type="submit"
                        className="text-xs font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 px-2 py-1 rounded"
                      >
                        Add
                      </button>
                    </form>
                  ) : (
                    <button
                      className="text-xs text-brand-800 font-bold px-2.5 py-1.5 rounded-lg hover:bg-emerald-100/70 border border-dashed border-emerald-300 transition flex items-center gap-1"
                      type="button"
                      onClick={() => setIsAdding(true)}
                    >
                      <span>+</span> Add medicine
                    </button>
                  )}
                </div>

                {/* Action Button Group */}
                <div className="pt-2 flex flex-col sm:flex-row gap-3">
                  <button
                    className="flex-1 bg-gradient-to-r from-brand-950 via-brand-900 to-emerald-900 hover:from-brand-900 hover:to-emerald-800 text-white font-bold text-sm py-3.5 px-5 rounded-2xl flex items-center justify-center space-x-2.5 transition shadow-lg shadow-brand-950/25 group border border-emerald-500/30"
                    type="button"
                    onClick={handleBroadcast}
                  >
                    <svg
                      className="w-4 h-4 text-emerald-400 animate-pulse"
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
                      className="w-4 h-4 text-emerald-300 group-hover:translate-x-1 transition-transform"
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
                    className="sm:w-auto text-center px-4 py-3.5 rounded-2xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-100/70 transition"
                    href="/login?role=pharmacy"
                  >
                    I own a pharmacy
                  </Link>
                </div>
              </div>
            </div>

            {/* Trust Micro-Badges */}
            <div className="flex flex-wrap items-center gap-y-2 gap-x-6 pt-1 text-xs text-slate-600 font-medium">
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700">
                  <svg
                    className="w-3 h-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    viewBox="0 0 24 24"
                  >
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <span>No delivery fees, no markup</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700">
                  <svg
                    className="w-3 h-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    viewBox="0 0 24 24"
                  >
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <span>Reserve and walk in</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700">
                  <svg
                    className="w-3 h-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    viewBox="0 0 24 24"
                  >
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <span>Verified neighborhood stores</span>
              </div>
            </div>
          </div>

          {/* Hero Right Column: High-Impact Photography + Live Radar Composite */}
          <div className="lg:col-span-6 relative">
            {/* Radiant Aura Glow Behind Visual Composite */}
            <div className="absolute -inset-4 bg-gradient-to-tr from-emerald-500/20 via-teal-400/20 to-brand-700/25 rounded-3xl filter blur-3xl -z-10" />

            {/* Composite Main Card */}
            <div className="relative rounded-3xl overflow-hidden border border-emerald-300/60 shadow-2xl shadow-brand-950/20 bg-white">
              {/* Authentic Pharmacy Editorial Photography Container */}
              <div className="relative h-[320px] sm:h-[370px] w-full overflow-hidden group">
                <img
                  alt="Modern neighborhood pharmacist handing packaged medicine over the counter"
                  className="w-full h-full object-cover object-center transform group-hover:scale-105 transition-transform duration-700"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDZXPCmgbvGi77e1XWhztuvIdKRmM1MmLnCVTBeSHJc1vvaNa9eWFzUwEmvy_ycfXGgivpP1BvVBmVzsOt53YnkNpTuZBgKs3Kev9hRSPFaFRNcHSq_Lm7SwgTkMEug9U1mAk3DLJ9D5EQ0mDn1WYX7I7JeeiqZMMDU1E6OLOS3Z7W6W8ZSjUMP162aAu4vQop9Ki10plALINyfCyuxzwrZuQlG7zdnLnqeCXMZYbQTFjEdv0TUvscfsg"
                />
                {/* Photo Ambient Vignette Gradient */}
                <div className="absolute inset-0 bg-gradient-to-t from-brand-950/90 via-brand-950/20 to-transparent" />

                {/* Floating Live Radar Chemist Tag on Image */}
                <div className="absolute top-4 left-4 badge-glass-dark px-3 py-1.5 rounded-full text-xs font-semibold text-white shadow-lg flex items-center space-x-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span>Live counter fulfillment</span>
                  <span className="text-emerald-300 text-[11px] font-mono">• 0.4 km away</span>
                </div>

                {/* Pharmacy Badge on Image Top Right */}
                <div className="absolute top-4 right-4 bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-full text-xs font-bold text-brand-950 shadow-lg flex items-center space-x-1.5 border border-white/80">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Verified Chemist</span>
                </div>

                {/* Bottom Overlay on Image: Live Match Announcement */}
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white">
                  <div>
                    <div className="text-[11px] font-semibold text-emerald-300 uppercase tracking-wider">
                      Order ready for pickup
                    </div>
                    <div className="text-sm sm:text-base font-bold text-white flex items-center gap-1.5">
                      Apex Chemist &amp; HealthFirst
                      <svg
                        className="w-4 h-4 text-emerald-400 inline"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          clipRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                          fillRule="evenodd"
                        />
                      </svg>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-emerald-200 block uppercase font-medium">
                      Ready time
                    </span>
                    <span className="font-mono text-xs font-extrabold text-white bg-emerald-900/80 px-2 py-1 rounded border border-emerald-400/40">
                      In 12 mins
                    </span>
                  </div>
                </div>
              </div>

              {/* Lower Interactive Dashboard Deck: Live Inventory & Instant Pickup Pass */}
              <div className="p-5 sm:p-6 bg-gradient-to-b from-white to-[#F6FBF8] border-t border-emerald-100">
                {/* Status Header with Mini Radar Ping */}
                <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <div className="relative flex items-center justify-center w-7 h-7 rounded-full bg-emerald-100 text-emerald-800">
                      <span className="w-2 h-2 rounded-full bg-emerald-600" />
                      <span className="absolute inset-0 rounded-full border border-emerald-400 animate-ping opacity-40" />
                    </div>
                    <span className="text-xs font-bold text-slate-900">Example broadcast</span>
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                      Nearby stores pinged
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-500">
                    3 of 3 items matched
                  </div>
                </div>

                {/* Real-time Live Medicine Inventory Tally */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-slate-200/90 shadow-xs">
                    <div className="flex items-center space-x-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span className="text-xs font-semibold text-slate-800">
                        Paracetamol 650mg
                      </span>
                      <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                        Strip of 15
                      </span>
                    </div>
                    <span className="inline-flex items-center text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      ✓ In Stock
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-slate-200/90 shadow-xs">
                    <div className="flex items-center space-x-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span className="text-xs font-semibold text-slate-800">
                        Cetirizine 10mg
                      </span>
                      <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                        10 tabs
                      </span>
                    </div>
                    <span className="inline-flex items-center text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      ✓ In Stock
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-slate-200/90 shadow-xs">
                    <div className="flex items-center space-x-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      <span className="text-xs font-semibold text-slate-800">
                        Amoxicillin 500mg
                      </span>
                      <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                        Strip of 6
                      </span>
                    </div>
                    <span className="inline-flex items-center text-[11px] font-bold text-amber-800 bg-amberAccent-50 border border-amberAccent-200 px-2.5 py-0.5 rounded-full">
                      ✓ Reserved on shelf
                    </span>
                  </div>
                </div>

                {/* High-Trust Digital Pickup Code Floating Stamp */}
                <div className="mt-4 pt-3 border-t border-dashed border-emerald-200 flex items-center justify-between bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 p-3.5 rounded-2xl border border-emerald-200">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] uppercase font-black tracking-wider text-brand-900 block">
                        Instant Pickup Pass
                      </span>
                      <span className="bg-amberAccent-400 text-brand-950 font-extrabold text-[9px] px-1.5 py-0.5 rounded">
                        NO QUEUE
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-600">
                      Show at counter • Valid for 3h
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-lg font-black tracking-widest text-brand-950 bg-white px-3 py-1 rounded-xl border border-emerald-300 shadow-sm">
                      4 7 2 9 1
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Metric Bar Section (4 cards)
 */
function MetricBarSection() {
  const metrics = [
    {
      badge: "Speed",
      ping: true,
      val: "One broadcast",
      title: "All nearby stores at once",
      sub: "No calling store after store — responses come to you",
      bgBlur: "bg-emerald-100/40",
    },
    {
      badge: "Coverage",
      ping: false,
      val: "All in radius",
      title: "Pharmacies pinged at once",
      sub: "Simultaneous real-time ping to all licensed stores",
      bgBlur: "bg-teal-100/40",
    },
    {
      badge: "Pricing Guarantee",
      ping: false,
      val: "None",
      title: "Delivery / online markup",
      sub: "Pay standard printed retail MRP directly at the counter",
      bgBlur: "bg-amberAccent-100/40",
    },
    {
      badge: "Control",
      ping: false,
      val: "By you",
      title: "How pharmacies are picked",
      sub: "You choose the store that fits your route & schedule",
      bgBlur: "bg-emerald-100/40",
    },
  ];

  return (
    <section className="border-y border-emerald-100 bg-gradient-to-b from-white to-emerald-50/40 py-12 dark:border-slate-800 dark:from-slate-950 dark:to-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8 lg:gap-12">
          {metrics.map((m) => (
            <div
              key={m.badge}
              className="group relative flex flex-col justify-between p-6 rounded-3xl bg-white/90 backdrop-blur-md border border-emerald-100 shadow-sm hover:shadow-xl hover:shadow-emerald-500/10 hover:border-emerald-300 transition-all duration-300 transform hover:-translate-y-1 overflow-hidden"
            >
              <div
                className={`absolute top-0 right-0 w-24 h-24 ${m.bgBlur} rounded-full blur-2xl -mr-6 -mt-6 pointer-events-none`}
              />
              <div className="space-y-2 relative z-10">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/60">
                    {m.badge}
                  </span>
                  {m.ping ? (
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                    </span>
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  )}
                </div>
                <div className="text-3xl sm:text-4xl font-black bg-gradient-to-r from-brand-950 to-emerald-800 bg-clip-text text-transparent font-editorial tracking-tight pt-1">
                  {m.val}
                </div>
                <div className="text-xs font-bold text-slate-800 tracking-tight">{m.title}</div>
              </div>
              <p className="text-xs text-slate-500 mt-4 pt-3 border-t border-slate-100/80 leading-relaxed relative z-10">
                {m.sub}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * How It Works Section (3-Step Process)
 */
function HowItWorksSection() {
  const steps = [
    {
      num: "STEP 01",
      title: "Post your list",
      desc: "Add medicines with quantity, choose a radius and a pickup deadline. Every verified pharmacy around you is notified at the same time.",
      tag: "Instant list broadcasting",
      icon: (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
      ),
    },
    {
      num: "STEP 02",
      title: "Watch responses live",
      desc: "Pharmacies tick yes/no per item. The best match rises to the top by fulfillment, distance, and reliability — as it happens in real time.",
      tag: "Physical shelf checked by pharmacists",
      icon: (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            d="M13 10V3L4 14h7v7l9-11h-7z"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        </svg>
      ),
    },
    {
      num: "STEP 03",
      title: "Reserve and walk in",
      desc: "Confirm a store, get a pickup code, and visit once. The store packs while you are on your way, skip lines, check physical batch, and pay at desk.",
      tag: "Encrypted 5-digit counter PIN",
      icon: (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        </svg>
      ),
    },
  ];

  return (
    <section className="py-20 lg:py-28 bg-sage-50 relative dark:bg-slate-950" id="how-it-works">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="max-w-2xl mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100/80 border border-emerald-200 text-xs font-bold tracking-widest text-emerald-900 uppercase mb-3">
            Simple 3-Step Process
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-editorial text-brand-950 tracking-tight mb-4 dark:text-white">
            One broadcast. Many confirmations. One short trip.
          </h2>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed dark:text-slate-300">
            Find your medicines at the nearest pharmacy in real time. Designed around the way neighbourhood pharmacies actually work — call once, check shelf, hand over the package.
          </p>
        </div>

        {/* 3-Step Grid Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((step) => (
            <div
              key={step.num}
              className="relative bg-white/95 rounded-3xl p-8 border border-emerald-200/80 shadow-md hover:shadow-2xl hover:shadow-emerald-500/15 hover:border-emerald-400 transition-all duration-300 flex flex-col justify-between group overflow-hidden"
            >
              <div className="absolute -top-12 -right-12 w-32 h-32 bg-emerald-100/50 rounded-full blur-2xl group-hover:bg-emerald-200/50 transition-colors pointer-events-none" />
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-8">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-50 via-teal-50 to-emerald-100 border border-emerald-200/80 flex items-center justify-center text-brand-900 group-hover:bg-brand-900 group-hover:text-emerald-300 transition-colors shadow-sm ring-4 ring-emerald-50">
                    {step.icon}
                  </div>
                  <span className="font-mono text-sm font-extrabold px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 tracking-wider group-hover:bg-brand-900 group-hover:text-white transition-colors">
                    {step.num}
                  </span>
                </div>
                <h3 className="text-2xl font-bold text-brand-950 mb-3 tracking-tight">
                  {step.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
              <div className="mt-8 pt-4 border-t border-slate-100 relative z-10">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200/80 text-xs font-bold text-brand-800 shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{step.tag}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Why PharmaLink Section
 */
function WhyPharmaLinkSection() {
  const cards = [
    {
      gradient: "from-emerald-400 to-teal-400",
      badge: "One-trip goal",
      title: "Built for urgent moments",
      desc: "A child has a fever at 9 pm. Calling five pharmacies to hear 'out of stock' five times is not a workflow — PharmaLink turns that into one broadcast and one trip.",
      icon: (
        <svg className="w-6 h-6 text-brand-800" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      ),
    },
    {
      gradient: "from-teal-400 to-emerald-500",
      badge: "Floor timestamped",
      title: "Pharmacy-controlled stock",
      desc: "We don't guess or scrape digital estimates. Every availability is ticked by the registered pharmacist on the floor, time-stamped, and verified.",
      icon: (
        <svg className="w-6 h-6 text-brand-800" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        </svg>
      ),
    },
    {
      gradient: "from-emerald-500 to-teal-400",
      badge: "Hyperlocal Radius",
      title: "Local by design",
      desc: "Pilot scoped to real neighbourhood circles, not a fake nationwide warehouse illusion. Reliability scores reward stores that show up consistently.",
      icon: (
        <svg className="w-6 h-6 text-brand-800" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        </svg>
      ),
    },
  ];

  return (
    <section className="py-20 bg-white border-t border-slate-200/70 dark:bg-slate-900 dark:border-slate-800" id="why-local">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-14">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100/80 border border-emerald-200 text-xs font-bold tracking-widest text-emerald-900 uppercase mb-3">
            Why PharmaLink
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-editorial text-brand-950 tracking-tight mb-3 dark:text-white">
            Designed for a single neighbourhood, not a continent.
          </h2>
          <p className="text-slate-600 text-sm sm:text-base">
            We reject the multi-day delivery warehouse model when someone is ill. Local health belongs in the neighbourhood.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {cards.map((c) => (
            <div
              key={c.title}
              className="p-8 rounded-3xl bg-gradient-to-b from-slate-50 via-white to-emerald-50/30 border border-emerald-200/80 hover:border-emerald-400 transition duration-300 shadow-sm hover:shadow-xl hover:shadow-emerald-500/10 flex flex-col justify-between relative overflow-hidden group"
            >
              <div className={`absolute top-0 left-0 h-1 w-full bg-gradient-to-r ${c.gradient}`} />
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-emerald-200 flex items-center justify-center text-brand-900 shadow-sm ring-4 ring-emerald-100/60 group-hover:scale-105 transition-transform">
                    {c.icon}
                  </div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-100/70 border border-emerald-200 px-2.5 py-1 rounded-full">
                    {c.badge}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-brand-950 mb-2.5">{c.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{c.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Choose Role Section (Patients, Pharmacy, Admin)
 */
function ChooseRoleSection() {
  return (
    <section className="py-20 lg:py-24 bg-sage-50 border-t border-slate-200/80 dark:bg-slate-950 dark:border-slate-800" id="roles">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100/80 border border-emerald-200 text-xs font-bold tracking-widest text-emerald-900 uppercase mb-3">
            Choose your role
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-editorial text-brand-950 tracking-tight mb-3 dark:text-white">
            Three ways to use PharmaLink.
          </h2>
          <p className="text-slate-600 text-sm sm:text-base">
            Every account is a single sign-in — pick the role that fits you. You can be both a patient and a pharmacy owner with the same phone number.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Patient Card */}
          <div className="bg-white rounded-3xl p-8 border border-emerald-200 hover:border-emerald-400 hover:shadow-2xl hover:shadow-emerald-500/10 transition-all duration-300 flex flex-col justify-between shadow-sm group transform hover:-translate-y-1 relative overflow-hidden">
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-brand-800 shadow-xs ring-4 ring-emerald-50 group-hover:bg-brand-900 group-hover:text-emerald-300 transition-colors">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                    />
                  </svg>
                </div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                  For Patients
                </span>
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-2.5">I need medicines</h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Search, broadcast a list to nearby stores, watch availability come back live, and reserve your express pickup.
              </p>
            </div>
            <div className="pt-4 border-t border-slate-100 relative z-10">
              <Link
                className="inline-flex items-center justify-between w-full px-4 py-3 rounded-2xl bg-emerald-50/80 hover:bg-emerald-100/80 text-sm font-bold text-brand-900 transition-colors group"
                href="/login?role=patient"
              >
                <span>Get started as a patient</span>
                <svg
                  className="w-4 h-4 ml-1 group-hover:translate-x-1.5 transition-transform text-emerald-700"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M9 5l7 7-7 7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                  />
                </svg>
              </Link>
            </div>
          </div>

          {/* Pharmacy Card (Featured) */}
          <div
            className="bg-white rounded-3xl p-8 border-2 border-emerald-500 ring-4 ring-emerald-100 hover:border-emerald-600 transition-all duration-300 flex flex-col justify-between shadow-xl shadow-emerald-900/10 relative overflow-hidden group transform hover:-translate-y-1"
            id="for-pharmacies"
          >
            <div className="absolute -top-3 right-5 bg-gradient-to-r from-amberAccent-500 to-amberAccent-600 text-brand-950 text-[10px] font-extrabold uppercase tracking-widest px-3.5 py-1 rounded-full shadow-md z-20">
              Chemist Partner
            </div>
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="w-14 h-14 rounded-2xl bg-brand-900 border border-emerald-700 flex items-center justify-center text-emerald-300 shadow-md ring-4 ring-emerald-100">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                    />
                  </svg>
                </div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full border border-emerald-200">
                  Featured Store
                </span>
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-2.5">I run a pharmacy</h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Answer patient broadcasts item-by-item with zero paperwork. Confirm stock once, and it stays reserved until the patient arrives at your counter.
              </p>
            </div>
            <div className="pt-4 border-t border-emerald-100 relative z-10">
              <Link
                className="inline-flex items-center justify-between w-full px-4 py-3 rounded-2xl bg-brand-950 hover:bg-brand-900 text-white text-sm font-bold shadow-md shadow-brand-950/20 transition-all group"
                href="/login?role=pharmacy"
              >
                <span>Get started as a pharmacy</span>
                <svg
                  className="w-4 h-4 ml-1 group-hover:translate-x-1.5 transition-transform text-emerald-300"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M9 5l7 7-7 7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                  />
                </svg>
              </Link>
            </div>
          </div>

          {/* Admin Card */}
          <div className="bg-white rounded-3xl p-8 border border-emerald-200 hover:border-emerald-400 hover:shadow-2xl hover:shadow-emerald-500/10 transition-all duration-300 flex flex-col justify-between shadow-sm group transform hover:-translate-y-1 relative overflow-hidden">
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-brand-800 shadow-xs ring-4 ring-emerald-50 group-hover:bg-brand-900 group-hover:text-emerald-300 transition-colors">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                    />
                  </svg>
                </div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                  Verifiers
                </span>
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-2.5">I&apos;m an admin / verifier</h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Review pharmacy licenses, approve physical drug store registrations, and watch network health pharmacy-by-pharmacy.
              </p>
            </div>
            <div className="pt-4 border-t border-slate-100 relative z-10">
              <Link
                className="inline-flex items-center justify-between w-full px-4 py-3 rounded-2xl bg-emerald-50/80 hover:bg-emerald-100/80 text-sm font-bold text-brand-900 transition-colors group"
                href="/login?role=admin"
              >
                <span>Admin sign-in</span>
                <svg
                  className="w-4 h-4 ml-1 group-hover:translate-x-1.5 transition-transform text-emerald-700"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M9 5l7 7-7 7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                  />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Pre-Footer Banner
 */
function PreFooterBanner() {
  return (
    <section className="py-16 sm:py-24 bg-gradient-to-br from-brand-950 via-[#063F30] to-emerald-950 text-white relative overflow-hidden">
      {/* Ambient Glow Decor */}
      <div className="absolute -right-20 -bottom-20 w-96 h-96 bg-emerald-500/20 rounded-full filter blur-[100px] pointer-events-none" />
      <div className="absolute -left-20 -top-20 w-96 h-96 bg-teal-400/15 rounded-full filter blur-[100px] pointer-events-none" />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-editorial tracking-tight text-white mb-5">
          Find your medicines before you leave home.
        </h2>
        <p className="text-emerald-100 text-base sm:text-lg max-w-2xl mx-auto font-normal mb-8 leading-relaxed">
          A pilot for one neighbourhood. Five to ten verified pharmacies. One short trip when you need it most.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 bg-white text-brand-950 hover:bg-emerald-50 font-bold px-8 py-3.5 rounded-full shadow-xl shadow-brand-950/40 transition group border border-emerald-200"
            href="/login"
          >
            <span>Sign in to PharmaLink</span>
            <svg
              className="w-4 h-4 text-brand-900 group-hover:translate-x-1 transition-transform"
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
            className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3.5 rounded-full border border-emerald-500/40 text-emerald-100 hover:bg-emerald-900/60 font-semibold text-sm transition backdrop-blur-sm"
            href="/login?role=pharmacy"
          >
            Register your medical store
          </Link>
        </div>
      </div>
    </section>
  );
}

/**
 * Main Footer
 */
function MainFooter() {
  return (
    <footer className="bg-white border-t border-slate-200 py-16 text-slate-600 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-10 pb-12 border-b border-slate-100">
          {/* Col 1: Brand Info */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-brand-900 flex items-center justify-center text-white shadow-sm">
                <svg
                  className="w-4 h-4 text-emerald-400"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  viewBox="0 0 24 24"
                >
                  <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
                </svg>
              </div>
              <span className="text-xl font-bold tracking-tight text-brand-950">PharmaLink</span>
            </div>
            <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
              Real-time local medicine availability, built around the way neighbourhood pharmacies actually work.
            </p>
            <div className="pt-2 flex items-center space-x-3 text-xs text-slate-600">
              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200">
                Pilot Phase 1
              </span>
              <span>•</span>
              <span>No delivery markups</span>
              <span>•</span>
              <span>Zero online payments</span>
            </div>
          </div>

          {/* Col 2: Product */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-4">
              Product
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-500">
              <li>
                <Link className="hover:text-brand-900 transition" href="/login?role=patient">
                  Find my medicines
                </Link>
              </li>
              <li>
                <Link className="hover:text-brand-900 transition" href="/login?role=pharmacy">
                  For pharmacies
                </Link>
              </li>
              <li>
                <Link className="hover:text-brand-900 transition" href="/login?role=admin">
                  For admins
                </Link>
              </li>
              <li>
                <a className="hover:text-brand-900 transition" href="#search-medicine">
                  Broadcast status
                </a>
              </li>
            </ul>
          </div>

          {/* Col 3: Pilot */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-4">Pilot</h4>
            <ul className="space-y-2.5 text-xs text-slate-500">
              <li>
                <a className="hover:text-brand-900 transition" href="#how-it-works">
                  How it works
                </a>
              </li>
              <li>
                <a className="hover:text-brand-900 transition" href="#search-medicine">
                  Coverage area
                </a>
              </li>
              <li>
                <a className="hover:text-brand-900 transition" href="#why-local">
                  Store verification
                </a>
              </li>
              <li>
                <a className="hover:text-brand-900 transition" href="#roles">
                  Roles &amp; Access
                </a>
              </li>
            </ul>
          </div>

          {/* Col 4: Project */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-4">
              Project
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-500">
              <li>
                <span className="hover:text-brand-900 transition cursor-default">About</span>
              </li>
              <li>
                <span className="hover:text-brand-900 transition cursor-default">Privacy policy</span>
              </li>
              <li>
                <span className="hover:text-brand-900 transition cursor-default">Drug store compliance</span>
              </li>
              <li>
                <span className="hover:text-brand-900 transition cursor-default">Contact team</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-600 gap-4">
          <div>© 2026 PharmaLink. Pilot for one neighbourhood.</div>
          <div className="font-mono text-[11px] text-slate-500 bg-slate-50 px-2.5 py-1 rounded border border-slate-200">
            v1 • reserve &amp; pickup, no delivery, no online payment
          </div>
        </div>
      </div>
    </footer>
  );
}
