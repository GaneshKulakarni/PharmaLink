import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import { connectDb, disconnectDb } from "@/lib/db";
import { Medicine, type ScheduleClass } from "@/models/Medicine";

/**
 * Medicine master catalog seed (PRD Phase 1).
 *
 * Idempotent: upserts by (genericName, strength) — safe to re-run any time.
 * Brand names are stored lowercased and deduplicated by the model's setter;
 * the autocomplete endpoint later searches across both generic and brand
 * names so "dolo 650" resolves to the same canonical medicine as
 * "paracetamol 650mg" (PRD §5 #10).
 *
 * The `requiresRx` flag gates the prescription-upload requirement in the
 * request wizard (PRD §6). Schedule classes follow Indian drug scheduling
 * as an illustrative reference; this is product data, not a legal
 * certification (see PRD §6 note).
 *
 * Run: npm run db:seed
 */

interface SeedMedicine {
  genericName: string;
  brandNames: string[];
  strength: string;
  scheduleClass: ScheduleClass;
  requiresRx: boolean;
}

const MEDICINES: SeedMedicine[] = [
  // --- Analgesics / antipyretics ---
  {
    genericName: "Paracetamol",
    brandNames: ["Dolo 650", "Calpol 650", "Tylenol"],
    strength: "650mg",
    scheduleClass: "OTC",
    requiresRx: false,
  },
  {
    genericName: "Paracetamol",
    brandNames: ["Calpol 500", "Dolo 500"],
    strength: "500mg",
    scheduleClass: "OTC",
    requiresRx: false,
  },
  {
    genericName: "Paracetamol Syrup",
    brandNames: ["Calpol Syrup", "Fevastin Syrup"],
    strength: "250mg/5ml",
    scheduleClass: "OTC",
    requiresRx: false,
  },
  {
    genericName: "Ibuprofen",
    brandNames: ["Brufen 400", "Ibugesic Plus"],
    strength: "400mg",
    scheduleClass: "OTC",
    requiresRx: false,
  },
  {
    genericName: "Diclofenac",
    brandNames: ["Voveran 50", "Diclomol"],
    strength: "50mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Tramadol",
    brandNames: ["Ultram", "Tralong"],
    strength: "50mg",
    scheduleClass: "H1",
    requiresRx: true,
  },

  // --- Antihistamines ---
  {
    genericName: "Cetirizine",
    brandNames: ["Alerid", "Zyrtec", "Cetzine"],
    strength: "10mg",
    scheduleClass: "OTC",
    requiresRx: false,
  },
  {
    genericName: "Levocetirizine",
    brandNames: ["Levocet", "Xyzal"],
    strength: "5mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Chlorpheniramine",
    brandNames: ["Avil 25", "CPM"],
    strength: "4mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Diphenhydramine",
    brandNames: ["Benadryl"],
    strength: "25mg",
    scheduleClass: "H",
    requiresRx: true,
  },

  // --- GI tract ---
  {
    genericName: "Oral Rehydration Salts",
    brandNames: ["Electral", "Pedialyte", "Rapidral"],
    strength: "21g sachet",
    scheduleClass: "OTC",
    requiresRx: false,
  },
  {
    genericName: "Pantoprazole",
    brandNames: ["Pan 40", "Pantocid"],
    strength: "40mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Omeprazole",
    brandNames: ["Omez", "Lozec"],
    strength: "20mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Domperidone",
    brandNames: ["Domstal", "Vomistop"],
    strength: "10mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Ondansetron",
    brandNames: ["Emeset", "Vomikind"],
    strength: "4mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Ranitidine",
    brandNames: ["Acitak", "Zinetac"],
    strength: "150mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Loperamide",
    brandNames: ["Imodium", "Lopamide"],
    strength: "2mg",
    scheduleClass: "OTC",
    requiresRx: false,
  },
  {
    genericName: "Antacid Suspension",
    brandNames: ["Digene", "Gelusil", "Eno"],
    strength: "170ml",
    scheduleClass: "OTC",
    requiresRx: false,
  },

  // --- Antibiotics (Schedule H — always Rx-gated) ---
  {
    genericName: "Amoxicillin",
    brandNames: ["Mox 500", "Amoxil"],
    strength: "500mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Amoxicillin + Clavulanic Acid",
    brandNames: ["Augmentin 625", "Moxikind-CV"],
    strength: "625mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Azithromycin",
    brandNames: ["Azithral 500", "Zithromax"],
    strength: "500mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Cefixime",
    brandNames: ["Taxim-O", "Cefakind"],
    strength: "200mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Metronidazole",
    brandNames: ["Flagyl", "Metrogyl"],
    strength: "400mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Doxycycline",
    brandNames: ["Doxypal", "Doxy 100"],
    strength: "100mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Ciprofloxacin",
    brandNames: ["Cifran", "Ciplox"],
    strength: "500mg",
    scheduleClass: "H",
    requiresRx: true,
  },

  // --- Chronic / cardiovascular ---
  {
    genericName: "Amlodipine",
    brandNames: ["Amlong", "Amlodac"],
    strength: "5mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Metformin",
    brandNames: ["Glycomet 500", "Glucophage"],
    strength: "500mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Atorvastatin",
    brandNames: ["Atorva", "Lipitor"],
    strength: "10mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Losartan",
    brandNames: ["Losar", "Losakind"],
    strength: "50mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Telmisartan",
    brandNames: ["Telma", "Telsar"],
    strength: "40mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Glimepiride",
    brandNames: ["Amaryl", "Glimestar"],
    strength: "1mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Insulin (Human Mixtard)",
    brandNames: ["Huminsulin 30/70", "Mixtard"],
    strength: "40IU/ml",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Montelukast + Levocetirizine",
    brandNames: ["Montair LC", "Monticope"],
    strength: "10mg + 5mg",
    scheduleClass: "H",
    requiresRx: true,
  },
  {
    genericName: "Salbutamol Inhaler",
    brandNames: ["Asthalin", "Salamol"],
    strength: "100mcg/puff",
    scheduleClass: "H",
    requiresRx: true,
  },

  // --- Supplements / OTC comfort ---
  {
    genericName: "Vitamin D3",
    brandNames: ["Uprise-D3", "Dvault"],
    strength: "60K IU",
    scheduleClass: "OTC",
    requiresRx: false,
  },
  {
    genericName: "Multivitamin + Minerals",
    brandNames: ["Supradyn", "Surbex-Z", "Becosules"],
    strength: "tablet",
    scheduleClass: "OTC",
    requiresRx: false,
  },
  {
    genericName: "Iron + Folic Acid",
    brandNames: ["Aurofer", "Ferro-X", "Febol"],
    strength: "100mg + 1.5mg",
    scheduleClass: "OTC",
    requiresRx: false,
  },
  {
    genericName: "Calcium + Vitamin D3",
    brandNames: ["Shelcal", "Calcirol"],
    strength: "500mg + 250IU",
    scheduleClass: "OTC",
    requiresRx: false,
  },
  {
    genericName: "Zinc Supplement",
    brandNames: ["Zincovit", "Zincofer"],
    strength: "20mg",
    scheduleClass: "OTC",
    requiresRx: false,
  },
  {
    genericName: "Povidone Iodine Ointment",
    brandNames: ["Betadine", "Wokadine"],
    strength: "5% w/w",
    scheduleClass: "OTC",
    requiresRx: false,
  },
  {
    genericName: "Antibiotic Ointment",
    brandNames: ["Neosporin", "Bactroban"],
    strength: "5g",
    scheduleClass: "OTC",
    requiresRx: false,
  },
];

async function seed(): Promise<void> {
  await connectDb();

  let upserted = 0;
  let skipped = 0;

  for (const medicine of MEDICINES) {
    const key = { genericName: medicine.genericName, strength: medicine.strength };
    const result = await Medicine.updateOne(
      key,
      {
        $setOnInsert: {
          ...key,
          brandNames: medicine.brandNames,
          scheduleClass: medicine.scheduleClass,
          requiresRx: medicine.requiresRx,
        },
      },
      { upsert: true }
    );

    // New brands for an existing record (separate op — MongoDB forbids
    // $setOnInsert and $addToSet touching the same path in one update).
    await Medicine.updateOne(key, {
      $addToSet: { brandNames: { $each: medicine.brandNames } },
    });

    if (result.upsertedCount > 0) upserted += 1;
    else skipped += 1;
  }

  const total = await Medicine.countDocuments();
  console.log(`Medicine seed complete: ${upserted} inserted, ${skipped} already present, ${total} total in collection.`);
}

seed()
  .catch((error) => {
    console.error("Medicine seed failed:", error);
    process.exitCode = 1;
  })
  .finally(() => disconnectDb());
