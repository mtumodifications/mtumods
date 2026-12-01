import type { Map as MapLibreMap } from "maplibre-gl";
import type { Feature, FeatureCollection, Geometry } from "geojson";

const SOURCE_ID = "campus-perimeter";
const FILL_LAYER_ID = "campus-perimeter-fill";

type Position = [number, number, ...number[]];

function chaikinSmooth(ring: Position[], iterations = 2): Position[] {
  let points = ring;

  for (let iteration = 0; iteration < iterations; iteration++) {
    const smoothed: Position[] = [];

    for (let i = 0; i < points.length - 1; i++) {
      const p1 = points[i];
      const p2 = points[i + 1];

      const q: Position = [0.75 * p1[0] + 0.25 * p2[0], 0.75 * p1[1] + 0.25 * p2[1]];

      const r: Position = [0.25 * p1[0] + 0.75 * p2[0], 0.25 * p1[1] + 0.75 * p2[1]];

      smoothed.push(q, r);
    }

    points = [points[0], ...smoothed, points[points.length - 1]];
  }

  return points;
}

function smoothGeometry(geometry: Geometry, iterations: number): Geometry {
  if (geometry.type === "Polygon") {
    return {
      ...geometry,
      coordinates: geometry.coordinates.map((ring) =>
        chaikinSmooth(ring as Position[], iterations),
      ),
    };
  }

  if (geometry.type === "MultiPolygon") {
    return {
      ...geometry,
      coordinates: geometry.coordinates.map((polygon) =>
        polygon.map((ring) => chaikinSmooth(ring as Position[], iterations)),
      ),
    };
  }

  return geometry;
}

function smoothGeoJSON(
  data: FeatureCollection | Feature | Geometry,
  iterations: number,
): FeatureCollection | Feature | Geometry {
  if (data.type === "FeatureCollection") {
    return {
      ...data,
      features: data.features
        .filter((feature): feature is Feature<Geometry> => feature.geometry !== null)
        .map((feature) => ({
          ...feature,
          geometry: smoothGeometry(feature.geometry, iterations),
        })),
    };
  }

  if (data.type === "Feature") {
    if (!data.geometry) {
      throw new Error("GeoJSON Feature has null geometry");
    }

    return {
      ...data,
      geometry: smoothGeometry(data.geometry, iterations),
    };
  }

  return smoothGeometry(data, iterations);
}

export async function addCampusPerimeter(map: MapLibreMap) {
  try {
    const response = await fetch("/data/geojson/campus/cork_campus_perimeter.geojson");

    if (!response.ok) {
      throw new Error(`HTTP error: ${response.status}`);
    }

    const geojson = await response.json();

    const smoothedGeoJSON = smoothGeoJSON(geojson, 4);

    // avoid adding duplicate sources or layers.
    if (map.getSource(SOURCE_ID)) return;

    map.addSource(SOURCE_ID, {
      type: "geojson",
      data: smoothedGeoJSON,
    });

    map.addLayer({
      id: FILL_LAYER_ID,
      type: "fill",
      source: SOURCE_ID,
      paint: {
        "fill-color": "#cfcfcf",
        "fill-opacity": 0.05,
      },
    });

    console.log("Campus perimeter added successfully");
  } catch (error) {
    console.error("Failed to load campus perimeter:", error);
  }
}
