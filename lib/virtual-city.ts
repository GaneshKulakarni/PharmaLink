/**
 * Virtual Test City (5 km radius) — single source of truth for the prototype
 * map and simulated pharmacy network.
 *
 * Coordinates are anchored at Kukatpally (17.4947, 78.4014) so all existing
 * MongoDB 2dsphere queries, haversine distances, and Leaflet fallbacks stay
 * 100% consistent. Every store in this file is marked `isSimulated: true` in
 * MongoDB so the auto-responder only ever answers for prototype stores.
 */

export const VIRTUAL_CITY_NAME = "PharmaLink Virtual City";
export const VIRTUAL_CITY_CENTER = { lat: 17.4947, lng: 78.4014 } as const;
export const VIRTUAL_CITY_RADIUS_KM = 5 as const;

export interface VirtualCityDistrict {
  id: string;
  label: string;
  xKm: number; // east (+) / west (-) from center
  yKm: number; // north (+) / south (-) from center
  lat: number;
  lng: number;
}

export interface VirtualPharmacySpec {
  code: string;
  ownerEmail: string;
  ownerPhone: string;
  ownerName: string;
  storeName: string;
  district: string;
  address: string;
  distanceKm: number; // distance from VIRTUAL_CITY_CENTER (<= 5 km)
  bearingDeg: number; // 0 = N, 90 = E, 180 = S, 270 = W
  xKm: number;
  yKm: number;
  lat: number;
  lng: number;
  open: string;
  close: string;
  is24x7: boolean;
  licenseNumber: string;
  pharmacistName: string;
  pharmacistReg: string;
  reliabilityScore: number;
  confirmationAccuracy: number;
  averageResponseSeconds: number;
  /** Fraction (0–1) of medicines kept in stock in the seeded inventory */
  stockProfile: "full" | "high" | "medium" | "limited";
  outOfStock: string[];
}

export function offsetKm(
  lat: number,
  lng: number,
  dKm: number,
  bearingDeg: number
): { lat: number; lng: number; xKm: number; yKm: number } {
  const RAD_TO_DEG = 180 / Math.PI;
  const bearing = (bearingDeg * Math.PI) / 180;
  const xKm = dKm * Math.sin(bearing);
  const yKm = dKm * Math.cos(bearing);
  const dLat = (yKm / 6371) * RAD_TO_DEG;
  const dLng = ((xKm / 6371) / Math.cos((lat * Math.PI) / 180)) * RAD_TO_DEG;
  return {
    lat: Math.round((lat + dLat) * 100000) / 100000,
    lng: Math.round((lng + dLng) * 100000) / 100000,
    xKm: Math.round(xKm * 100) / 100,
    yKm: Math.round(yKm * 100) / 100,
  };
}

/** Convert a real lat/lng into local city km coordinates relative to center. */
export function latLngToCityKm(lat: number, lng: number): { xKm: number; yKm: number } {
  const DEG_TO_RAD = Math.PI / 180;
  const yKm = (lat - VIRTUAL_CITY_CENTER.lat) * DEG_TO_RAD * 6371;
  const xKm =
    (lng - VIRTUAL_CITY_CENTER.lng) *
    DEG_TO_RAD *
    6371 *
    Math.cos(VIRTUAL_CITY_CENTER.lat * DEG_TO_RAD);
  return { xKm, yKm };
}

/** Convert local city km coordinates (x east, y north) back to lat/lng. */
export function cityKmToLatLng(xKm: number, yKm: number): { lat: number; lng: number } {
  const RAD_TO_DEG = 180 / Math.PI;
  const lat = VIRTUAL_CITY_CENTER.lat + (yKm / 6371) * RAD_TO_DEG;
  const lng =
    VIRTUAL_CITY_CENTER.lng +
    ((xKm / 6371) / Math.cos((VIRTUAL_CITY_CENTER.lat * Math.PI) / 180)) *
      RAD_TO_DEG;
  return {
    lat: Math.round(lat * 10000) / 10000,
    lng: Math.round(lng * 10000) / 10000,
  };
}

const RAW_DISTRICTS = [
  { id: "center", label: "Central Hub", xKm: 0, yKm: 0 },
  { id: "north", label: "North Enclave", xKm: -0.2, yKm: 2.6 },
  { id: "east", label: "East Corridor", xKm: 2.7, yKm: 0.4 },
  { id: "south", label: "South Market", xKm: 0.4, yKm: -2.7 },
  { id: "west", label: "West Tech Park", xKm: -2.7, yKm: -0.2 },
];

export const VIRTUAL_CITY_DISTRICTS: VirtualCityDistrict[] = RAW_DISTRICTS.map(
  (d) => ({
    ...d,
    ...cityKmToLatLng(d.xKm, d.yKm),
  })
);

type RawSpec = Omit<VirtualPharmacySpec, "xKm" | "yKm" | "lat" | "lng">;

const RAW_PHARMACIES: RawSpec[] = [
  {
    code: "PL-01",
    ownerEmail: "sim.01@pharmalink.local",
    ownerPhone: "9999900001",
    ownerName: "Ramesh Kumar",
    storeName: "Sri Sai Medicals",
    district: "Central Hub",
    address: "Plot 12, Central Avenue, Virtual City",
    distanceKm: 0.7,
    bearingDeg: 22,
    open: "08:00",
    close: "08:00",
    is24x7: true,
    licenseNumber: "DL-VC-220101",
    pharmacistName: "Suresh Kumar",
    pharmacistReg: "PSP-VC-48210",
    reliabilityScore: 98,
    confirmationAccuracy: 99,
    averageResponseSeconds: 45,
    stockProfile: "full",
    outOfStock: [],
  },
  {
    code: "PL-02",
    ownerEmail: "sim.02@pharmalink.local",
    ownerPhone: "9999900002",
    ownerName: "Anil Reddy",
    storeName: "Apollo Care Pharmacy",
    district: "East Corridor",
    address: "Shop 4, Metro Plaza, East Corridor",
    distanceKm: 1.5,
    bearingDeg: 108,
    open: "07:00",
    close: "07:00",
    is24x7: true,
    licenseNumber: "DL-VC-220102",
    pharmacistName: "Kiran Rao",
    pharmacistReg: "PSP-VC-77541",
    reliabilityScore: 96,
    confirmationAccuracy: 97,
    averageResponseSeconds: 70,
    stockProfile: "high",
    outOfStock: ["Amoxicillin|500mg", "Montelukast + Levocetirizine|10mg + 5mg"],
  },
  {
    code: "PL-03",
    ownerEmail: "sim.03@pharmalink.local",
    ownerPhone: "9999900003",
    ownerName: "Farhan Ali",
    storeName: "MedPlus Chemists",
    district: "South Market",
    address: "Block B, South Market Road",
    distanceKm: 2.3,
    bearingDeg: 196,
    open: "08:00",
    close: "02:00",
    is24x7: false,
    licenseNumber: "DL-VC-220103",
    pharmacistName: "Noor Fatima",
    pharmacistReg: "PSP-VC-33422",
    reliabilityScore: 92,
    confirmationAccuracy: 94,
    averageResponseSeconds: 110,
    stockProfile: "medium",
    outOfStock: ["Paracetamol|650mg", "Salbutamol Inhaler|100mcg/puff"],
  },
  {
    code: "PL-04",
    ownerEmail: "sim.04@pharmalink.local",
    ownerPhone: "9999900004",
    ownerName: "Priya Nair",
    storeName: "Wellcare Pharmacy",
    district: "West Tech Park",
    address: "Beside Health Clinic, West Tech Park",
    distanceKm: 1.2,
    bearingDeg: 298,
    open: "08:00",
    close: "08:00",
    is24x7: true,
    licenseNumber: "DL-VC-220104",
    pharmacistName: "Thomas Mathew",
    pharmacistReg: "PSP-VC-99217",
    reliabilityScore: 95,
    confirmationAccuracy: 96,
    averageResponseSeconds: 85,
    stockProfile: "high",
    outOfStock: ["Azithromycin|500mg", "Diclofenac|50mg"],
  },
  {
    code: "PL-05",
    ownerEmail: "sim.05@pharmalink.local",
    ownerPhone: "9999900005",
    ownerName: "Srinivas Rao",
    storeName: "Green Cross Chemist",
    district: "North Enclave",
    address: "North Ring Junction, Sector 3",
    distanceKm: 3.1,
    bearingDeg: 38,
    open: "08:00",
    close: "01:00",
    is24x7: false,
    licenseNumber: "DL-VC-220105",
    pharmacistName: "Ravi Teja",
    pharmacistReg: "PSP-VC-12033",
    reliabilityScore: 93,
    confirmationAccuracy: 95,
    averageResponseSeconds: 130,
    stockProfile: "high",
    outOfStock: ["Metformin|500mg"],
  },
  {
    code: "PL-06",
    ownerEmail: "sim.06@pharmalink.local",
    ownerPhone: "9999900006",
    ownerName: "Divya Menon",
    storeName: "City Medical Stores",
    district: "South Market",
    address: "X-Roads Arcade, South Market",
    distanceKm: 3.8,
    bearingDeg: 158,
    open: "08:00",
    close: "08:00",
    is24x7: true,
    licenseNumber: "DL-VC-220106",
    pharmacistName: "Arjun Pillai",
    pharmacistReg: "PSP-VC-66104",
    reliabilityScore: 90,
    confirmationAccuracy: 92,
    averageResponseSeconds: 145,
    stockProfile: "medium",
    outOfStock: ["Pantoprazole|40mg", "Paracetamol|500mg"],
  },
  {
    code: "PL-07",
    ownerEmail: "sim.07@pharmalink.local",
    ownerPhone: "9999900007",
    ownerName: "Meena Joshi",
    storeName: "Asha 24×7 Medicals",
    district: "Central Hub",
    address: "Gate 2, Civic Circle, Central Hub",
    distanceKm: 0.9,
    bearingDeg: 245,
    open: "00:00",
    close: "00:00",
    is24x7: true,
    licenseNumber: "DL-VC-220107",
    pharmacistName: "Deepak Joshi",
    pharmacistReg: "PSP-VC-50112",
    reliabilityScore: 97,
    confirmationAccuracy: 98,
    averageResponseSeconds: 55,
    stockProfile: "full",
    outOfStock: [],
  },
  {
    code: "PL-08",
    ownerEmail: "sim.08@pharmalink.local",
    ownerPhone: "9999900008",
    ownerName: "Karthik Varma",
    storeName: "Nandi Health Mart",
    district: "North Enclave",
    address: "Lakeview Road, North Enclave",
    distanceKm: 1.9,
    bearingDeg: 344,
    open: "08:00",
    close: "23:30",
    is24x7: false,
    licenseNumber: "DL-VC-220108",
    pharmacistName: "Lavanya Devi",
    pharmacistReg: "PSP-VC-61820",
    reliabilityScore: 91,
    confirmationAccuracy: 93,
    averageResponseSeconds: 95,
    stockProfile: "high",
    outOfStock: ["Ibuprofen|400mg"],
  },
  {
    code: "PL-09",
    ownerEmail: "sim.09@pharmalink.local",
    ownerPhone: "9999900009",
    ownerName: "Siddharth Patel",
    storeName: "Sunrise Medico",
    district: "East Corridor",
    address: "Tower C, East Tech Mile",
    distanceKm: 2.7,
    bearingDeg: 78,
    open: "07:30",
    close: "01:30",
    is24x7: false,
    licenseNumber: "DL-VC-220109",
    pharmacistName: "Hema Latha",
    pharmacistReg: "PSP-VC-72904",
    reliabilityScore: 94,
    confirmationAccuracy: 95,
    averageResponseSeconds: 105,
    stockProfile: "full",
    outOfStock: [],
  },
  {
    code: "PL-10",
    ownerEmail: "sim.10@pharmalink.local",
    ownerPhone: "9999900010",
    ownerName: "Lakshmi Narayana",
    storeName: "Lakshmi Drug House",
    district: "South Market",
    address: "Station Lane, South Market",
    distanceKm: 2.8,
    bearingDeg: 224,
    open: "08:00",
    close: "23:59",
    is24x7: false,
    licenseNumber: "DL-VC-220110",
    pharmacistName: "Venkat Rao",
    pharmacistReg: "PSP-VC-83415",
    reliabilityScore: 88,
    confirmationAccuracy: 90,
    averageResponseSeconds: 160,
    stockProfile: "medium",
    outOfStock: ["Atorvastatin|10mg", "Amlodipine|5mg"],
  },
  {
    code: "PL-11",
    ownerEmail: "sim.11@pharmalink.local",
    ownerPhone: "9999900011",
    ownerName: "Shalini Verma",
    storeName: "Kaveri Pharma Hub",
    district: "West Tech Park",
    address: "Block 7, Innovation Blvd, West",
    distanceKm: 3.6,
    bearingDeg: 274,
    open: "00:00",
    close: "00:00",
    is24x7: true,
    licenseNumber: "DL-VC-220111",
    pharmacistName: "Ajay Verma",
    pharmacistReg: "PSP-VC-94021",
    reliabilityScore: 95,
    confirmationAccuracy: 96,
    averageResponseSeconds: 90,
    stockProfile: "high",
    outOfStock: ["Cetirizine|10mg"],
  },
  {
    code: "PL-12",
    ownerEmail: "sim.12@pharmalink.local",
    ownerPhone: "9999900012",
    ownerName: "Nikhil Shetty",
    storeName: "Starline Pharmacy 24×7",
    district: "East Corridor",
    address: "Ring Road East, Sector 9",
    distanceKm: 4.3,
    bearingDeg: 132,
    open: "00:00",
    close: "00:00",
    is24x7: true,
    licenseNumber: "DL-VC-220112",
    pharmacistName: "Pooja Hegde",
    pharmacistReg: "PSP-VC-15284",
    reliabilityScore: 92,
    confirmationAccuracy: 94,
    averageResponseSeconds: 120,
    stockProfile: "high",
    outOfStock: ["Vitamin D3|60K IU"],
  },
  {
    code: "PL-13",
    ownerEmail: "sim.13@pharmalink.local",
    ownerPhone: "9999900013",
    ownerName: "Harish Kulkarni",
    storeName: "Unity Chemist & Druggist",
    district: "North Enclave",
    address: "Cross 4, Outer North Ring",
    distanceKm: 4.5,
    bearingDeg: 322,
    open: "08:00",
    close: "02:00",
    is24x7: false,
    licenseNumber: "DL-VC-220113",
    pharmacistName: "Swathi Reddy",
    pharmacistReg: "PSP-VC-26890",
    reliabilityScore: 86,
    confirmationAccuracy: 89,
    averageResponseSeconds: 180,
    stockProfile: "limited",
    outOfStock: ["Paracetamol|650mg", "Azithromycin|500mg", "Pantoprazole|40mg"],
  },
  {
    code: "PL-14",
    ownerEmail: "sim.14@pharmalink.local",
    ownerPhone: "9999900014",
    ownerName: "Zoya Khan",
    storeName: "Horizon Wellness Rx",
    district: "East Corridor",
    address: "Garden View Circle, Outer East",
    distanceKm: 4.1,
    bearingDeg: 62,
    open: "08:00",
    close: "08:00",
    is24x7: true,
    licenseNumber: "DL-VC-220114",
    pharmacistName: "Imran Siddiqui",
    pharmacistReg: "PSP-VC-37419",
    reliabilityScore: 94,
    confirmationAccuracy: 96,
    averageResponseSeconds: 115,
    stockProfile: "medium",
    outOfStock: ["Metronidazole|400mg", "Antacid Suspension|170ml"],
  },
];

export const VIRTUAL_PHARMACIES: VirtualPharmacySpec[] = RAW_PHARMACIES.map(
  (spec) => {
    const pos = offsetKm(
      VIRTUAL_CITY_CENTER.lat,
      VIRTUAL_CITY_CENTER.lng,
      spec.distanceKm,
      spec.bearingDeg
    );
    return {
      ...spec,
      ...pos,
    };
  }
);

const COMPASS_LABELS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

const DISTRICT_STREETS: Record<string, string[]> = {
  center: ["Central Avenue", "Civic Circle Road", "Metro Plaza Lane"],
  north: ["North Ring Road", "Lakeview Road", "Enclave Cross Street"],
  east: ["East Corridor Main Road", "Tech Mile Avenue", "Garden View Road"],
  south: ["South Market Road", "Station Lane", "X-Roads Arcade Street"],
  west: ["Innovation Blvd", "West Tech Park Road", "Clinic Avenue"],
};

const DISTRICT_PINCODES: Record<string, string> = {
  center: "500072",
  north: "500085",
  east: "500090",
  south: "500018",
  west: "500081",
};

/**
 * Generate a realistic deterministic dummy street address for any point
 * picked inside the 5 km Virtual City map (used by pharmacy onboarding).
 */
export function describeVirtualCityLocation(lat: number, lng: number): string {
  const { xKm, yKm } = latLngToCityKm(lat, lng);
  const distFromCenter = Math.hypot(xKm, yKm);

  let nearestDistrict = VIRTUAL_CITY_DISTRICTS[0];
  let bestDistrictDist = Infinity;
  for (const d of VIRTUAL_CITY_DISTRICTS) {
    const dist = Math.hypot(xKm - d.xKm, yKm - d.yKm);
    if (dist < bestDistrictDist) {
      bestDistrictDist = dist;
      nearestDistrict = d;
    }
  }

  let nearestLandmark = VIRTUAL_PHARMACIES[0];
  let bestLandmarkDist = Infinity;
  for (const p of VIRTUAL_PHARMACIES) {
    const dist = Math.hypot(xKm - p.xKm, yKm - p.yKm);
    if (dist < bestLandmarkDist) {
      bestLandmarkDist = dist;
      nearestLandmark = p;
    }
  }

  const hash = Math.abs(Math.round(xKm * 100) * 31 + Math.round(yKm * 100) * 17);
  const plotNumber = (hash % 88) + 11;
  const sectorNumber = Math.min(9, Math.max(1, Math.floor(distFromCenter * 1.8) + 1));
  const streets = DISTRICT_STREETS[nearestDistrict.id] ?? DISTRICT_STREETS.center;
  const street = streets[hash % streets.length];
  const pincode = DISTRICT_PINCODES[nearestDistrict.id] ?? "500072";

  const bearingDeg = ((Math.atan2(xKm, yKm) * 180) / Math.PI + 360) % 360;
  const compass = COMPASS_LABELS[Math.round(bearingDeg / 45) % 8];
  const distTag =
    distFromCenter < 0.25
      ? "Hub Center"
      : `${distFromCenter.toFixed(1)} km ${compass}`;

  return `Plot ${plotNumber}, ${street}, Sector ${sectorNumber} (${distTag}), Near ${nearestLandmark.storeName}, ${nearestDistrict.label}, ${VIRTUAL_CITY_NAME} - ${pincode}`;
}
