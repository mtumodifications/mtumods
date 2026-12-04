import type { Map as MapLibreMap, ExpressionSpecification, FilterSpecification } from "maplibre-gl";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { LngLatBounds } from "maplibre-gl";

const SOURCE_ID = "cork-sports";

const FILL_LAYER_ID = "cork-sports-fill";
const OUTLINE_LAYER_ID = "cork-sports-outline";
const LABEL_LAYER_ID = "cork-sports-labels";

const INDOOR_FILL_LAYER_ID = "cork-sports-indoor-fill";
const INDOOR_OUTLINE_LAYER_ID = "cork-sports-indoor-outline";

let selectedSportsFacilityId: string | number | null = null;

// Add sports facilities to the map
export async function addSportsFacilities(map: MapLibreMap): Promise<void> {
  try {
    const response = await fetch("/data/geojson/sports/mbt_facilities.geojson");

    if (!response.ok) {
      throw new Error(`Sports facilities HTTP error: ${response.status}`);
    }

    const rawGeoJSON = (await response.json()) as FeatureCollection;

    const sportsFacilitiesGeoJSON: FeatureCollection = {
      ...rawGeoJSON,
      features: rawGeoJSON.features
        .filter((feature): feature is Feature<Geometry> => feature.geometry !== null)
        .map((feature) => ({
          ...feature,
          properties: {
            ...(feature.properties ?? {}),
            Type: feature.properties?.Type || "track",
          },
        })),
    };

    console.log("Sports facilities loaded:", sportsFacilitiesGeoJSON);

    // Avoid duplicate sources
    if (map.getSource(SOURCE_ID)) return;

    map.addSource(SOURCE_ID, {
      type: "geojson",
      data: sportsFacilitiesGeoJSON,
      promoteId: "fid",
    });

    // --------------------------------------------------
    // General sports facilities (excluding indoor/stand)
    // --------------------------------------------------

    const sportsColor: ExpressionSpecification = [
      "match",
      ["get", "Type"],
      "astro_pitch",
      "#133d39",
      "grass_pitch",
      "#133d39",
      "athletic_track",
      "#4e2f29",
      "#0e5c4a",
    ];

    const standardFacilityFilter: FilterSpecification = [
      "all",
      ["!=", ["get", "Type"], "indoor"],
      ["!=", ["get", "Type"], "stand"],
    ];

    map.addLayer({
      id: FILL_LAYER_ID,
      type: "fill",
      source: SOURCE_ID,
      filter: standardFacilityFilter,
      paint: {
        "fill-color": [
          "case",
          ["boolean", ["feature-state", "selected"], false],
          "#00E5FF",
          sportsColor,
        ],
        "fill-opacity": 1,
      },
    });

    map.addLayer({
      id: OUTLINE_LAYER_ID,
      type: "line",
      source: SOURCE_ID,
      filter: standardFacilityFilter,
      paint: {
        "line-color": [
          "case",
          ["boolean", ["feature-state", "selected"], false],
          "#00E5FF",
          sportsColor,
        ],
        "line-width": ["case", ["boolean", ["feature-state", "selected"], false], 2.5, 1.2],
        "line-opacity": 1,
      },
    });

    // --------------------------------------------------
    // Indoor facilities and stands
    // --------------------------------------------------

    const buildingStyleFilter: FilterSpecification = [
      "in",
      ["get", "Type"],
      ["literal", ["indoor", "stand"]],
    ];

    // Indoor/stand fill
    map.addLayer({
      id: INDOOR_FILL_LAYER_ID,
      type: "fill",
      source: SOURCE_ID,
      filter: buildingStyleFilter,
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

    // Indoor/stand outlines
    map.addLayer({
      id: INDOOR_OUTLINE_LAYER_ID,
      type: "line",
      source: SOURCE_ID,
      filter: buildingStyleFilter,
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

    // --------------------------------------------------
    // Sports facility labels
    // --------------------------------------------------

    map.addLayer({
      id: LABEL_LAYER_ID,
      type: "symbol",
      source: SOURCE_ID,
      minzoom: 16,
      filter: [
        "all",
        ["has", "Facility_Name"],
        ["!=", ["get", "Facility_Name"], null],
        ["!=", ["get", "Facility_Name"], ""],
        ["!=", ["get", "Type"], "indoor"],
        ["!=", ["get", "Type"], "stand"],
      ] as FilterSpecification,
      layout: {
        "text-field": ["get", "Facility_Name"],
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

    console.log("Campus sports facilities added successfully");
  } catch (error) {
    console.error("Failed to load sports facilities GeoJSON:", error);
  }
}

// --------------------------------------------------
// Get feature bounds
// --------------------------------------------------

function getFeatureBounds(feature: Feature): LngLatBounds {
  const bounds = new LngLatBounds();

  function extendCoordinates(coordinates: any): void {
    if (typeof coordinates[0] === "number" && typeof coordinates[1] === "number") {
      bounds.extend([coordinates[0], coordinates[1]]);
      return;
    }

    coordinates.forEach(extendCoordinates);
  }

  if (feature.geometry) {
    extendCoordinates((feature.geometry as any).coordinates);
  }

  return bounds;
}

// --------------------------------------------------
// Select sports facility
// --------------------------------------------------

export function selectSportsFacility(map: MapLibreMap, facilityId: string | number): void {
  if (selectedSportsFacilityId !== null) {
    map.setFeatureState(
      {
        source: SOURCE_ID,
        id: selectedSportsFacilityId,
      },
      {
        selected: false,
      },
    );
  }

  selectedSportsFacilityId = facilityId;

  map.setFeatureState(
    {
      source: SOURCE_ID,
      id: facilityId,
    },
    {
      selected: true,
    },
  );
}

// --------------------------------------------------
// Deselect sports facility
// --------------------------------------------------

export function deselectSportsFacility(map: MapLibreMap): void {
  if (selectedSportsFacilityId === null) return;

  map.setFeatureState(
    {
      source: SOURCE_ID,
      id: selectedSportsFacilityId,
    },
    {
      selected: false,
    },
  );

  selectedSportsFacilityId = null;
}

// --------------------------------------------------
// Clear sports facility selection
// --------------------------------------------------

export function clearSportsFacilitySelection(map: MapLibreMap): void {
  deselectSportsFacility(map);
}

// --------------------------------------------------
// Focus sports facility
// --------------------------------------------------

export function focusSportsFacility(map: MapLibreMap, feature: Feature): void {
  if (feature.id === undefined) return;

  selectSportsFacility(map, feature.id);

  const bounds = getFeatureBounds(feature);

  if (bounds.isEmpty()) return;

  map.fitBounds(bounds, {
    padding: 100,
    maxZoom: 18,
    duration: 500,
  });
}
