import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, LocateFixed, MapPin, Save, ShieldCheck } from 'lucide-react';
import { MapContainer, TileLayer, Circle, CircleMarker, useMap, useMapEvents } from 'react-leaflet';
import type { LeafletMouseEvent } from 'leaflet';
import { toast } from 'sonner';
import { settingsService } from '@/services/misc.service';
import { PageHeader, SectionCard } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { ErrorState, LoadingState } from '@/components/ui/feedback';
import { VERIFICATION_POLICIES } from '@/lib/constants';
import { getCurrentPosition, GeolocationError } from '@/lib/geolocation';
import { getErrorMessage } from '@/lib/utils';
import type { SchoolSettings } from '@/types';

interface SettingsForm {
  schoolName: string;
  address: string;
  latitude: string;
  longitude: string;
  geofenceRadiusMeters: string;
  gpsAccuracyThresholdMeters: string;
  verificationPolicy: SchoolSettings['verificationPolicy'];
  earlySignInWindowMinutes: string;
  gracePeriodMinutes: string;
  lateThresholdMinutes: string;
  missingSignInThresholdMinutes: string;
  requireSignOut: boolean;
  requireGps: boolean;
  requireQr: boolean;
  timezone: string;
}

function fromSettings(settings: SchoolSettings): SettingsForm {
  return {
    schoolName: settings.schoolName,
    address: settings.address ?? '',
    latitude: String(settings.latitude),
    longitude: String(settings.longitude),
    geofenceRadiusMeters: String(settings.geofenceRadiusMeters),
    gpsAccuracyThresholdMeters: String(settings.gpsAccuracyThresholdMeters),
    verificationPolicy: settings.verificationPolicy,
    earlySignInWindowMinutes: String(settings.earlySignInWindowMinutes),
    gracePeriodMinutes: String(settings.gracePeriodMinutes),
    lateThresholdMinutes: String(settings.lateThresholdMinutes),
    missingSignInThresholdMinutes: String(settings.missingSignInThresholdMinutes),
    requireSignOut: settings.requireSignOut,
    requireGps: settings.requireGps,
    requireQr: settings.requireQr,
    timezone: settings.timezone,
  };
}

function LocationPicker({
  latitude,
  longitude,
  radius,
  onPick,
}: {
  latitude: number;
  longitude: number;
  radius: number;
  onPick: (lat: number, lng: number) => void;
}) {
  const map = useMap();

  useMapEvents({
    click(event: LeafletMouseEvent) {
      onPick(event.latlng.lat, event.latlng.lng);
    },
  });

  useEffect(() => {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    map.setView([latitude, longitude], map.getZoom(), { animate: true });
  }, [map, latitude, longitude]);

  return (
    <>
      <Circle center={[latitude, longitude]} radius={radius} pathOptions={{ color: '#059669', fillColor: '#10b981', fillOpacity: 0.15 }} />
      <CircleMarker
        center={[latitude, longitude]}
        radius={8}
        pathOptions={{ color: '#065f46', fillColor: '#059669', fillOpacity: 1 }}
      />
    </>
  );
}

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<SettingsForm | null>(null);
  const [locating, setLocating] = useState(false);

  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsService.get(),
  });

  useEffect(() => {
    if (settingsQuery.data) setForm(fromSettings(settingsQuery.data));
  }, [settingsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!form) throw new Error('No settings loaded');
      return settingsService.update({
        schoolName: form.schoolName,
        address: form.address || undefined,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        geofenceRadiusMeters: Number(form.geofenceRadiusMeters),
        gpsAccuracyThresholdMeters: Number(form.gpsAccuracyThresholdMeters),
        verificationPolicy: form.verificationPolicy,
        earlySignInWindowMinutes: Number(form.earlySignInWindowMinutes),
        gracePeriodMinutes: Number(form.gracePeriodMinutes),
        lateThresholdMinutes: Number(form.lateThresholdMinutes),
        missingSignInThresholdMinutes: Number(form.missingSignInThresholdMinutes),
        requireSignOut: form.requireSignOut,
        requireGps: form.requireGps,
        requireQr: form.requireQr,
        timezone: form.timezone,
      });
    },
    onSuccess: (updated) => {
      toast.success('Settings saved');
      setForm(fromSettings(updated));
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      queryClient.invalidateQueries({ queryKey: ['school-location'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const locate = async () => {
    setLocating(true);
    try {
      const position = await getCurrentPosition();
      setForm((prev) =>
        prev
          ? {
              ...prev,
              latitude: position.latitude.toFixed(6),
              longitude: position.longitude.toFixed(6),
            }
          : prev,
      );
      toast.success(`Location captured (accuracy ±${Math.round(position.accuracy)}m)`);
    } catch (err) {
      if (err instanceof GeolocationError) toast.error(err.message);
      else toast.error('Unable to get your location');
    } finally {
      setLocating(false);
    }
  };

  const set = <K extends keyof SettingsForm>(key: K, value: SettingsForm[K]) =>
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));

  const submit = () => {
    if (!form) return;
    const lat = Number(form.latitude);
    const lng = Number(form.longitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      toast.error('Latitude must be between -90 and 90.');
      return;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      toast.error('Longitude must be between -180 and 180.');
      return;
    }
    if (!form.schoolName.trim()) {
      toast.error('School name is required.');
      return;
    }
    saveMutation.mutate();
  };

  return (
    <div>
      <PageHeader
        title="School settings"
        description="Configure the school geofence, verification policy and attendance rules."
        actions={
          <Button onClick={submit} disabled={!form || saveMutation.isPending}>
            <Save className="h-4 w-4" /> {saveMutation.isPending ? 'Saving…' : 'Save settings'}
          </Button>
        }
      />

      {settingsQuery.isLoading && <LoadingState label="Loading settings…" />}
      {settingsQuery.isError && (
        <ErrorState message={getErrorMessage(settingsQuery.error)} onRetry={() => settingsQuery.refetch()} />
      )}

      {form && (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-6 lg:col-span-3">
            <SectionCard title="School profile" description="Displayed to staff and used in notifications.">
              <div className="grid gap-4 p-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label>School name *</Label>
                  <Input value={form.schoolName} onChange={(e) => set('schoolName', e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <Label>Address</Label>
                  <Input
                    value={form.address}
                    onChange={(e) => set('address', e.target.value)}
                    placeholder="Bole, Addis Ababa"
                  />
                </div>
                <div>
                  <Label>Time zone</Label>
                  <Select value={form.timezone} onChange={(e) => set('timezone', e.target.value)}>
                    <option value="Africa/Addis_Ababa">Africa/Addis_Ababa (EAT)</option>
                    <option value="UTC">UTC</option>
                    <option value="Africa/Nairobi">Africa/Nairobi</option>
                  </Select>
                </div>
              </div>
            </SectionCard>

            <SectionCard
              title="Geofence"
              description="Click the map or use your current location to set the school center."
              actions={
                <Button variant="outline" size="sm" onClick={locate} disabled={locating}>
                  <LocateFixed className="h-4 w-4" /> {locating ? 'Locating…' : 'Use my location'}
                </Button>
              }
            >
              <div className="space-y-4 p-5">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <Label>Latitude *</Label>
                    <Input value={form.latitude} onChange={(e) => set('latitude', e.target.value)} />
                  </div>
                  <div>
                    <Label>Longitude *</Label>
                    <Input value={form.longitude} onChange={(e) => set('longitude', e.target.value)} />
                  </div>
                  <div>
                    <Label>Radius (m)</Label>
                    <Input
                      type="number"
                      min={20}
                      value={form.geofenceRadiusMeters}
                      onChange={(e) => set('geofenceRadiusMeters', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Max GPS accuracy (m)</Label>
                    <Input
                      type="number"
                      min={5}
                      value={form.gpsAccuracyThresholdMeters}
                      onChange={(e) => set('gpsAccuracyThresholdMeters', e.target.value)}
                    />
                  </div>
                </div>
                <div className="h-72 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                  <MapContainer
                    center={[Number(form.latitude) || 9.03, Number(form.longitude) || 38.74]}
                    zoom={16}
                    style={{ height: '100%', width: '100%' }}
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <LocationPicker
                      latitude={Number(form.latitude) || 9.03}
                      longitude={Number(form.longitude) || 38.74}
                      radius={Number(form.geofenceRadiusMeters) || 200}
                      onPick={(lat, lng) => {
                        set('latitude', lat.toFixed(6));
                        set('longitude', lng.toFixed(6));
                      }}
                    />
                  </MapContainer>
                </div>
                <p className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
                  <MapPin className="h-3.5 w-3.5" /> Click the map to move the school center. The green circle is
                  the allowed sign-in area.
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200/70 bg-emerald-50/60 px-3 py-2 text-xs text-emerald-800">
                  <span>
                    Multiple campuses? Each campus can have its own GPS center, radius and accuracy.
                  </span>
                  <Link to="/campuses" className="font-semibold text-emerald-700 hover:underline">
                    Manage campuses
                  </Link>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Attendance rules" description="Thresholds are evaluated server-side in school local time.">
              <div className="grid gap-4 p-5 sm:grid-cols-2">
                <div>
                  <Label>Early sign-in window (minutes)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={form.earlySignInWindowMinutes}
                    onChange={(e) => set('earlySignInWindowMinutes', e.target.value)}
                  />
                  <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">How early a teacher may start signing in.</p>
                </div>
                <div>
                  <Label>Late threshold (minutes)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={form.lateThresholdMinutes}
                    onChange={(e) => set('lateThresholdMinutes', e.target.value)}
                  />
                  <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">Grace before a lecture is marked late.</p>
                </div>
                <div>
                  <Label>Missing sign-in threshold (minutes)</Label>
                  <Input
                    type="number"
                    min={1}
                    value={form.missingSignInThresholdMinutes}
                    onChange={(e) => set('missingSignInThresholdMinutes', e.target.value)}
                  />
                  <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">When no sign-in is recorded, the lecture is missed.</p>
                </div>
                <div>
                  <Label>Grace period (minutes)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={form.gracePeriodMinutes}
                    onChange={(e) => set('gracePeriodMinutes', e.target.value)}
                  />
                </div>
              </div>
            </SectionCard>
          </div>

          <div className="space-y-6 lg:col-span-2">
            <SectionCard
              title="Verification policy"
              description="Choose how teacher presence is proven at sign-in."
              actions={<ShieldCheck className="h-5 w-5 text-primary-600" />}
            >
              <div className="space-y-4 p-5">
                <div>
                  <Label>Policy</Label>
                  <Select
                    value={form.verificationPolicy}
                    onChange={(e) => set('verificationPolicy', e.target.value as SettingsForm['verificationPolicy'])}
                  >
                    {VERIFICATION_POLICIES.map((policy) => (
                      <option key={policy.value} value={policy.value}>
                        {policy.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-600 dark:text-slate-300">
                  <p className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-600" />
                    GPS checks are performed against the school or classroom coordinates. QR tokens are
                    short-lived and single-use.
                  </p>
                </div>
                <div className="space-y-4 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <Switch
                    label="Require sign-out"
                    description="Teachers must end each lecture explicitly."
                    checked={form.requireSignOut}
                    onChange={(value) => set('requireSignOut', value)}
                  />
                  <Switch
                    label="Always require GPS"
                    description="Override the policy to require location."
                    checked={form.requireGps}
                    onChange={(value) => set('requireGps', value)}
                  />
                  <Switch
                    label="Always require QR"
                    description="Override the policy to require a QR token."
                    checked={form.requireQr}
                    onChange={(value) => set('requireQr', value)}
                  />
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Summary" description="Current configuration at a glance">
              <div className="space-y-3 p-5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400 dark:text-slate-500">Geofence radius</span>
                  <span className="font-medium text-slate-800 dark:text-slate-100">{form.geofenceRadiusMeters} m</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400 dark:text-slate-500">Max accuracy</span>
                  <span className="font-medium text-slate-800 dark:text-slate-100">{form.gpsAccuracyThresholdMeters} m</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400 dark:text-slate-500">Policy</span>
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    {VERIFICATION_POLICIES.find((p) => p.value === form.verificationPolicy)?.label}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400 dark:text-slate-500">Late after</span>
                  <span className="font-medium text-slate-800 dark:text-slate-100">{form.lateThresholdMinutes} min</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400 dark:text-slate-500">Missed after</span>
                  <span className="font-medium text-slate-800 dark:text-slate-100">{form.missingSignInThresholdMinutes} min</span>
                </div>
                <Button className="mt-2 w-full" onClick={submit} disabled={saveMutation.isPending}>
                  <Save className="h-4 w-4" /> Save all settings
                </Button>
              </div>
            </SectionCard>
          </div>
        </div>
      )}
    </div>
  );
}
