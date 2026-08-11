"use client";

/**
 * MapPicker — click or drag the pin to set pickup coordinates.
 * Uses Leaflet + OpenStreetMap (no API key required).
 * Must be loaded with dynamic(..., { ssr: false }) because Leaflet
 * references `window` at module import time.
 */

import { useEffect, useRef, useState } from "react";

interface Props {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
}

/** Reverse-geocode via Nominatim (free, no key). */
async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
      { headers: { "Accept-Language": "en" } }
    );
    if (!res.ok) return "";
    const data = await res.json();
    const addr = data.address ?? {};
    return (
      addr.road ??
      addr.neighbourhood ??
      addr.suburb ??
      addr.city_district ??
      addr.city ??
      data.display_name?.split(",")[0] ??
      ""
    );
  } catch {
    return "";
  }
}

export function MapPicker({ lat, lng, onChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Keep leaflet instances in refs so they survive React re-renders.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markerRef = useRef<any>(null);

  const [label, setLabel] = useState("");
  const [geocoding, setGeocoding] = useState(false);

  // --- Initialise once on mount ---
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let destroyed = false;

    import("leaflet").then((L) => {
      if (destroyed || !container) return;

      // Guard: Leaflet sets _leaflet_id on the DOM node after init.
      // If it's already set, the map was already created — skip.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if ((container as any)._leaflet_id) return;

      // Fix broken default icon paths that webpack mangles.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        iconRetinaUrl:
          "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        shadowUrl:
          "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });

      const map = L.map(container, {
        center: [lat, lng],
        zoom: 14,
        zoomControl: true,
      });
      mapRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);

      // Custom teal pin using a div icon.
      const pinIcon = L.divIcon({
        className: "",
        html: `<div style="width:32px;height:40px;filter:drop-shadow(0 2px 6px rgba(0,0,0,0.4));">
          <svg viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M16 0C8.27 0 2 6.27 2 14c0 9.75 14 26 14 26S30 23.75 30 14C30 6.27 23.73 0 16 0z" fill="#1d6f5c"/>
            <circle cx="16" cy="14" r="6" fill="white"/>
          </svg>
        </div>`,
        iconSize: [32, 40],
        iconAnchor: [16, 40],
        popupAnchor: [0, -42],
      });

      const marker = L.marker([lat, lng], {
        draggable: true,
        icon: pinIcon,
      }).addTo(map);
      markerRef.current = marker;

      async function handleMove(newLat: number, newLng: number) {
        const rounded = {
          lat: Math.round(newLat * 10000) / 10000,
          lng: Math.round(newLng * 10000) / 10000,
        };
        onChange(rounded.lat, rounded.lng);
        setGeocoding(true);
        const addr = await reverseGeocode(rounded.lat, rounded.lng);
        setLabel(addr);
        setGeocoding(false);
      }

      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        void handleMove(pos.lat, pos.lng);
      });

      map.on("click", (e: { latlng: { lat: number; lng: number } }) => {
        marker.setLatLng([e.latlng.lat, e.latlng.lng]);
        void handleMove(e.latlng.lat, e.latlng.lng);
      });
    });

    return () => {
      destroyed = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
    // Intentionally run only once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Sync pin when parent updates lat/lng (e.g. preset button clicked) ---
  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    const cur = markerRef.current.getLatLng();
    if (Math.abs(cur.lat - lat) > 0.0001 || Math.abs(cur.lng - lng) > 0.0001) {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.setView([lat, lng], 14, { animate: true });
    }
  }, [lat, lng]);

  return (
    <div className="space-y-2">
      {/* Inject Leaflet CSS once */}
      <link
        rel="stylesheet"
        href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
        // @ts-expect-error crossOrigin is valid on link
        crossOrigin=""
      />

      {/* Map container — Leaflet mounts itself here */}
      <div
        ref={containerRef}
        style={{ height: 320, width: "100%", position: "relative", zIndex: 0 }}
        className="overflow-hidden rounded-2xl border border-border shadow-sm"
        aria-label="Pickup location map — click or drag pin to set location"
      />

      {/* Feedback bar */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted/60 px-4 py-2.5 text-xs">
        <div className="min-w-0 flex-1">
          {geocoding ? (
            <span className="animate-pulse text-ink-muted">
              Finding address…
            </span>
          ) : label ? (
            <span className="block truncate font-semibold text-ink">
              📍 {label}
            </span>
          ) : (
            <span className="text-ink-muted">
              Tap the map or drag the pin to set your pickup spot
            </span>
          )}
        </div>
        <span className="shrink-0 font-mono tabular-nums text-ink-muted">
          {lat.toFixed(4)},&nbsp;{lng.toFixed(4)}
        </span>
      </div>
    </div>
  );
}
