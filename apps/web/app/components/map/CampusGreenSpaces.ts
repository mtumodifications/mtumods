import { LngLatBounds, type Map as MapLibreMap } from "maplibre-gl";

import type { Feature, FeatureCollection, Geometry } from "geojson";

const SOURCE_ID = "cork-green-spaces";
const FILL_LAYER_ID = "cork-green-spaces-fill";
const OUTLINE_LAYER_ID = "cork-green-spaces-outline";
const LABEL_LAYER_ID = "cork-green-spaces-labels";

let selectedGreenSpaceId: string | number | null = null;

// Calculate bounds from a GeoJSON feature.
function getFeatureBounds(feature: Feature): LngLatBounds {
  const bounds = new LngLatBounds();

  function processCoordinates(coordinates: unknown): void {
    if (!Array.isArray(coordinates)) return;

    if (typeof coordinates[0] === "number" && typeof coordinates[1] === "number") {
      bounds.extend([coordinates[0], coordinates[1]]);
      return;
    }

    coordinates.forEach(processCoordinates);
  }

  if (feature.geometry && "coordinates" in feature.geometry) {
    processCoordinates(feature.geometry.coordinates);
  }

  if (feature.geometry?.type === "GeometryCollection") {
    feature.geometry.geometries.forEach((geometry) => {
      if ("coordinates" in geometry) {
        processCoordinates(geometry.coordinates);
      }
    });
  }

  return bounds;
}

// Add green spaces to the map.
export async function addCampusGreenSpaces(map: MapLibreMap): Promise<void> {
  try {
    const response = await fetch("/data/geojson/boundary/mbt_green_areas.geojson");

    if (!response.ok) {
      throw new Error(`Greenspace HTTP error: ${response.status}`);
    }

    const rawGeoJSON = (await response.json()) as FeatureCollection;

    // Ensure every feature has properties and a type.
    const greenspacesGeoJSON: FeatureCollection = {
      ...rawGeoJSON,
      features: rawGeoJSON.features
        .filter((feature): feature is Feature<Geometry> => feature.geometry !== null)
        .map((feature) => ({
          ...feature,
          properties: {
            ...(feature.properties ?? {}),
            type: feature.properties?.type || "greenery",
          },
        })),
    };

    console.log("Greenspaces loaded:", greenspacesGeoJSON);

    // Avoid duplicate sources.
    if (map.getSource(SOURCE_ID)) return;

    // Add GeoJSON source.
    map.addSource(SOURCE_ID, {
      type: "geojson",
      data: greenspacesGeoJSON,
      promoteId: "fid",
    });

    // Green space fill.
    map.addLayer({
      id: FILL_LAYER_ID,
      type: "fill",
      source: SOURCE_ID,
      paint: {
        "fill-color": [
          "case",
          ["boolean", ["feature-state", "selected"], false],
          "#00E5FF",
          "#0E5C4A",
        ],
        "fill-opacity": 1,
      },
    });

    // Green space outlines.
    map.addLayer({
      id: OUTLINE_LAYER_ID,
      type: "line",
      source: SOURCE_ID,
      paint: {
        "line-color": [
          "case",
          ["boolean", ["feature-state", "selected"], false],
          "#00E5FF",
          "#0E5C4A",
        ],
        "line-width": ["case", ["boolean", ["feature-state", "selected"], false], 2.5, 1.2],
        "line-opacity": 1,
      },
    });

    // Green space labels.
    map.addLayer({
      id: LABEL_LAYER_ID,
      type: "symbol",
      source: SOURCE_ID,
      minzoom: 16,
      filter: ["all", ["has", "name"], ["!=", ["get", "name"], null], ["!=", ["get", "name"], ""]],
      layout: {
        "text-field": ["get", "name"],
        "text-font": ["Noto Sans Regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 10, 10, 16, 12, 19, 14],
        "text-anchor": "center",
        "text-allow-overlap": false,
        "text-ignore-placement": false,
      },
      paint: {
        "text-color": "#ffffff",
        "text-halo-color": "#133d39",
        "text-halo-width": 2,
        "text-halo-blur": 1,
      },
    });

    console.log("Campus green spaces added successfully");
  } catch (error) {
    console.error("Failed to load campus green spaces:", error);
  }
}
