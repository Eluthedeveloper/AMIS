export interface BrowserCoords {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: number;
}

export class GeolocationError extends Error {
  code: number;
  constructor(message: string, code: number) {
    super(message);
    this.code = code;
  }
}

export function getCurrentPosition(timeoutMs = 20000): Promise<BrowserCoords> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new GeolocationError('Geolocation is not supported by this browser.', 0));
      return;
    }
    if (!window.isSecureContext && window.location.hostname !== 'localhost') {
      reject(
        new GeolocationError(
          'Location requires a secure connection (HTTPS). Please contact your administrator.',
          0,
        ),
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: position.timestamp,
        }),
      (error) => {
        const messages: Record<number, string> = {
          1: 'Location permission denied. Enable location access in your browser settings.',
          2: 'Unable to determine your location. Move to an open area and try again.',
          3: 'Location request timed out. Please try again.',
        };
        reject(new GeolocationError(messages[error.code] ?? 'Unable to retrieve your location.', error.code));
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    );
  });
}
