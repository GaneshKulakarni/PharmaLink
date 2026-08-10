import type { UserRole } from "@/models/User";
import type { ScheduleClass } from "@/models/Medicine";
import type { RequestStatus } from "@/models/Request";
import type { ResponseStatus } from "@/models/Response";
import type { OrderStatus } from "@/models/Order";

/**
 * Shared domain types mirrored from the Mongoose models. These are the
 * wire contracts for API routes and Server Actions — keep in sync with the
 * model files (models/). Never import mongoose types into client components.
 */

export interface MedicineInput {
  medicineId: string;
  name: string;
  quantity: number;
}

export interface RequestItemDTO extends MedicineInput {
  requiresRx?: boolean;
}

export interface MedicineDTO {
  id: string;
  genericName: string;
  brandNames: string[];
  requiresRx: boolean;
  scheduleClass?: ScheduleClass;
  strength: string;
}

export interface PharmacyDTO {
  id: string;
  storeName: string;
  address: string;
  latitude: number;
  longitude: number;
  operatingHours: { open: string; close: string };
  reliabilityScore: number;
  totalOrders: number;
  isVerified: boolean;
}

export interface ResponseDTO {
  id: string;
  requestId: string;
  pharmacyId: string;
  pharmacyName: string;
  itemsAvailable: { medicineId: string; available: boolean }[];
  fulfillmentPercent: number;
  status: ResponseStatus;
  distanceKm?: number;
  respondedAt: string;
}

export interface RequestDTO {
  id: string;
  patientId: string;
  items: RequestItemDTO[];
  radiusKm: number;
  pickupBy: string;
  latitude: number;
  longitude: number;
  status: RequestStatus;
  prescriptionUrls: string[];
  createdAt: string;
}

export interface OrderDTO {
  id: string;
  requestId: string;
  pharmacyId: string;
  patientId: string;
  pickupCode: string;
  status: OrderStatus;
  createdAt: string;
  fulfilledAt?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
}

export interface ApiError {
  error: string;
  field?: string;
  details?: unknown;
}

export interface ApiSuccess<T = undefined> {
  data: T;
}

export type ApiResponse<T = undefined> = ApiSuccess<T> | ApiError;
