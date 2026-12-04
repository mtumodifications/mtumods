import type { Feature } from "geojson";
import { useEffect, useRef } from "react";
import { Map, NavigationControl, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

import { addCampusPerimeter } from "../components/map/CampusPerimeter";
import { addCampusGreenSpaces } from "~/components/map/CampusGreenSpaces";
import { addSportsFacilities, focusSportsFacility } from "../components/map/SportsFacilities";

import {
  focusBuilding,
  clearBuildingSelection,
  addCampusBuildings,
} from "../components/map/CampusBuildings";
import {
  addCampusParkingAreas,
  focusParkingArea,
  clearParkingAreaSelection,
} from "../components/map/CampusParkingAreas";

import "maplibre-gl/dist/maplibre-gl.css";
import "../styles/map.css";

setWorkerUrl(workerUrl);

interface MapProps {
  center?: [number, number];
  zoom?: number;
}

export function MapView({ center = [-8.4756, 51.8985], zoom = 12 }: MapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<Map | null>(null);

  useEffect(() => {
    if (!mapContainer.current || mapInstance.current) return;

    const map = new Map({
      container: mapContainer.current,
      style: "https://tiles.openfreemap.org/styles/dark",
      center,
      zoom,
      minZoom: 12,
    });

    // hide unwanted map layers once the style has loaded
    map.on("load", async () => {
      const layers = map.getStyle().layers;

      layers?.forEach((layer) => {
        const sourceLayer =
          ("source-layer" in layer ? layer["source-layer"] : "")?.toLowerCase() ?? "";
        const id = layer.id.toLowerCase();

        if (
          sourceLayer.includes("building") ||
          sourceLayer.includes("poi") ||
          id.includes("building") ||
          id.includes("poi")
        ) {
          map.setLayoutProperty(layer.id, "visibility", "none");
        }
      });

      await addCampusPerimeter(map);
      await addCampusGreenSpaces(map);

      await addCampusBuildings(map);
      await addCampusParkingAreas(map);
      await addSportsFacilities(map);
    });

    map.addControl(new NavigationControl(), "top-right");

    mapInstance.current = map;

    map.on("click", "cork-buildings-fill", (event) => {
      const feature = event.features?.[0];

      if (!feature) return;

      focusBuilding(map, feature);
    });

    map.on("click", "cork-parking-areas-fill", (event) => {
      const feature = event.features?.[0];

      if (!feature) return;

      focusParkingArea(map, feature);
    });

    map.on("click", (event) => {
      const features = map.queryRenderedFeatures(event.point, {
        layers: ["cork-buildings-fill"],
      });

      if (features.length === 0) {
        clearBuildingSelection(map);
      }
    });

    map.on("click", (event) => {
      const features = map.queryRenderedFeatures(event.point, {
        layers: ["cork-parking-areas-fill"],
      });

      if (features.length === 0) {
        clearParkingAreaSelection(map);
      }
    });

    map.on("click", "cork-sports-indoor-fill", (e) => {
      const feature = e.features?.[0];

      if (!feature) return;

      focusSportsFacility(map, feature as Feature);
    });

    map.on("click", "cork-sports-fill", (e) => {
      const feature = e.features?.[0];

      if (!feature) return;

      focusSportsFacility(map, feature as Feature);
    });

    map.on("mouseenter", "cork-buildings-fill", () => {
      map.getCanvas().style.cursor = "pointer";
    });

    map.on("mouseleave", "cork-buildings-fill", () => {
      map.getCanvas().style.cursor = "";
    });

    map.on("mouseenter", "cork-parking-areas-fill", () => {
      map.getCanvas().style.cursor = "pointer";
    });

    map.on("mouseleave", "cork-parking-areas-fill", () => {
      map.getCanvas().style.cursor = "";
    });

    return () => {
      map.remove();
      mapInstance.current = null;
    };
  }, []);

  return <div ref={mapContainer} className="map-container" />;
}

export default function MapRoute() {
  return (
    <div className="map-page">
      <MapView />
    </div>
  );
}
