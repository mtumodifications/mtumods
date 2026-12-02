import { LngLatBounds, type Map as MapLibreMap } from "maplibre-gl";

import type { Feature, FeatureCollection, Geometry } from "geojson";

const SOURCE_ID = "cork-parking-areas";
const FILL_LAYER_ID = "cork-parking-areas-fill";
const OUTLINE_LAYER_ID = "cork-parking-areas-outline";

let selectedParkingAreaId: string | number | null = null;

// Calculate the bounding box of a feature.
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

// Add parking areas to the map.
export async function addCampusParkingAreas(map: MapLibreMap): Promise<void> {
  try {
    const response = await fetch("/data/geojson/transport/cork_parking_areas.geojson");

    if (!response.ok) {
      throw new Error(`Parking Areas HTTP error: ${response.status}`);
    }

    const parkingAreasGeoJSON = (await response.json()) as FeatureCollection;

    // Remove features without geometry.
    const validParkingAreas: FeatureCollection = {
      ...parkingAreasGeoJSON,
      features: parkingAreasGeoJSON.features.filter(
        (feature): feature is Feature<Geometry> => feature.geometry !== null,
      ),
    };

    console.log("Parking areas loaded:", validParkingAreas);

    // Avoid duplicate sources.
    if (map.getSource(SOURCE_ID)) return;

    // Add parking areas source.
    map.addSource(SOURCE_ID, {
      type: "geojson",
      data: validParkingAreas,
      promoteId: "fid",
    });

    // Parking area fill.
    map.addLayer({
      id: FILL_LAYER_ID,
      type: "fill",
      source: SOURCE_ID,
      paint: {
        "fill-color": [
          "case",
          ["boolean", ["feature-state", "selected"], false],
          "#00E5FF",
          ["==", ["get", "Is_Reserved"], true],
          "#E53935",
          "#1976D2",
        ],
        "fill-opacity": [
          "case",
          ["boolean", ["feature-state", "selected"], false],
          0.45,
          ["==", ["get", "Is_Reserved"], true],
          0.02,
          0.05,
        ],
      },
    });

    // Parking area outlines.
    map.addLayer({
      id: OUTLINE_LAYER_ID,
      type: "line",
      source: SOURCE_ID,
      paint: {
        "line-color": [
          "case",
          ["boolean", ["feature-state", "selected"], false],
          "#00E5FF",
          ["==", ["get", "Is_Reserved"], true],
          "#FF5252",
          "#42A5F5",
        ],
        "line-width": 1,
        "line-opacity": 0.5,
        "line-dasharray": [2, 1],
      },
    });

    console.log("Campus parking areas added successfully");
  } catch (error) {
    console.error("Failed to load parking areas GeoJSON:", error);
  }
}

// Select a parking area.
export function selectParkingArea(map: MapLibreMap, parkingAreaId: string | number): void {
  // Deselect previously selected parking area.
  if (selectedParkingAreaId !== null) {
    map.setFeatureState(
      {
        source: SOURCE_ID,
        id: selectedParkingAreaId,
      },
      { selected: false },
    );
  }

  selectedParkingAreaId = parkingAreaId;

  // Highlight selected parking area.
  map.setFeatureState(
    {
      source: SOURCE_ID,
      id: parkingAreaId,
    },
    { selected: true },
  );
}

// Deselect currently selected parking area.
export function deselectParkingArea(map: MapLibreMap): void {
  if (selectedParkingAreaId === null) return;

  map.setFeatureState(
    {
      source: SOURCE_ID,
      id: selectedParkingAreaId,
    },
    { selected: false },
  );

  selectedParkingAreaId = null;
}

// Clear parking area selection.
export function clearParkingAreaSelection(map: MapLibreMap): void {
  deselectParkingArea(map);
}

// Select and zoom to a parking area.
export function focusParkingArea(map: MapLibreMap, feature: Feature): void {
  if (feature.id === undefined) return;

  selectParkingArea(map, feature.id);

  const bounds = getFeatureBounds(feature);

  if (bounds.isEmpty()) return;

  map.fitBounds(bounds, {
    padding: 100,
    maxZoom: 19,
    duration: 800,
  });
}
