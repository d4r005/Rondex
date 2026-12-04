import * as Location from 'expo-location';
import { Platform } from 'react-native';

export type Fix = { lat: number; lng: number; accuracy: number };

/** Distancia haversine en metros. */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/**
 * Obtiene la posición del guardia. Si el permiso se niega o no hay GPS,
 * devuelve null: la verificación sigue siendo válida por QR/NFC.
 */
export async function currentFix(): Promise<Fix | null> {
  try {
    if (Platform.OS === 'web') return null;
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return {
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: Math.round(pos.coords.accuracy ?? 0),
    };
  } catch {
    return null;
  }
}
