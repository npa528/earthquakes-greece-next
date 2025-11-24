export interface Quake {
  id: string;
  description: string;
  magnitude: number;
  latitude: number;
  longitude: number;
  depthKm: number | null;
  time: string; // ISO time from origin
  type: string;
}
