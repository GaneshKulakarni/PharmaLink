import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { connectDb, disconnectDb } from "@/lib/db";
import { User } from "@/models/User";
import { Pharmacy } from "@/models/Pharmacy";
import { Medicine } from "@/models/Medicine";
import { VIRTUAL_PHARMACIES } from "@/lib/virtual-city";

/**
 * Virtual City Demo Seed — seeds 14 verified medical stores inside a 5 km
 * radius around the virtual city center (all marked `isSimulated: true` so
 * they auto-respond realistically during prototype testing).
 *
 * Also seeds a demo patient and admin user with email + phone.
 * Idempotent: safe to re-run anytime.
 *
 * Run: npm run db:seed:demo
 */

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

async function upsertDemoUsers(): Promise<void> {
  const users = [
    {
      email: "patient.demo@pharmalink.local",
      phone: "9999900000",
      name: "Aarav Sharma",
      role: "patient" as const,
    },
    ...VIRTUAL_PHARMACIES.map((p) => ({
      email: p.ownerEmail,
      phone: p.ownerPhone,
      name: p.ownerName,
      role: "pharmacy" as const,
    })),
    {
      email: "admin.demo@pharmalink.local",
      phone: "9999900099",
      name: "Network Admin",
      role: "admin" as const,
    },
  ];

  for (const user of users) {
    const existing = await User.findOne({
      $or: [{ phone: user.phone }, { email: user.email }],
    });
    if (existing) {
      if (!existing.email) existing.email = user.email;
      if (!existing.phone) existing.phone = user.phone;
      existing.name = user.name;
      existing.role = user.role;
      await existing.save();
    } else {
      await User.create({
        email: user.email,
        phone: user.phone,
        name: user.name,
        role: user.role,
        emailVerifiedAt: new Date(),
      });
    }
  }
}

async function upsertPharmacies(): Promise<void> {
  const allMedicines = await Medicine.find({}).lean();

  for (const spec of VIRTUAL_PHARMACIES) {
    const user = await User.findOne({
      $or: [{ email: spec.ownerEmail }, { phone: spec.ownerPhone }],
    }).lean();
    if (!user) {
      console.warn(`  skipped ${spec.storeName}: owner user not found`);
      continue;
    }

    const inventory = allMedicines.map((med) => {
      const key = `${med.genericName}|${med.strength}`;
      if (spec.outOfStock.includes(key)) {
        return { medicineId: med._id, inStock: false, lastUpdated: new Date() };
      }
      if (spec.stockProfile === "full") {
        return { medicineId: med._id, inStock: true, lastUpdated: new Date() };
      }
      const bucket = stableHash(`${spec.code}:${med._id.toString()}`) % 10;
      const inStock =
        spec.stockProfile === "high"
          ? bucket < 8
          : spec.stockProfile === "medium"
            ? bucket < 6
            : bucket < 4;
      return { medicineId: med._id, inStock, lastUpdated: new Date() };
    });

    const existing = await Pharmacy.findOne({ userId: user._id });
    const payload = {
      userId: user._id,
      storeName: spec.storeName,
      address: spec.address,
      location: { type: "Point" as const, coordinates: [spec.lng, spec.lat] as [number, number] },
      operatingHours: { open: spec.open, close: spec.close },
      inventory,
      reliabilityScore: spec.reliabilityScore,
      confirmationAccuracy: spec.confirmationAccuracy,
      averageResponseSeconds: spec.averageResponseSeconds,
      isVerified: true,
      isSimulated: true,
      verification: {
        status: "verified" as const,
        drugLicenseNumber: spec.licenseNumber,
        drugLicenseExpiry: new Date("2028-12-31"),
        pharmacistName: spec.pharmacistName,
        pharmacistRegistrationNumber: spec.pharmacistReg,
        storePhotoUrls: [],
        accountIdentityStatus: "verified" as const,
      },
    };

    if (existing) {
      Object.assign(existing, payload);
      await existing.save();
      console.log(`  updated: ${spec.code} ${spec.storeName} (${spec.distanceKm} km)`);
    } else {
      await Pharmacy.create({ ...payload, totalOrders: 0 });
      console.log(`  created: ${spec.code} ${spec.storeName} (${spec.distanceKm} km)`);
    }
  }
}

async function seedDemo(): Promise<void> {
  await connectDb();
  console.log("Seeding virtual city users…");
  await upsertDemoUsers();
  console.log("Seeding 14 virtual city pharmacies (5 km radius)…");
  await upsertPharmacies();

  const [users, pharmacies, simulated, medicines] = await Promise.all([
    User.countDocuments(),
    Pharmacy.countDocuments(),
    Pharmacy.countDocuments({ isSimulated: true }),
    Medicine.countDocuments(),
  ]);
  console.log(
    `Virtual city seed complete: ${users} users, ${pharmacies} pharmacies (${simulated} simulated), ${medicines} medicines.`
  );
  await disconnectDb();
}

seedDemo()
  .catch((error) => {
    console.error("Demo seed failed:", error);
    process.exitCode = 1;
  })
  .finally(() => disconnectDb());
