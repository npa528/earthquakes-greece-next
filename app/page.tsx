"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Quake } from "@/src/types/quake";
import dynamic from "next/dynamic";

const QuakeMap = dynamic(() => import("./components/QuakeMap"), {
  ssr: false
});

interface ApiResponse {
  count: number;
  quakes: Quake[];
  hours: number;
  fetchedAt: string;
  error?: string;
}

const HOURS_OPTIONS = [6, 12, 24, 48];

export default function HomePage() {
  const [hours, setHours] = useState<number>(6);
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);

      try {
        const res = await fetch(`/api/earthquakes?hours=${hours}`, {
          signal: controller.signal
        });

        const json = (await res.json()) as ApiResponse;
        if (cancelled) return;

        if (!res.ok || json.error) {
          setError(json.error || "Failed to load data");
          setData(null);
        } else {
          setData(json);
        }
      } catch (err: any) {
        if (cancelled) return;

        if (err?.name === "AbortError") {
          setError("Request timed out.");
        } else {
          setError("Failed to load data.");
        }
        setData(null);
      } finally {
        clearTimeout(timeoutId);
        if (!cancelled) setLoading(false);
      }
    }

    load();

    const interval = setInterval(load, 600_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [hours]);

  useEffect(() => {
    if (selectedId && rowRefs.current[selectedId]) {
      rowRefs.current[selectedId]!.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    }
  }, [selectedId]);

  const stats = useMemo(() => {
    if (!data?.quakes?.length) {
      return {
        count: 0,
        maxMag: null as number | null,
        avgMag: null as number | null,
        latestTime: null as string | null
      };
    }
    const mags = data.quakes.map((q) => q.magnitude);
    const maxMag = Math.max(...mags);
    const avgMag = mags.reduce((s, m) => s + m, 0) / mags.length;
    const latestTime = data.quakes
      .map((q) => q.time)
      .sort()
      .at(-1)!;

    return {
      count: data.quakes.length,
      maxMag,
      avgMag,
      latestTime
    };
  }, [data]);

  const latestLocal = stats.latestTime
    ? new Date(stats.latestTime).toLocaleString()
    : null;

  return (
    <main>
      <div className="app-shell">
        <header className="app-header">
          <div className="app-title">
            <h1>Earthquakes near Greece</h1>
            <span>
              Live feed from NOA EIDA – last {hours} hours, filtered to the
              Hellenic region.
            </span>
            <div className="chip-row">
              <div className="badge-live">
                <span className="badge-dot" />
                Live refresh every 10 minutes
              </div>
              <div className="chip">
                Using FDSNWS Event service{" "}
                <span style={{ opacity: 0.7 }}>({hours}h window)</span>
              </div>
            </div>
          </div>

          <div className="app-controls">
            <select
              className="select"
              value={hours}
              onChange={(e) => setHours(Number(e.target.value))}
            >
              {HOURS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  Last {opt} hours
                </option>
              ))}
            </select>
          </div>
        </header>

        <section className="layout-grid">
          <section className="card">
            <div className="card-header">
              <h2>
                Recent events
                <span>Table view</span>
              </h2>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                {stats.count > 0 && (
                  <span className="badge-count">{stats.count} events</span>
                )}
                <small>
                  {data?.fetchedAt
                    ? `Updated ${new Date(
                        data.fetchedAt
                      ).toLocaleTimeString()} local`
                    : "Waiting for first update..."}
                </small>
              </div>
            </div>

            <p className="card-subtitle">
              Magnitudes, depth and coordinates for earthquakes in the broader
              Greek region.
            </p>

            <div className="stat-grid">
              <div className="stat-card">
                <div className="stat-label">Total events</div>
                <div className="stat-value">
                  <span className="stat-highlight">{stats.count}</span>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Strongest event</div>
                <div className="stat-value">
                  {stats.maxMag != null ? stats.maxMag.toFixed(1) : "-"}
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Average magnitude</div>
                <div className="stat-value">
                  {stats.avgMag != null ? stats.avgMag.toFixed(1) : "-"}
                </div>
              </div>
            </div>

            {loading && (
              <div className="table-wrapper skeleton" aria-hidden="true">
                <table>
                  <thead>
                    <tr>
                      <th>Time (local)</th>
                      <th>Mag</th>
                      <th>Depth (km)</th>
                      <th>Lat</th>
                      <th>Lon</th>
                      <th>Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: 8 }).map((_, i) => (
                      <tr key={i}>
                        <td>Loading...</td>
                        <td>–</td>
                        <td>–</td>
                        <td>–</td>
                        <td>–</td>
                        <td>Loading...</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!loading && error && (
              <div className="empty-state">
                <strong>Could not load earthquakes.</strong>
                <br />
                <span>{error}</span>
                <br />
                <span style={{ fontSize: "0.75rem" }}>
                  Try refreshing the page or checking your network
                  connectivity.
                </span>
              </div>
            )}

            {!loading && !error && (!data || !data.quakes?.length) && (
              <div className="empty-state">
                No events reported for the selected time window.
              </div>
            )}

            {!loading &&
              !error &&
              data &&
              data.quakes &&
              data.quakes.length > 0 && (
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>Time (local)</th>
                        <th>Mag</th>
                        <th>Depth (km)</th>
                        <th>Lat</th>
                        <th>Lon</th>
                        <th>Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.quakes.map((q) => {
                        let magClass = "mag-small";
                        if (q.magnitude >= 4.5) magClass = "mag-large";
                        else if (q.magnitude >= 3.5) magClass = "mag-medium";

                        const isSelected = q.id === selectedId;

                        return (
                          <tr
                            key={q.id}
                            ref={(el) => {
                              if (el) rowRefs.current[q.id] = el;
                            }}
                            className={isSelected ? "row-selected" : ""}
                            onClick={() => setSelectedId(q.id)}
                          >
                            <td className="td-time">
                              {new Date(q.time).toLocaleString()}
                            </td>
                            <td className={`td-mag ${magClass}`}>
                              {q.magnitude.toFixed(1)}
                            </td>
                            <td className="td-depth">
                              {q.depthKm != null ? q.depthKm.toFixed(1) : "-"}
                            </td>
                            <td>{q.latitude.toFixed(3)}</td>
                            <td>{q.longitude.toFixed(3)}</td>
                            <td className="td-description">
                              {q.description || "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
          </section>

          <aside className="card card-map">
            <div className="card-header">
              <h2>
                Map & context
                <span>Leaflet</span>
              </h2>
            </div>
            <p className="card-subtitle">
              Interactive map of epicenters in the wider Greek region. Circle
              size and color reflect magnitude.
            </p>

            {/* Map fills the vertical space of the card */}
            <div className="card-map-body">
              <div className="card-map-inner">
                <QuakeMap
                  quakes={data?.quakes ?? []}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                />
              </div>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}
