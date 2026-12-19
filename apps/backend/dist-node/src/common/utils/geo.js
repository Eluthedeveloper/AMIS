"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.haversineDistanceMeters = haversineDistanceMeters;
exports.isWithinGeofence = isWithinGeofence;
const EARTH_RADIUS_METERS = 6_371_000;
function toRadians(deg) {
    return (deg * Math.PI) / 180;
}
function haversineDistanceMeters(lat1, lon1, lat2, lon2) {
    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(a)));
}
function isWithinGeofence(point, center, radiusMeters) {
    const distanceMeters = haversineDistanceMeters(point.latitude, point.longitude, center.latitude, center.longitude);
    return { distanceMeters, inside: distanceMeters <= radiusMeters };
}
//# sourceMappingURL=geo.js.map