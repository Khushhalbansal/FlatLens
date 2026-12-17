"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import type { AuditReport } from "@/lib/types";

interface NeighborhoodMapProps {
  report?: AuditReport | null;
  bulkReports?: AuditReport[];
  selectedBulkId?: string | null;
  onSelectBulk?: (id: string) => void;
  cityCenter?: { lat: number; lng: number; label: string };
  showFloodOverlay?: boolean;
  allowPinClick?: boolean;
  onRelocatePin?: (lat: number, lng: number) => void;
  activePoiFilter?: string | null;
  heightClass?: string;
  heightPx?: number;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const POI_STYLE: Record<
  string,
  { color: string; tag: string }
> = {
  railway: { color: "#0F172A", tag: "RAILWAY STATION" },
  metro: { color: "#0284C7", tag: "METRO STATION" },
  bus: { color: "#0369A1", tag: "BUS STOP" },
  mall: { color: "#C026D3", tag: "SHOPPING MALL" },
  shopping_center: { color: "#9333EA", tag: "SHOPPING CENTER" },
  market: { color: "#EA580C", tag: "LOCAL MARKET" },
  supermarket: { color: "#D97706", tag: "DMART / SUPERMARKET" },
  hospital: { color: "#DC2626", tag: "HOSPITAL" },
  pharmacy: { color: "#E11D48", tag: "PHARMACY" },
  school: { color: "#7C3AED", tag: "SCHOOL" },
  coaching: { color: "#64748B", tag: "COACHING / TUITION" },
  college: { color: "#4F46E5", tag: "COLLEGE" },
  police: { color: "#1D4ED8", tag: "POLICE / CHOWKI" },
  park: { color: "#059669", tag: "PARK" },
};

export default function NeighborhoodMap({
  report,
  bulkReports,
  selectedBulkId,
  onSelectBulk,
  cityCenter,
  showFloodOverlay = false,
  allowPinClick = false,
  onRelocatePin,
  activePoiFilter = null,
  heightClass = "h-64",
  heightPx = 270,
}: NeighborhoodMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const [tileMode, setTileMode] = useState<"carto" | "osm">("osm");

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialLat =
      report?.propertyPoint.lat ??
      bulkReports?.[0]?.propertyPoint.lat ??
      cityCenter?.lat ??
      12.9716;
    const initialLng =
      report?.propertyPoint.lng ??
      bulkReports?.[0]?.propertyPoint.lng ??
      cityCenter?.lng ??
      77.5946;

    const map = L.map(el, {
      center: [initialLat, initialLng],
      zoom: 13,
      zoomControl: true,
      attributionControl: false,
    });

    const osmTiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    });
    osmTiles.on("tileerror", () => {
      setTileMode((prev) => (prev === "osm" ? "carto" : prev));
    });
    osmTiles.addTo(map);
    tileLayerRef.current = osmTiles;

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    resizeObserver.observe(el);

    const timer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      tileLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch tile layer if user toggles or fallback triggers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const url =
      tileMode === "carto"
        ? "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"
        : "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

    const layer = L.tileLayer(url, {
      maxZoom: 19,
    });
    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [tileMode]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [];

    if (bulkReports && bulkReports.length > 0) {
      const workplace = bulkReports[0].workplacePoint;
      if (workplace) {
        L.circleMarker([workplace.lat, workplace.lng], {
          radius: 9,
          color: "#0F172A",
          fillColor: "#0F172A",
          fillOpacity: 1,
          weight: 2,
        })
          .bindPopup(`<strong>Workplace</strong><br/>${escapeHtml(workplace.label)}`)
          .addTo(group);
        boundsPoints.push([workplace.lat, workplace.lng]);
      }

      for (const item of bulkReports) {
        const color =
          item.truthScore >= 76
            ? "#059669"
            : item.truthScore >= 55
            ? "#D97706"
            : "#E11D48";
        const isSelected = item.id === selectedBulkId;

        const marker = L.circleMarker([item.propertyPoint.lat, item.propertyPoint.lng], {
          radius: isSelected ? 11 : 8,
          color: isSelected ? "#0F172A" : color,
          fillColor: color,
          fillOpacity: 0.92,
          weight: isSelected ? 3 : 2,
        }).bindPopup(
          `<div style="font-size:12px;"><strong>${escapeHtml(item.propertyTitle)}</strong><br/>Truth Score: <b>${item.truthScore}/100</b><br/>True Cost: ₹${item.monthlyCost.totalTrueMonthly.toLocaleString("en-IN")}/mo<br/>Peak Commute: ${item.commute.peakMinutes} min</div>`
        );

        marker.on("click", () => {
          onSelectBulk?.(item.id);
        });
        marker.addTo(group);
        boundsPoints.push([item.propertyPoint.lat, item.propertyPoint.lng]);

        if (isSelected && item.commute.routeCoordinates.length > 1) {
          L.polyline(item.commute.routeCoordinates, {
            color: "#0F172A",
            weight: 3,
            dashArray: "5 5",
            opacity: 0.75,
          }).addTo(group);
        }
      }
    } else if (report) {
      const { propertyPoint, workplacePoint, commute, telemetry } = report;

      if (commute.routeCoordinates.length > 1) {
        L.polyline(commute.routeCoordinates, {
          color: "#059669",
          weight: 4,
          opacity: 0.85,
        }).addTo(group);
      }

      if (showFloodOverlay) {
        const floodColor =
          telemetry.floodRisk === "High"
            ? "#E11D48"
            : telemetry.floodRisk === "Moderate"
            ? "#D97706"
            : "#059669";
        L.circle([propertyPoint.lat, propertyPoint.lng], {
          radius: 900,
          color: floodColor,
          fillColor: floodColor,
          fillOpacity: 0.14,
          weight: 1.5,
          dashArray: "4 4",
        })
          .bindPopup(`<strong>Flood Basin Check:</strong> ${escapeHtml(telemetry.floodReason)}`)
          .addTo(group);
      }

      const filteredPois = activePoiFilter
        ? telemetry.pois.filter((poi) => {
            if (activePoiFilter === "transit") return poi.category === "railway" || poi.category === "metro";
            return poi.category === activePoiFilter;
          })
        : telemetry.pois.slice(0, 36);

      for (const poi of filteredPois.slice(0, 45)) {
        const meta = POI_STYLE[poi.category] || { color: "#64748B", tag: poi.category.toUpperCase() };
        const walkLabel = poi.walkMinutes ? ` · ${poi.walkMinutes}m walk` : "";
        const subLabel = poi.subType ? ` (${escapeHtml(poi.subType)})` : "";
        L.circleMarker([poi.lat, poi.lng], {
          radius: poi.category === "railway" || poi.category === "metro" ? 7 : 5,
          color: "#FFFFFF",
          fillColor: meta.color,
          fillOpacity: 0.92,
          weight: 1.5,
        })
          .bindPopup(
            `<strong>${escapeHtml(poi.name)}</strong><br/>${escapeHtml(meta.tag)}${subLabel} · ${(
              poi.distanceMeters / 1000
            ).toFixed(2)} km${walkLabel}`
          )
          .addTo(group);
      }

      const scoreColor =
        report.truthScore >= 76
          ? "#059669"
          : report.truthScore >= 55
          ? "#D97706"
          : "#E11D48";

      L.circleMarker([propertyPoint.lat, propertyPoint.lng], {
        radius: 10,
        color: "#FFFFFF",
        fillColor: scoreColor,
        fillOpacity: 1,
        weight: 2.5,
      })
        .bindPopup(
          `<strong>${escapeHtml(report.propertyTitle)}</strong><br/>Truth Score: ${report.truthScore}/100`
        )
        .addTo(group);

      if (workplacePoint) {
        L.circleMarker([workplacePoint.lat, workplacePoint.lng], {
          radius: 8,
          color: "#FFFFFF",
          fillColor: "#0F172A",
          fillOpacity: 1,
          weight: 2,
        })
          .bindPopup(`<strong>Workplace</strong><br/>${escapeHtml(workplacePoint.label)}`)
          .addTo(group);
        boundsPoints.push([workplacePoint.lat, workplacePoint.lng]);
      }

      boundsPoints.push([propertyPoint.lat, propertyPoint.lng]);
    } else if (cityCenter) {
      L.circleMarker([cityCenter.lat, cityCenter.lng], {
        radius: 9,
        color: "#FFFFFF",
        fillColor: "#059669",
        fillOpacity: 0.95,
        weight: 2.5,
      })
        .bindPopup(
          `<strong>${escapeHtml(cityCenter.label)}</strong><br/>Paste a flat link or area to map stations, AQI & flood telemetry.`
        )
        .addTo(group);

      map.invalidateSize({ animate: false });
      map.setView([cityCenter.lat, cityCenter.lng], 12);
      return;
    }

    map.invalidateSize({ animate: false });
    if (boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36], maxZoom: 14 });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14);
    }
  }, [report, bulkReports, selectedBulkId, cityCenter, showFloodOverlay, activePoiFilter, onSelectBulk]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const container = map.getContainer();
    container.style.cursor = allowPinClick ? "crosshair" : "";
    if (!allowPinClick || !onRelocatePin) return;

    const handleMapClick = (e: L.LeafletMouseEvent) => {
      onRelocatePin(
        Math.round(e.latlng.lat * 100000) / 100000,
        Math.round(e.latlng.lng * 100000) / 100000
      );
    };
    map.on("click", handleMapClick);
    return () => {
      map.off("click", handleMapClick);
      container.style.cursor = "";
    };
  }, [allowPinClick, onRelocatePin]);

  return (
    <div className="relative w-full">
      <div
        ref={containerRef}
        className={`w-full ${heightClass} z-0`}
        style={{ height: heightPx, minHeight: heightPx, width: "100%" }}
      />
      <button
        type="button"
        onClick={() => setTileMode((m) => (m === "osm" ? "carto" : "osm"))}
        className="absolute bottom-2 right-2 z-[400] px-2 py-1 rounded bg-white/95 border border-slate-300 font-mono-num text-[10px] text-slate-700 hover:bg-white shadow-xs"
      >
        Map: {tileMode === "osm" ? "OSM Street" : "Minimal Gray"}
      </button>
    </div>
  );
}
