/** A camera position the map can fly to (centre, zoom, tilt and rotation). */
export interface TourCameraTarget {
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
}
