"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  VIRTUAL_CITY_CENTER,
  VIRTUAL_CITY_DISTRICTS,
  VIRTUAL_CITY_RADIUS_KM,
  VIRTUAL_PHARMACIES,
  cityKmToLatLng,
  latLngToCityKm,
} from "@/lib/virtual-city";

export interface VirtualMapStore {
  id: string;
  storeName: string;
  address: string;
  lat: number;
  lng: number;
  xKm: number;
  yKm: number;
  open: string;
  close: string;
  is24x7: boolean;
  reliabilityScore: number;
  confirmationAccuracy: number;
  isSimulated: boolean;
}

export interface LiveStoreResponseState {
  pharmacyId: string;
  storeName: string;
  status: string;
  fulfillmentPercent: number;
  distanceKm: number;
  reliabilityScore: number;
  latitude?: number;
  longitude?: number;
}

interface VirtualCityMapProps {
  /** Patient pickup center */
  lat: number;
  lng: number;
  /** Active broadcast radius in km (drawn to scale around the pickup pin) */
  radiusKm: number;
  /** Optional callback for picker mode (click/drag inside the 5 km city) */
  onChange?: (lat: number, lng: number) => void;
  /** Optional live matching responses to visualize status per pharmacy */
  responses?: LiveStoreResponseState[];
  /** Pharmacy id when confirmed — draws a route line to that store */
  confirmedPharmacyId?: string | null;
  /** Disable pin movement (used on the Live Matching screen) */
  readOnly?: boolean;
  /** Compact height variant for Live Matching */
  compact?: boolean;
}

const VIEW_HALF = 260;
const PX_PER_KM = 44; // 5 km radius = 220 px

function distKm(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

const FALLBACK_STORES: VirtualMapStore[] = VIRTUAL_PHARMACIES.map((p) => ({
  id: p.code,
  storeName: p.storeName,
  address: p.address,
  lat: p.lat,
  lng: p.lng,
  xKm: p.xKm,
  yKm: p.yKm,
  open: p.open,
  close: p.close,
  is24x7: p.is24x7,
  reliabilityScore: p.reliabilityScore,
  confirmationAccuracy: p.confirmationAccuracy,
  isSimulated: true,
}));

export function VirtualCityMap({
  lat,
  lng,
  radiusKm,
  onChange,
  responses,
  confirmedPharmacyId,
  readOnly = false,
  compact = false,
}: VirtualCityMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [stores, setStores] = useState<VirtualMapStore[]>(FALLBACK_STORES);
  const [loadedFromDb, setLoadedFromDb] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  // Load real virtual-city pharmacy records from MongoDB
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/virtual-city", { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (!cancelled && res.ok && Array.isArray(body?.data?.stores) && body.data.stores.length > 0) {
          setStores(body.data.stores);
          setLoadedFromDb(true);
        }
      } catch {
        // fallback list keeps the map usable offline
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const pinCity = useMemo(() => latLngToCityKm(lat, lng), [lat, lng]);
  const pinX = pinCity.xKm * PX_PER_KM;
  const pinY = -pinCity.yKm * PX_PER_KM; // SVG y points down; north is -y

  const responseById = useMemo(() => {
    const map = new Map<string, LiveStoreResponseState>();
    if (responses) {
      for (const r of responses) map.set(r.pharmacyId, r);
    }
    return map;
  }, [responses]);

  const enrichedStores = useMemo(() => {
    return stores.map((store) => {
      const distanceFromPin =
        Math.round(distKm(store.xKm, store.yKm, pinCity.xKm, pinCity.yKm) * 10) / 10;
      const inRadius = distanceFromPin <= radiusKm + 0.05;
      const live = responseById.get(store.id);
      return { ...store, distanceFromPin, inRadius, live };
    });
  }, [stores, pinCity.xKm, pinCity.yKm, radiusKm, responseById]);

  const inRangeCount = useMemo(
    () =>
      responses
        ? responses.length
        : enrichedStores.filter((s) => s.inRadius).length,
    [responses, enrichedStores]
  );

  const selectedStore = useMemo(
    () => enrichedStores.find((s) => s.id === selectedId) ?? null,
    [enrichedStores, selectedId]
  );

  const confirmedStore = useMemo(
    () =>
      confirmedPharmacyId
        ? enrichedStores.find((s) => s.id === confirmedPharmacyId) ?? null
        : null,
    [enrichedStores, confirmedPharmacyId]
  );

  const updatePinFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      if (readOnly || !onChange || !svgRef.current) return;
      const svg = svgRef.current;
      const ctm = svg.getScreenCTM();
      if (!ctm) return;

      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const svgPt = pt.matrixTransform(ctm.inverse());

      let xKm = svgPt.x / PX_PER_KM;
      let yKm = -svgPt.y / PX_PER_KM;

      // Clamp cleanly inside the 5 km virtual city boundary
      const d = Math.hypot(xKm, yKm);
      const maxKm = VIRTUAL_CITY_RADIUS_KM - 0.12;
      if (d > maxKm) {
        xKm = (xKm / d) * maxKm;
        yKm = (yKm / d) * maxKm;
      }

      const next = cityKmToLatLng(xKm, yKm);
      onChange(next.lat, next.lng);
    },
    [onChange, readOnly]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (readOnly) return;
    if ((e.target as Element).closest("[data-store-pin='true']")) return;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePinFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || readOnly) return;
    updatePinFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const isLiveMode = Boolean(responses);

  return (
    <div className="space-y-3">
      {/* Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 font-bold text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
            Virtual City · {VIRTUAL_CITY_RADIUS_KM} km
          </span>
          <span className="font-semibold text-ink">
            {inRangeCount} of {stores.length} medical{stores.length === 1 ? "" : "s"}{" "}
            {isLiveMode ? "pinged" : "in range"}
          </span>
          {loadedFromDb ? (
            <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-bold text-success">
              Connected to DB
            </span>
          ) : null}
        </div>
        <span className="font-mono text-[11px] text-ink-muted tabular-nums">
          {readOnly ? "Live radar" : "Click or drag pin"} · {radiusKm} km radius
        </span>
      </div>

      {/* Interactive SVG Map Frame */}
      <div className="relative overflow-hidden rounded-3xl border border-border bg-surface-muted/60 shadow-inner dark:bg-[#05110d]">
        <svg
          ref={svgRef}
          viewBox={`${-VIEW_HALF} ${-VIEW_HALF} ${VIEW_HALF * 2} ${VIEW_HALF * 2}`}
          className={`block w-full select-none ${
            compact ? "max-h-[340px]" : "max-h-[440px]"
          } ${readOnly ? "cursor-default" : dragging ? "cursor-grabbing" : "cursor-crosshair"}`}
          role="img"
          aria-label={`Interactive virtual city map with ${stores.length} medical stores inside a 5 km radius`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <defs>
            <radialGradient id="vc-city-bg" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="rgb(var(--color-primary-rgb))" stopOpacity="0.14" />
              <stop offset="70%" stopColor="rgb(var(--color-surface-rgb))" stopOpacity="0.06" />
              <stop offset="100%" stopColor="rgb(var(--color-primary-rgb))" stopOpacity="0.02" />
            </radialGradient>
            <radialGradient id="vc-radius-fill" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgb(var(--color-primary-rgb))" stopOpacity="0.22" />
              <stop offset="100%" stopColor="rgb(var(--color-primary-rgb))" stopOpacity="0.06" />
            </radialGradient>
            <clipPath id="vc-city-clip">
              <circle cx="0" cy="0" r={VIRTUAL_CITY_RADIUS_KM * PX_PER_KM} />
            </clipPath>
          </defs>

          {/* Outer subtle frame */}
          <rect
            x={-VIEW_HALF}
            y={-VIEW_HALF}
            width={VIEW_HALF * 2}
            height={VIEW_HALF * 2}
            fill="transparent"
          />

          {/* 5 km Circular City Base */}
          <circle
            cx="0"
            cy="0"
            r={VIRTUAL_CITY_RADIUS_KM * PX_PER_KM}
            fill="url(#vc-city-bg)"
            stroke="rgb(var(--color-primary-rgb))"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />

          {/* City Geography (clipped cleanly inside the 5 km boundary) */}
          <g clipPath="url(#vc-city-clip)">
            {/* Subtle parks */}
            <ellipse
              cx="-58"
              cy="-92"
              rx="34"
              ry="20"
              fill="rgb(var(--color-success-rgb))"
              fillOpacity="0.11"
            />
            <ellipse
              cx="94"
              cy="-56"
              rx="26"
              ry="16"
              fill="rgb(var(--color-success-rgb))"
              fillOpacity="0.09"
            />
            <ellipse
              cx="-112"
              cy="64"
              rx="28"
              ry="22"
              fill="rgb(var(--color-success-rgb))"
              fillOpacity="0.1"
            />
            <ellipse
              cx="48"
              cy="128"
              rx="36"
              ry="18"
              fill="rgb(var(--color-success-rgb))"
              fillOpacity="0.09"
            />

            {/* Winding canal / lake contour */}
            <path
              d="M -230 140 Q -120 95 -40 130 T 120 110 T 235 60"
              fill="none"
              stroke="rgb(var(--color-primary-rgb))"
              strokeOpacity="0.14"
              strokeWidth="10"
              strokeLinecap="round"
            />

            {/* Subtle city block grid */}
            {[-176, -132, -88, -44, 0, 44, 88, 132, 176].map((offset) => (
              <g key={offset}>
                <line
                  x1={offset}
                  y1={-220}
                  x2={offset}
                  y2={220}
                  stroke="rgb(var(--color-border-rgb))"
                  strokeOpacity="0.55"
                  strokeWidth="0.6"
                />
                <line
                  x1={-220}
                  y1={offset}
                  x2={220}
                  y2={offset}
                  stroke="rgb(var(--color-border-rgb))"
                  strokeOpacity="0.55"
                  strokeWidth="0.6"
                />
              </g>
            ))}

            {/* Arterial highways & ring roads */}
            <circle
              cx="0"
              cy="0"
              r={1.75 * PX_PER_KM}
              fill="none"
              stroke="rgb(var(--color-ink-muted-rgb))"
              strokeOpacity="0.26"
              strokeWidth="2.4"
            />
            <circle
              cx="0"
              cy="0"
              r={3.5 * PX_PER_KM}
              fill="none"
              stroke="rgb(var(--color-ink-muted-rgb))"
              strokeOpacity="0.24"
              strokeWidth="2.2"
            />
            <line
              x1="-220"
              y1="0"
              x2="220"
              y2="0"
              stroke="rgb(var(--color-ink-muted-rgb))"
              strokeOpacity="0.24"
              strokeWidth="2.2"
            />
            <line
              x1="0"
              y1="-220"
              x2="0"
              y2="220"
              stroke="rgb(var(--color-ink-muted-rgb))"
              strokeOpacity="0.24"
              strokeWidth="2.2"
            />
            <line
              x1="-175"
              y1="-145"
              x2="175"
              y2="145"
              stroke="rgb(var(--color-ink-muted-rgb))"
              strokeOpacity="0.16"
              strokeWidth="1.6"
            />
            <line
              x1="-165"
              y1="155"
              x2="165"
              y2="-155"
              stroke="rgb(var(--color-ink-muted-rgb))"
              strokeOpacity="0.16"
              strokeWidth="1.6"
            />

            {/* Concentric km rings */}
            {[1, 2, 3, 4].map((km) => (
              <g key={km}>
                <circle
                  cx="0"
                  cy="0"
                  r={km * PX_PER_KM}
                  fill="none"
                  stroke="rgb(var(--color-primary-rgb))"
                  strokeOpacity="0.2"
                  strokeDasharray="4 4"
                  strokeWidth="0.9"
                />
                <text
                  x="5"
                  y={-km * PX_PER_KM + 11}
                  fill="rgb(var(--color-ink-muted-rgb))"
                  fontSize="8.5"
                  fontFamily="monospace"
                  opacity="0.8"
                >
                  {km} km
                </text>
              </g>
            ))}

            {/* District Labels */}
            {VIRTUAL_CITY_DISTRICTS.map((d) => (
              <text
                key={d.id}
                x={d.xKm * PX_PER_KM}
                y={-d.yKm * PX_PER_KM + (d.id === "center" ? 20 : 0)}
                textAnchor="middle"
                fill="rgb(var(--color-ink-muted-rgb))"
                fontSize="8"
                fontWeight="700"
                letterSpacing="0.08em"
                opacity="0.6"
              >
                {d.label.toUpperCase()}
              </text>
            ))}

            {/* Active Patient Broadcast Radius Circle */}
            <circle
              cx={pinX}
              cy={pinY}
              r={radiusKm * PX_PER_KM}
              fill="url(#vc-radius-fill)"
              stroke="rgb(var(--color-primary-rgb))"
              strokeWidth="1.5"
              strokeDasharray="6 4"
              strokeOpacity="0.85"
            />

            {/* Subtle Radar Pulse inside Live Mode */}
            {isLiveMode && !confirmedStore ? (
              <circle
                cx={pinX}
                cy={pinY}
                r={Math.min(radiusKm, 5) * PX_PER_KM * 0.55}
                fill="none"
                stroke="rgb(var(--color-primary-rgb))"
                strokeWidth="1.5"
                strokeOpacity="0.45"
                className="animate-pulse"
              />
            ) : null}

            {/* Route Line to Confirmed Store */}
            {confirmedStore ? (
              <line
                x1={pinX}
                y1={pinY}
                x2={confirmedStore.xKm * PX_PER_KM}
                y2={-confirmedStore.yKm * PX_PER_KM}
                stroke="rgb(var(--color-success-rgb))"
                strokeWidth="2.5"
                strokeDasharray="5 4"
                strokeLinecap="round"
              />
            ) : null}
          </g>

          {/* Compass & Outer 5 km label */}
          <text
            x="0"
            y="-232"
            textAnchor="middle"
            fill="rgb(var(--color-ink-muted-rgb))"
            fontSize="9.5"
            fontWeight="700"
            fontFamily="monospace"
          >
            N · 5 km
          </text>
          <text
            x="0"
            y="241"
            textAnchor="middle"
            fill="rgb(var(--color-ink-muted-rgb))"
            fontSize="9"
            fontFamily="monospace"
            opacity="0.7"
          >
            S
          </text>
          <text
            x="236"
            y="3"
            textAnchor="middle"
            fill="rgb(var(--color-ink-muted-rgb))"
            fontSize="9"
            fontFamily="monospace"
            opacity="0.7"
          >
            E
          </text>
          <text
            x="-236"
            y="3"
            textAnchor="middle"
            fill="rgb(var(--color-ink-muted-rgb))"
            fontSize="9"
            fontFamily="monospace"
            opacity="0.7"
          >
            W
          </text>

          {/* Pharmacy Store Pins */}
          {enrichedStores.map((store) => {
            const sx = store.xKm * PX_PER_KM;
            const sy = -store.yKm * PX_PER_KM;
            const isSelected = selectedId === store.id;
            const isConfirmed = confirmedPharmacyId === store.id;

            let fill = "rgb(var(--color-surface-rgb))";
            let stroke = "rgb(var(--color-border-rgb))";
            let glyph = "rgb(var(--color-ink-muted-rgb))";
            let opacity = 0.55;
            let showPulse = false;

            if (store.live) {
              if (isConfirmed || store.live.status === "confirmed") {
                fill = "rgb(var(--color-success-rgb))";
                stroke = "rgb(var(--color-surface-rgb))";
                glyph = "#ffffff";
                opacity = 1;
              } else if (store.live.status === "pending") {
                fill = "rgb(var(--color-warning-rgb))";
                stroke = "rgb(var(--color-surface-rgb))";
                glyph = "#ffffff";
                opacity = 1;
                showPulse = true;
              } else if (store.live.status === "sent" && store.live.fulfillmentPercent === 100) {
                fill = "rgb(var(--color-success-rgb))";
                stroke = "rgb(var(--color-surface-rgb))";
                glyph = "#ffffff";
                opacity = 1;
              } else if (store.live.status === "sent" && store.live.fulfillmentPercent > 0) {
                fill = "rgb(var(--color-accent-rgb))";
                stroke = "rgb(var(--color-surface-rgb))";
                glyph = "#ffffff";
                opacity = 1;
              } else if (store.live.status === "sent") {
                fill = "rgb(var(--color-surface-muted-rgb))";
                stroke = "rgb(var(--color-danger-rgb))";
                glyph = "rgb(var(--color-danger-rgb))";
                opacity = 0.9;
              }
            } else if (store.inRadius) {
              fill = "rgb(var(--color-primary-rgb))";
              stroke = "rgb(var(--color-surface-rgb))";
              glyph = "rgb(var(--color-primary-foreground-rgb))";
              opacity = 1;
            }

            const r = isConfirmed || isSelected ? 11 : store.inRadius || store.live ? 8.5 : 6.5;

            return (
              <g
                key={store.id}
                data-store-pin="true"
                transform={`translate(${sx}, ${sy})`}
                opacity={opacity}
                className="cursor-pointer transition-opacity"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedId(isSelected ? null : store.id);
                }}
              >
                {showPulse ? (
                  <circle
                    r="14"
                    fill="none"
                    stroke="rgb(var(--color-warning-rgb))"
                    strokeWidth="1.5"
                    strokeOpacity="0.65"
                    className="animate-ping"
                  />
                ) : null}
                {isConfirmed || isSelected ? (
                  <circle
                    r={r + 5}
                    fill="none"
                    stroke={isConfirmed ? "rgb(var(--color-success-rgb))" : "rgb(var(--color-primary-rgb))"}
                    strokeWidth="1.5"
                    strokeOpacity="0.6"
                  />
                ) : null}
                <circle
                  r={r}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth="2"
                />
                {/* Medical cross or status mark */}
                {store.live?.status === "sent" && store.live.fulfillmentPercent === 100 ? (
                  <path
                    d="M -3.5 0 L -1 2.5 L 3.5 -2.5"
                    fill="none"
                    stroke={glyph}
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : store.live?.status === "sent" && store.live.fulfillmentPercent === 0 ? (
                  <path
                    d="M -2.5 -2.5 L 2.5 2.5 M 2.5 -2.5 L -2.5 2.5"
                    fill="none"
                    stroke={glyph}
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                ) : (
                  <path
                    d="M -3.2 0 H 3.2 M 0 -3.2 V 3.2"
                    stroke={glyph}
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                )}
                {isSelected || isConfirmed ? (
                  <g transform={`translate(0, ${-r - 9})`}>
                    <rect
                      x="-54"
                      y="-14"
                      width="108"
                      height="17"
                      rx="8.5"
                      fill="rgb(var(--color-ink-rgb))"
                      opacity="0.92"
                    />
                    <text
                      textAnchor="middle"
                      y="-2.5"
                      fill="rgb(var(--color-surface-rgb))"
                      fontSize="8.5"
                      fontWeight="700"
                    >
                      {store.storeName.length > 18
                        ? `${store.storeName.slice(0, 17)}…`
                        : store.storeName}
                    </text>
                  </g>
                ) : null}
              </g>
            );
          })}

          {/* Patient Pickup Pin */}
          <g transform={`translate(${pinX}, ${pinY})`} className="pointer-events-none">
            <circle
              r="14"
              fill="rgb(var(--color-accent-rgb))"
              fillOpacity="0.22"
            />
            <circle
              r="7"
              fill="rgb(var(--color-accent-rgb))"
              stroke="#ffffff"
              strokeWidth="2.5"
            />
            <circle r="2.2" fill="#ffffff" />
          </g>
        </svg>

        {/* Corner Legend */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-border bg-surface/90 px-4 py-2.5 text-[11px] text-ink-muted backdrop-blur-sm">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-accent/30" />
              Your location
            </span>
            {isLiveMode ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-warning" />
                  Checking
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-success" />
                  Full match
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                  Partial
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full border border-danger bg-surface-muted" />
                  Unavailable
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                  In range ({inRangeCount})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full border border-border bg-surface opacity-70" />
                  Outside ({stores.length - inRangeCount})
                </span>
              </>
            )}
          </div>
          <span className="font-mono text-[10px] text-ink-muted tabular-nums">
            {lat.toFixed(4)}, {lng.toFixed(4)}
          </span>
        </div>
      </div>

      {/* Selected Store Detail Card */}
      {selectedStore ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3 text-xs">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-bold text-ink">{selectedStore.storeName}</p>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  selectedStore.live
                    ? selectedStore.live.status === "sent" && selectedStore.live.fulfillmentPercent === 100
                      ? "bg-success/15 text-success"
                      : selectedStore.live.status === "sent" && selectedStore.live.fulfillmentPercent > 0
                        ? "bg-accent/15 text-accent"
                        : selectedStore.live.status === "pending"
                          ? "bg-warning/15 text-warning"
                          : "bg-surface-muted text-ink-muted"
                    : selectedStore.inRadius
                      ? "bg-primary/15 text-primary"
                      : "bg-surface-muted text-ink-muted"
                }`}
              >
                {selectedStore.live
                  ? selectedStore.live.status === "pending"
                    ? "Checking stock…"
                    : selectedStore.live.status === "confirmed"
                      ? "Confirmed"
                      : `${selectedStore.live.fulfillmentPercent}% match`
                  : selectedStore.inRadius
                    ? "In range"
                    : "Outside radius"}
              </span>
              {selectedStore.is24x7 ? (
                <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-bold text-success">
                  24×7
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-ink-muted">
              {selectedStore.address} · {selectedStore.distanceFromPin} km away · Reliability{" "}
              <strong className="text-ink">{selectedStore.reliabilityScore}%</strong>
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!readOnly && onChange ? (
              <button
                type="button"
                onClick={() => onChange(selectedStore.lat, selectedStore.lng)}
                className="rounded-lg border border-primary/30 bg-surface px-2.5 py-1 text-[11px] font-bold text-primary transition hover:bg-primary/10"
              >
                Set pin nearby
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="rounded-lg px-2 py-1 text-[11px] font-semibold text-ink-muted hover:text-ink"
            >
              Close
            </button>
          </div>
        </div>
      ) : !readOnly ? (
        <p className="text-[11px] text-ink-muted">
          Tip: Tap any green store pin to inspect its details, or tap anywhere inside the 5 km circle to test different broadcast areas.
          {lat === VIRTUAL_CITY_CENTER.lat && lng === VIRTUAL_CITY_CENTER.lng
            ? " Currently centered at Central Hub."
            : ""}
        </p>
      ) : null}
    </div>
  );
}
