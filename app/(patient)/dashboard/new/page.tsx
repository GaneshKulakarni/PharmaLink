import Link from "next/link";
import { getServerSession } from "next-auth";
import { getAuthOptions } from "@/lib/auth";
import { AppHeader } from "@/components/shared/AppHeader";
import { RequestWizard, type RepeatRequestPreset } from "@/components/request/RequestWizard";
import { SparkIcon } from "@/components/icons";
import { connectDb } from "@/lib/db";
import { Request as MedicineRequest } from "@/models/Request";
import { Medicine } from "@/models/Medicine";

export default async function NewRequestPage({
  searchParams,
}: {
  searchParams?: { repeat?: string };
}) {
  const session = await getServerSession(getAuthOptions());
  let initialRepeat: RepeatRequestPreset | null = null;

  const repeatId = searchParams?.repeat;
  if (
    repeatId &&
    session?.user?.id &&
    /^[0-9a-fA-F]{24}$/.test(repeatId)
  ) {
    await connectDb();
    const past = await MedicineRequest.findById(repeatId).lean();
    if (
      past &&
      (past.patientId.toString() === session.user.id ||
        session.user.role === "admin")
    ) {
      const medIds = past.items.map((i) => i.medicineId);
      const meds = await Medicine.find({ _id: { $in: medIds } }).lean();
      const medById = new Map(meds.map((m) => [m._id.toString(), m]));

      const items = past.items
        .map((i) => {
          const med = medById.get(i.medicineId.toString());
          if (!med) return null;
          return {
            id: med._id.toString(),
            genericName: med.genericName,
            brandNames: med.brandNames,
            strength: med.strength,
            requiresRx: med.requiresRx,
            scheduleClass: med.scheduleClass ?? "OTC",
            quantity: i.quantity,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (items.length > 0) {
        initialRepeat = {
          sourceRequestId: past._id.toString(),
          items,
          radiusKm: past.radiusKm,
          lat: past.location.coordinates[1],
          lng: past.location.coordinates[0],
        };
      }
    }
  }

  return (
    <main className="app-backdrop min-h-screen">
      <AppHeader
        userName={session?.user?.name ?? undefined}
        role={session?.user?.role}
        navItems={[
          { href: "/dashboard", label: "Dashboard" },
          { href: "/dashboard/new", label: "New request" },
        ]}
      />

      <section className="mx-auto max-w-2xl px-5 pt-8 pb-20 sm:px-6">
        <Link
          href="/dashboard"
          className="group inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/80 px-3.5 py-1.5 text-xs font-semibold text-ink-muted backdrop-blur-md transition hover:border-primary/40 hover:text-ink"
        >
          <span aria-hidden="true" className="transition-transform group-hover:-translate-x-0.5">
            ←
          </span>
          Back to dashboard
        </Link>

        <div className="animate-fade-up mt-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest text-primary uppercase">
            <SparkIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {initialRepeat ? "Repeat Request" : "New Broadcast"}
          </span>
          <h1 className="font-editorial mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {initialRepeat ? "Repeat your medicine list" : "Find your medicines"}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">
            One request, every verified pharmacy around you. Confirmed stock is reserved for your pickup — no store-hopping.
          </p>
        </div>

        <div className="mt-8">
          <RequestWizard initialRepeat={initialRepeat} />
        </div>
      </section>
    </main>
  );
}
