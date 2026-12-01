import { useEffect, useRef } from "react";
import { Map, NavigationControl, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { addCampusPerimeter } from "../components/map/CampusPerimeter";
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
    });

    map.addControl(new NavigationControl(), "top-right");

    mapInstance.current = map;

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
