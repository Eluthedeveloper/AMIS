import test from 'node:test';
import assert from 'node:assert/strict';
import { GeolocationService } from './geolocation.service';
import type { Database } from '../../database/db';
import type { SettingsService } from '../settings/settings.service';

const baseSettings = {
  verificationPolicy: 'CLASSROOM_GPS',
  requireGps: false,
  latitude: '9.0300000',
  longitude: '38.7400000',
  geofenceRadiusMeters: 150,
  gpsAccuracyThresholdMeters: 100,
  schoolName: 'Bright Victory Academy',
  timezone: 'Africa/Addis_Ababa',
};

const mainCampus = {
  id: 'campus-main',
  name: 'Main Campus',
  latitude: '9.0300000',
  longitude: '38.7400000',
  radiusMeters: 150,
  gpsAccuracyThresholdMeters: 100,
  isActive: true,
};

const northCampus = {
  id: 'campus-north',
  name: 'North Campus',
  latitude: '9.0600000',
  longitude: '38.8000000',
  radiusMeters: 200,
  gpsAccuracyThresholdMeters: 100,
  isActive: true,
};

function makeService(
  overrides: Record<string, unknown> = {},
  campusRows: Array<Record<string, unknown>> = [],
): GeolocationService {
  const settingsService = {
    get: async () => ({ ...baseSettings, ...overrides }),
  } as unknown as SettingsService;
  const db = {
    select: () => ({
      from: () => ({
        where: async () => campusRows,
      }),
    }),
  } as unknown as Database;
  return new GeolocationService(db, settingsService);
}

test('skips verification when the policy does not require GPS', async () => {
  const result = await makeService({ verificationPolicy: 'MANUAL', requireGps: false }).verify({
    latitude: 9.03,
    longitude: 38.74,
    accuracy: 10,
  });
  assert.equal(result.skipped, true);
  assert.equal(result.status, 'SKIPPED');
  assert.equal(result.verified, false);
});

test('rejects invalid coordinates as suspicious', async () => {
  const result = await makeService().verify({ latitude: 999, longitude: 38.74, accuracy: 10 });
  assert.equal(result.verified, false);
  assert.equal(result.status, 'FAILED');
  assert.equal(result.suspicious, true);
});

test('rejects readings above the accuracy threshold', async () => {
  const result = await makeService().verify({ latitude: 9.03, longitude: 38.74, accuracy: 500 });
  assert.equal(result.status, 'FAILED');
  assert.match(result.message, /accuracy/i);
});

test('accepts a reading inside the geofence', async () => {
  const result = await makeService().verify({ latitude: 9.0305, longitude: 38.7405, accuracy: 10 });
  assert.equal(result.verified, true);
  assert.equal(result.status, 'VERIFIED');
  assert.ok(result.distanceMeters <= baseSettings.geofenceRadiusMeters);
});

test('rejects a reading outside the geofence', async () => {
  const result = await makeService().verify({ latitude: 9.05, longitude: 38.76, accuracy: 10 });
  assert.equal(result.verified, false);
  assert.equal(result.status, 'FAILED');
  assert.ok(result.distanceMeters > baseSettings.geofenceRadiusMeters);
});

test('accepts a school-level punch inside a non-primary campus', async () => {
  const result = await makeService({}, [mainCampus, northCampus]).verify({
    latitude: 9.0605,
    longitude: 38.8005,
    accuracy: 10,
  });
  assert.equal(result.verified, true);
  assert.equal(result.status, 'VERIFIED');
  assert.match(result.message, /North Campus/);
});

test('rejects a school-level punch outside every campus', async () => {
  const result = await makeService({}, [mainCampus, northCampus]).verify({
    latitude: 9.2,
    longitude: 39.0,
    accuracy: 10,
  });
  assert.equal(result.verified, false);
  assert.equal(result.status, 'FAILED');
  assert.ok(result.distanceMeters > result.allowedRadiusMeters);
});
