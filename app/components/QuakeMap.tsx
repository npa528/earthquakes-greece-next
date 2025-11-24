"use client";

import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Tooltip,
  useMap
} from "react-leaflet";
import type {
  LatLngBoundsExpression,
  LatLngTuple,
  LeafletEventHandlerFnMap
} from "leaflet";
import type { Quake } from "@/src/types/quake";

interface QuakeMapProps {
  quakes: Quake[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

/** Rough center of Greece, used as fallback */
const GREECE_CENTER: LatLngTuple = [53.9, 12.1];

/** Marker radius based on magnitude & selection */
function magToRadius(mag: number, selected: boolean): number {
  const base = 4 + Math.max(0, mag - 2) * 3;
  return selected ? base + 5 : base;
}

/** Base color by magnitude */
function magToColor(mag: number): string {
  if (mag >= 5) return "#fb7185"; // strong
  if (mag >= 4) return "#facc15"; // medium
  return "#ef4444"; // small
}

/**
 * Keeps the map view in sync:
 * - When quakes change: fit bounds so ALL events are visible.
 * - When a quake is selected: pan/zoom to that event.
 */
function MapEffects({
  quakes,
  selectedId
}: {
  quakes: Quake[];
  selectedId: string | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!quakes.length) {
      map.setView(GREECE_CENTER, 5.5);
      return;
    }

    // If a specific quake is selected, focus on it
    if (selectedId) {
      const selected = quakes.find((q) => q.id === selectedId);
      if (selected) {
        map.flyTo(
          [selected.latitude, selected.longitude],
          6.3, // a bit closer than default
          { duration: 0.7 }
        );
        return;
      }
    }

    // Otherwise fit to all events
    const lats = quakes.map((q) => q.latitude);
    const lons = quakes.map((q) => q.longitude);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLon = Math.min(...lons);
    const maxLon = Math.max(...lons);

    const bounds: LatLngBoundsExpression = [
      [minLat, minLon],
      [maxLat, maxLon]
    ];

    map.fitBounds(bounds, { padding: [24, 24] });
  }, [quakes, selectedId, map]);

  return null;
}

export default function QuakeMap({
  quakes,
  selectedId,
  onSelect
}: QuakeMapProps) {
  return (
    <MapContainer
      center={GREECE_CENTER}
      zoom={5.5}
      style={{ width: "100%", height: "100%" }} // parent decides height
      scrollWheelZoom
      preferCanvas
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* keep view in sync with data & selection */}
      <MapEffects quakes={quakes} selectedId={selectedId} />

      {quakes.map((q) => {
        const isSelected = q.id === selectedId;
        const baseColor = magToColor(q.magnitude);
        const color = isSelected ? "#38bdf8" : baseColor;

        const handlers: LeafletEventHandlerFnMap = {
          click() {
            onSelect(q.id);
          }
        };

        return (
          <CircleMarker
            key={q.id}
            center={[q.latitude, q.longitude] as LatLngTuple}
            radius={magToRadius(q.magnitude, isSelected)}
            pathOptions={{
              color,
              fillColor: color,
              fillOpacity: isSelected ? 0.9 : 0.75,
              weight: isSelected ? 3 : 1
            }}
            eventHandlers={handlers}
          >
            <Tooltip>
              <div style={{ fontSize: "0.75rem" }}>
                <div>
                  <strong>Mag {q.magnitude.toFixed(1)}</strong>
                </div>
                <div>{new Date(q.time).toLocaleString()}</div>
                <div>
                  {q.latitude.toFixed(3)}, {q.longitude.toFixed(3)}
                </div>
                {q.depthKm != null && (
                  <div>Depth: {q.depthKm.toFixed(1)} km</div>
                )}
                {q.description && (
                  <div style={{ marginTop: 2 }}>{q.description}</div>
                )}
              </div>
            </Tooltip>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
