import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { connectDb, disconnectDb } from "@/lib/db";
import { User } from "@/models/User";
import { Pharmacy } from "@/models/Pharmacy";
import { Medicine } from "@/models/Medicine";

/**
 * Demo data seed for the college pilot (PRD §10 — onboard 5–10 pharmacies
 * in ONE locality instead of pretending to be a nationwide network).
 *
 * Creates:
 *  - demo users: patient(s), pharmacy owners, one admin
 *  - 6 verified pharmacies around Hyderabad (Kukatpally / Ameerpet area)
 *  - per-pharmacy inventory from the medicine master (most common items in
 *    stock, a few deliberately out of stock so responses vary)
 *
 * Idempotent: re-run any time — existing users/pharmacies are left as-is
 * and missing ones are added.
 *
 * Run: npm run db:seed:demo
 */

const DEMO_CENTER = { lat: 17.4947, lng: 78.4014 }; // Kukatpally, Hyderabad

function offsetKm(lat: number, lng: number, dKm: number, bearingDeg: number) {
  const RAD_TO_DEG = 180 / Math.PI;
  const bearing = (bearingDeg * Math.PI) / 180;
  const dLat = ((dKm / 6371) * Math.cos(bearing)) * RAD_TO_DEG;
  const dLng =
    (((dKm / 6371) * Math.sin(bearing)) / Math.cos((lat * Math.PI) / 180)) *
    RAD_TO_DEG;
  return { lat: lat + dLat, lng: lng + dLng };
}

interface DemoPharmacy {
  ownerPhone: string;
  ownerName: string;
  storeName: string;
  address: string;
  bearingDeg: number;
  distanceKm: number;
  open: string;
  close: string;
  licenseNumber: string;
  pharmacistName: string;
  pharmacistReg: string;
  outOfStock: string[]; // genericName+strength keys deliberately unavailable
}

const PHARMACIES: DemoPharmacy[] = [
  {
    ownerPhone: "9999900001",
    ownerName: "Ramesh Kumar",
    storeName: "Sri Sai Medicals",
    address: "Plot 12, KPHB Main Road, Kukatpally, Hyderabad",
    bearingDeg: 20,
    distanceKm: 0.8,
    open: "08:30",
    close: "22:00",
    licenseNumber: "DL-HYD-220114",
    pharmacistName: "Suresh Kumar",
    pharmacistReg: "PSP-TS-48210",
    outOfStock: [],
  },
  {
    ownerPhone: "9999900002",
    ownerName: "Anil Reddy",
    storeName: "Apollo Pharmacy",
    address: "Shop 4, JNTU Metro Station, Kukatpally, Hyderabad",
    bearingDeg: 110,
    distanceKm: 1.6,
    open: "07:00",
    close: "23:00",
    licenseNumber: "DL-HYD-330215",
    pharmacistName: "Kiran Rao",
    pharmacistReg: "PSP-TS-77541",
    outOfStock: ["Amoxicillin|500mg", "Montelukast + Levocetirizine|10mg + 5mg"],
  },
  {
    ownerPhone: "9999900003",
    ownerName: "Farhan Ali",
    storeName: "MedPlus Chemists",
    address: "HMT Hills, Chanda Nagar, Hyderabad",
    bearingDeg: 200,
    distanceKm: 2.4,
    open: "09:00",
    close: "21:30",
    licenseNumber: "DL-HYD-440316",
    pharmacistName: "Noor Fatima",
    pharmacistReg: "PSP-TS-33422",
    outOfStock: ["Paracetamol|650mg", "Salbutamol Inhaler|100mcg/puff"],
  },
  {
    ownerPhone: "9999900004",
    ownerName: "Priya Nair",
    storeName: "Wellcare Pharmacy",
    address: "Beside KIMS Hospital, KPHB Colony, Hyderabad",
    bearingDeg: 300,
    distanceKm: 1.2,
    open: "08:00",
    close: "21:00",
    licenseNumber: "DL-HYD-550417",
    pharmacistName: "Thomas Mathew",
    pharmacistReg: "PSP-TS-99217",
    outOfStock: ["Azithromycin|500mg", "Diclofenac|50mg", "Ibuprofen|400mg"],
  },
  {
    ownerPhone: "9999900005",
    ownerName: "Srinivas Rao",
    storeName: "Green Cross Chemist",
    address: "Moosapet Crossroads, Hyderabad",
    bearingDeg: 40,
    distanceKm: 3.1,
    open: "08:00",
    close: "22:30",
    licenseNumber: "DL-HYD-660518",
    pharmacistName: "Ravi Teja",
    pharmacistReg: "PSP-TS-12033",
    outOfStock: ["Metformin|500mg"],
  },
  {
    ownerPhone: "9999900006",
    ownerName: "Divya Menon",
    storeName: "City Medical Stores",
    address: "Nizampet X Road, Hyderabad",
    bearingDeg: 160,
    distanceKm: 3.8,
    open: "09:00",
    close: "22:00",
    licenseNumber: "DL-HYD-770619",
    pharmacistName: "Arjun Pillai",
    pharmacistReg: "PSP-TS-66104",
    outOfStock: ["Pantoprazole|40mg", "Paracetamol|500mg"],
  },
];

const STOCK_MEDICINE_KEYS = [
  "Paracetamol|650mg",
  "Paracetamol|500mg",
  "Cetirizine|10mg",
  "Ibuprofen|400mg",
  "Diclofenac|50mg",
  "Amoxicillin|500mg",
  "Azithromycin|500mg",
  "Metronidazole|400mg",
  "Pantoprazole|40mg",
  "Metformin|500mg",
  "Amlodipine|5mg",
  "Atorvastatin|10mg",
  "Montelukast + Levocetirizine|10mg + 5mg",
  "Salbutamol Inhaler|100mcg/puff",
  "Vitamin D3|60K IU",
  "Multivitamin + Minerals|tablet",
  "Calcium + Vitamin D3|500mg + 250IU",
  "Oral Rehydration Salts|21g sachet",
  "Antacid Suspension|170ml",
  "Povidone Iodine Ointment|5% w/w",
];

async function upsertDemoUsers(): Promise<void> {
  const users = [
    { phone: "9999900000", name: "Aarav Sharma", role: "patient" },
    ...PHARMACIES.map((p) => ({
      phone: p.ownerPhone,
      name: p.ownerName,
      role: "pharmacy" as const,
    })),
    { phone: "9999900099", name: "Network Admin", role: "admin" as const },
  ];

  for (const user of users) {
    await User.updateOne(
      { phone: user.phone },
      { $setOnInsert: { phone: user.phone, name: user.name, role: user.role } },
      { upsert: true }
    );
  }
}

async function upsertPharmacies(): Promise<void> {
  const medicineCache = new Map<string, string>();
  const getMedicineId = async (key: string): Promise<string | null> => {
    if (medicineCache.has(key)) return medicineCache.get(key)!;
    const [genericName, strength] = key.split("|");
    const medicine = await Medicine.findOne({ genericName, strength }).lean();
    const id = medicine ? medicine._id.toString() : null;
    medicineCache.set(key, id ?? "");
    return id;
  };

  for (const spec of PHARMACIES) {
    const user = await User.findOne({ phone: spec.ownerPhone }).lean();
    if (!user) {
      console.warn(`  skipped ${spec.storeName}: owner user not found`);
      continue;
    }

    const existing = await Pharmacy.findOne({ userId: user._id }).lean();
    if (existing) {
      // Keep the seed idempotent: delete + recreate so a corrected seed
      // (e.g. coordinates) refreshes demo data.
      await Pharmacy.deleteOne({ userId: user._id });
      console.log(`  refreshed: ${spec.storeName}`);
    }

    const point = offsetKm(
      DEMO_CENTER.lat,
      DEMO_CENTER.lng,
      spec.distanceKm,
      spec.bearingDeg
    );

    const inventory: {
      medicineId: string;
      inStock: boolean;
      lastUpdated: Date;
    }[] = [];
    for (const key of STOCK_MEDICINE_KEYS) {
      const medicineId = await getMedicineId(key);
      if (!medicineId) continue;
      inventory.push({
        medicineId,
        inStock: !spec.outOfStock.includes(key),
        lastUpdated: new Date(),
      });
    }

    await Pharmacy.create({
      userId: user._id,
      storeName: spec.storeName,
      address: spec.address,
      location: { type: "Point", coordinates: [point.lng, point.lat] },
      operatingHours: { open: spec.open, close: spec.close },
      inventory,
      reliabilityScore: 94 + (PHARMACIES.indexOf(spec) % 3) * 2,
      confirmationAccuracy: 96,
      averageResponseSeconds: 120 + PHARMACIES.indexOf(spec) * 45,
      totalOrders: 0,
      isVerified: true,
      verification: {
        status: "verified",
        drugLicenseNumber: spec.licenseNumber,
        drugLicenseExpiry: new Date("2028-12-31"),
        pharmacistName: spec.pharmacistName,
        pharmacistRegistrationNumber: spec.pharmacistReg,
        storePhotoUrls: [],
        accountIdentityStatus: "verified",
      },
    });
    console.log(`  created: ${spec.storeName} (${spec.distanceKm} km)`);
  }
}

async function seedDemo(): Promise<void> {
  await connectDb();
  console.log("Seeding demo users…");
  await upsertDemoUsers();
  console.log("Seeding demo pharmacies…");
  await upsertPharmacies();

  const [users, pharmacies, medicines] = await Promise.all([
    User.countDocuments(),
    Pharmacy.countDocuments(),
    Medicine.countDocuments(),
  ]);
  console.log(
    `Demo seed complete: ${users} users, ${pharmacies} pharmacies, ${medicines} medicines in catalog.`
  );
  await disconnectDb();
}

seedDemo()
  .catch((error) => {
    console.error("Demo seed failed:", error);
    process.exitCode = 1;
  })
  .finally(() => disconnectDb());
