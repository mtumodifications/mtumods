import { LngLatBounds, type Map as MapLibreMap } from "maplibre-gl";

import type { Feature, FeatureCollection, Geometry } from "geojson";

const SOURCE_ID = "cork-buildings";
const FILL_LAYER_ID = "cork-buildings-fill";
const OUTLINE_LAYER_ID = "cork-buildings-outline";
const LABEL_LAYER_ID = "cork-buildings-labels";

let selectedBuildingId: string | number | null = null;

// calculate the bounding box from GeoJSON coordinates
function calculateBounds(geojson: FeatureCollection): LngLatBounds {
  const bounds = new LngLatBounds();

  function processCoordinates(coordinates: unknown): void {
    if (!Array.isArray(coordinates)) return;

    if (typeof coordinates[0] === "number" && typeof coordinates[1] === "number") {
      bounds.extend([coordinates[0], coordinates[1]]);
      return;
    }

    coordinates.forEach(processCoordinates);
  }

  geojson.features.forEach((feature) => {
    const geometry = feature.geometry;

    if (geometry && "coordinates" in geometry) {
      processCoordinates(geometry.coordinates);
    }

    if (geometry?.type === "GeometryCollection") {
      geometry.geometries.forEach((child) => {
        if ("coordinates" in child) {
          processCoordinates(child.coordinates);
        }
      });
    }
  });

  return bounds;
}

function getFeatureBounds(feature: GeoJSON.Feature): LngLatBounds {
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

  return bounds;
}

export async function addCampusBuildings(map: MapLibreMap): Promise<void> {
  try {
    const response = await fetch("/data/geojson/building_outlines/cork_buildings.geojson");

    if (!response.ok) {
      throw new Error(`Buildings HTTP error: ${response.status}`);
    }

    const rawGeoJSON = (await response.json()) as FeatureCollection;

    // Remove features without geometry
    const buildingsGeoJSON: FeatureCollection = {
      ...rawGeoJSON,
      features: rawGeoJSON.features.filter(
        (feature): feature is Feature<Geometry> => feature.geometry !== null,
      ),
    };

    console.log("Buildings loaded:", buildingsGeoJSON);

    // Avoid duplicate sources
    if (map.getSource(SOURCE_ID)) return;

    // Calculate bounds before adding the source.
    const bounds = calculateBounds(buildingsGeoJSON);

    // Add buildings source
    map.addSource(SOURCE_ID, {
      type: "geojson",
      data: buildingsGeoJSON,
      promoteId: "fid",
    });

    // Building fill
    map.addLayer({
      id: FILL_LAYER_ID,
      type: "fill",
      source: SOURCE_ID,
      paint: {
        "fill-color": [
          "case",
          ["boolean", ["feature-state", "selected"], false],
          "#ff1744",
          "#929292",
        ],
        "fill-opacity": ["case", ["boolean", ["feature-state", "selected"], false], 0.2, 0.3],
      },
    });

    // Building outlines
    map.addLayer({
      id: OUTLINE_LAYER_ID,
      type: "line",
      source: SOURCE_ID,
      paint: {
        "line-color": [
          "case",
          ["boolean", ["feature-state", "selected"], false],
          "#ff1744",
          "#b0b0b0",
        ],
        "line-width": ["case", ["boolean", ["feature-state", "selected"], false], 2.5, 0.8],
        "line-opacity": 0.8,
      },
    });

    // Building labels
    // map.addLayer({
    //   id: LABEL_LAYER_ID,
    //   type: "symbol",
    //   source: SOURCE_ID,
    //   minzoom: 16,
    //   filter: [
    //     "any",
    //     [
    //       "all",
    //       ["has", "Section_Name"],
    //       ["!=", ["get", "Section_Name"], ""],
    //       ["!=", ["get", "Section_Name"], null],
    //     ],
    //     [
    //       "all",
    //       ["has", "Building_Name"],
    //       ["!=", ["get", "Building_Name"], ""],
    //       ["!=", ["get", "Building_Name"], null],
    //     ],
    //   ],
    //   layout: {
    //     "text-field": [
    //       "case",
    //       [
    //         "all",
    //         ["has", "Section_Name"],
    //         ["!=", ["get", "Section_Name"], null],
    //         ["!=", ["get", "Section_Name"], ""],
    //       ],
    //       ["get", "Section_Name"],
    //       ["coalesce", ["get", "Building_Name"], ""],
    //     ],
    //     "text-font": ["Noto Sans Regular"],
    //     "text-size": ["interpolate", ["linear"], ["zoom"], 10, 10, 16, 12, 19, 14],
    //     "symbol-placement": "point",
    //     "text-anchor": "center",
    //     "text-justify": "center",
    //     "text-allow-overlap": false,
    //     "text-ignore-placement": false,
    //   },
    //   paint: {
    //     "text-color": "#ffffff",
    //     "text-halo-color": "#133d39",
    //     "text-halo-width": 2,
    //     "text-halo-blur": 1,
    //   },
    // });

    // Zoom to buildings
    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, {
        padding: 60,
        maxZoom: 17,
        duration: 1000,
      });
    }

    console.log("Campus buildings added successfully");
  } catch (error) {
    console.error("Failed to load campus buildings:", error);
  }
}

export function focusBuilding(map: MapLibreMap, feature: GeoJSON.Feature): void {
  if (feature.id === undefined) return;

  selectBuilding(map, feature.id);

  const bounds = getFeatureBounds(feature);

  if (bounds.isEmpty()) return;

  map.fitBounds(bounds, {
    padding: 100,
    maxZoom: 18,
    duration: 500,
  });
}

export function selectBuilding(map: MapLibreMap, buildingId: string | number): void {
  if (selectedBuildingId !== null) {
    map.setFeatureState(
      {
        source: SOURCE_ID,
        id: selectedBuildingId,
      },
      {
        selected: false,
      },
    );
  }

  selectedBuildingId = buildingId;

  map.setFeatureState(
    {
      source: SOURCE_ID,
      id: buildingId,
    },
    {
      selected: true,
    },
  );
}

export function deselectBuilding(map: MapLibreMap): void {
  if (selectedBuildingId === null) return;

  map.setFeatureState(
    {
      source: SOURCE_ID,
      id: selectedBuildingId,
    },
    {
      selected: false,
    },
  );

  selectedBuildingId = null;
}

export function clearBuildingSelection(map: MapLibreMap): void {
  deselectBuilding(map);
}
