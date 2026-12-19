import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, CheckCircle2, Clock, HelpCircle, LocateFixed, LogIn, LogOut, Map as MapIcon, MapPin, Percent, QrCode, RefreshCw, XCircle } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { MapContainer, TileLayer, Circle, CircleMarker, useMap, useMapEvents } from 'react-leaflet';
import type { LeafletMouseEvent } from 'leaflet';
import { toast } from 'sonner';
import { attendanceService } from '@/services/attendance.service';
import { settingsService } from '@/services/misc.service';
import { useAuth } from '@/hooks/use-auth';
import { PageHeader, SectionCard, StatCard } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { StateBadge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback';
import { QrScanner } from '@/components/teacher/qr-scanner';
import { AttendanceDistributionChart, AttendanceRateLine, PersonalAttendanceChart } from '@/components/charts/attendance-charts';
import { chartColors } from '@/components/charts/chart-primitives';
import { getCurrentPosition, GeolocationError } from '@/lib/geolocation';
import { formatDate, getErrorMessage, toDateInput , formatTime, formatClock} from '@/lib/utils';
import type { AttendanceRecord, TeacherTodayLecture } from '@/types';

interface Coords { latitude: number; longitude: number; accuracy: number; }

function useCurrentCoords() {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<'gps' | 'manual' | null>(null);
  const locate = async () => {
    setLocating(true);
    setError(null);
    try {
      const position = await getCurrentPosition();
      setCoords(position);
      setSource('gps');
      return position;
    } catch (err) {
      setError(err instanceof GeolocationError ? err.message : 'Unable to determine your location.');
      return null;
    } finally {
      setLocating(false);
    }
  };
  const setManual = (next: Coords) => { setCoords(next); setSource('manual'); setError(null); };
  return { coords, locating, error, locate, source, setManual };
}

function MapRecenter({ latitude, longitude }: { latitude: number; longitude: number }) {
  const map = useMap();
  useEffect(() => { map.setView([latitude, longitude], map.getZoom(), { animate: true }); }, [map, latitude, longitude]);
  return null;
}
function MapClickCatcher({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click(event: LeafletMouseEvent) { onPick(event.latlng.lat, event.latlng.lng); } });
  return null;
}
function ManualLocationMap({ latitude, longitude, radius, onPick }: { latitude: number; longitude: number; radius: number; onPick: (lat: number, lng: number) => void }) {
  return (
    <div className="h-56 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
      <MapContainer center={[latitude, longitude]} zoom={16} style={{ height: '100%', width: '100%' }}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Circle center={[latitude, longitude]} radius={radius} pathOptions={{ color: '#059669', fillColor: '#10b981', fillOpacity: 0.15 }} />
        <CircleMarker center={[latitude, longitude]} radius={8} pathOptions={{ color: '#065f46', fillColor: '#059669', fillOpacity: 1 }} />
        <MapClickCatcher onPick={onPick} />
        <MapRecenter latitude={latitude} longitude={longitude} />
      </MapContainer>
    </div>
  );
}

function isAttended(r: AttendanceRecord) { return Boolean(r.actualStart) && !['MISSED', 'MISSING_SIGN_OUT'].includes(r.status); }
function isIssue(r: AttendanceRecord) { return ['MISSED', 'MISSING_SIGN_OUT', 'CANCELLED'].includes(r.status); }

export default function TeacherDashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [signInLecture, setSignInLecture] = useState<TeacherTodayLecture | null>(null);
  const [signOutLecture, setSignOutLecture] = useState<TeacherTodayLecture | null>(null);
  const [qrToken, setQrToken] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const { coords, locating, error: geoError, locate, source, setManual } = useCurrentCoords();

  const todayQuery = useQuery({ queryKey: ['teacher', 'today'], queryFn: () => attendanceService.today(), refetchInterval: 30_000 });
  const statsQuery = useQuery({ queryKey: ['teacher', 'stats'], queryFn: () => attendanceService.myStats() });
  const historyQuery = useQuery({
    queryKey: ['teacher', 'history', 'dashboard'],
    queryFn: () => attendanceService.myHistory({ page: 1, pageSize: 100, dateFrom: toDateInput(subDays(new Date(), 29)), dateTo: toDateInput(new Date()) }),
  });
  const locationQuery = useQuery({ queryKey: ['school-location'], queryFn: () => settingsService.schoolLocation(), enabled: Boolean(signInLecture) });
  const school = locationQuery.data;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['teacher', 'today'] });
    queryClient.invalidateQueries({ queryKey: ['teacher', 'stats'] });
    queryClient.invalidateQueries({ queryKey: ['teacher', 'attendance'] });
    queryClient.invalidateQueries({ queryKey: ['teacher', 'history'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const signInMutation = useMutation({
    mutationFn: (lecture: TeacherTodayLecture) => attendanceService.signIn(lecture.scheduleId, { latitude: coords?.latitude, longitude: coords?.longitude, accuracy: coords?.accuracy, qrToken: qrToken.trim() || undefined }),
    onSuccess: (result) => { toast.success(result.message || 'Signed in successfully'); setSignInLecture(null); setQrToken(''); setShowScanner(false); setShowMap(false); invalidate(); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
  const signOutMutation = useMutation({
    mutationFn: async (lecture: TeacherTodayLecture) => {
      let position: Coords | null = null;
      try { position = await getCurrentPosition(); } catch { position = null; }
      return attendanceService.signOut(lecture.scheduleId, { latitude: position?.latitude, longitude: position?.longitude, accuracy: position?.accuracy });
    },
    onSuccess: (result) => { toast.success(result.message || 'Signed out successfully'); setSignOutLecture(null); invalidate(); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const openSignIn = (lecture: TeacherTodayLecture) => { setSignInLecture(lecture); setQrToken(''); setShowScanner(false); setShowMap(false); void locate(); };

  const today = todayQuery.data;
  const myStats = statsQuery.data;
  const history = historyQuery.data?.items ?? [];

  const personalTrend = useMemo(() => {
    const byDate = new Map<string, { attended: number; late: number; missed: number }>();
    const start = subDays(new Date(), 13);
    for (let d = new Date(start); d <= new Date(); d.setDate(d.getDate() + 1)) byDate.set(toDateInput(d), { attended: 0, late: 0, missed: 0 });
    for (const r of history) {
      const key = String(r.lectureDate).slice(0, 10);
      const bucket = byDate.get(key);
      if (!bucket) continue;
      if (isIssue(r)) bucket.missed += 1;
      else if (isAttended(r) && (r.lateMinutes ?? 0) > 0) bucket.late += 1;
      else if (isAttended(r)) bucket.attended += 1;
    }
    return Array.from(byDate.entries()).map(([key, v]) => ({ label: format(new Date(key + 'T00:00:00'), 'MMM d'), ...v }));
  }, [history]);

  const rateTrend = useMemo(() => {
    const buckets: { label: string; total: number; attended: number }[] = [];
    for (let i = 4; i >= 0; i--) {
      const end = subDays(new Date(), i * 7);
      const start = subDays(end, 6);
      const label = format(start, 'MMM d');
      let total = 0;
      let attended = 0;
      for (const r of history) {
        const d = new Date(String(r.lectureDate).slice(0, 10) + 'T00:00:00');
        if (d >= start && d <= end) { total += 1; if (isAttended(r)) attended += 1; }
      }
      buckets.push({ label, total, attended });
    }
    return buckets.map((b) => ({ label: b.label, rate: b.total > 0 ? Math.round((b.attended / b.total) * 1000) / 10 : null }));
  }, [history]);

  const distribution = useMemo(() => {
    const source = myStats ?? today?.stats;
    if (!source) return [];
    return [
      { name: 'On time', value: source.onTime, color: chartColors.emerald },
      { name: 'Late', value: source.late, color: chartColors.amber },
      { name: 'Completed', value: Math.max(0, source.completed - source.onTime), color: chartColors.sky },
      { name: 'Missed', value: source.missed, color: chartColors.rose },
      { name: 'Missing sign-out', value: source.missingSignOut, color: '#fb7185' },
    ].filter((d) => d.value > 0);
  }, [myStats, today?.stats]);

  const summary = myStats ?? today?.stats;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Teacher workspace"
        title={`Welcome, ${user?.fullName?.split(' ')[0] ?? 'Teacher'}`}
        description={today ? `${formatDate(today.date)} · Live schedule and your personal attendance performance.` : 'Your lectures and attendance performance.'}
        actions={<Button variant="outline" onClick={() => { void todayQuery.refetch(); void statsQuery.refetch(); void historyQuery.refetch(); }} disabled={todayQuery.isFetching}><RefreshCw className={`h-4 w-4 ${todayQuery.isFetching ? 'animate-spin' : ''}`} /> Refresh</Button>}
      />

      {todayQuery.isLoading && <LoadingState label="Loading your dashboard…" />}
      {todayQuery.isError && <ErrorState message={getErrorMessage(todayQuery.error)} onRetry={() => todayQuery.refetch()} />}

      {today && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard title="My classes today" value={today.stats.total} hint={formatDate(today.date)} icon={<CalendarClock className="h-5 w-5" />} />
            <StatCard title="On time" value={today.stats.onTime} hint="Signed in on time" icon={<CheckCircle2 className="h-5 w-5" />} tone="success" />
            <StatCard title="Late" value={today.stats.late} hint="Late check-ins" icon={<Clock className="h-5 w-5" />} tone="warning" />
            <StatCard title="Missed" value={today.stats.missed} hint="Needs attention" icon={<XCircle className="h-5 w-5" />} tone="danger" />
            <StatCard title="Attendance rate" value={summary?.attendancePercentage != null ? `${summary.attendancePercentage}%` : '—'} hint="Your overall rate" icon={<Percent className="h-5 w-5" />} tone={summary?.attendancePercentage != null && summary.attendancePercentage < 75 ? 'warning' : 'success'} />
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <SectionCard title="Today's schedule" description="Sign in at the start and sign out at the end of each lecture.">
                {today.lectures.length === 0 ? (
                  <EmptyState icon={<CalendarClock className="h-6 w-6" />} title="No lectures scheduled today" description="No assigned lectures for today. Check your timetable for upcoming classes." />
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {today.lectures.map((lecture) => {
                      const isSubstitute = today.substituteScheduleIds.includes(lecture.scheduleId);
                      const upcoming = lecture.state === 'UPCOMING';
                      const missed = lecture.state === 'MISSED';
                      const canSignOut = Boolean(lecture.actualStart) && !lecture.actualEnd;
                      const accent = lecture.state === 'MISSED' ? 'border-l-rose-400' : lecture.state === 'LATE' ? 'border-l-amber-400' : lecture.state === 'COMPLETED' || lecture.state === 'ON_TIME' ? 'border-l-emerald-400' : lecture.state === 'READY' ? 'border-l-sky-400' : 'border-l-slate-200';
                      return (
                        <div key={lecture.scheduleId} className={`flex flex-col gap-4 border-l-2 p-5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 dark:bg-slate-800/40 sm:flex-row sm:items-center ${accent}`}>
                          <div className="flex w-full items-center gap-4">
                            <div className="flex h-14 w-20 shrink-0 flex-col items-center justify-center rounded-xl border border-slate-200/70 dark:border-slate-700/70 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 shadow-sm">
                              <span className="text-sm font-semibold">{formatClock(lecture.startTime)}</span>
                              <span className="text-[11px] text-slate-400 dark:text-slate-500">{formatClock(lecture.endTime)}</span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{lecture.subjectName}</p>
                                <StateBadge state={lecture.state} />
                                {isSubstitute && <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-blue-700">Substitute</span>}
                              </div>
                              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">{lecture.gradeName} {lecture.sectionName} · {lecture.classroomName}</p>
                              {(lecture.actualStart || lecture.actualEnd) && (
                                <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                                  {lecture.actualStart ? `In ${formatTime(lecture.actualStart)}` : 'No sign-in'}
                                  {lecture.actualEnd ? ` · Out ${formatTime(lecture.actualEnd)}` : ''}
                                  {lecture.lateMinutes ? ` · ${lecture.lateMinutes} min late` : ''}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                            {lecture.gpsVerified && <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/70 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700"><MapPin className="h-3 w-3" /> GPS</span>}
                            {lecture.qrVerified && <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/70 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700"><QrCode className="h-3 w-3" /> QR</span>}
                            {!lecture.actualStart && !missed && <Button size="sm" onClick={() => openSignIn(lecture)} disabled={upcoming} title={upcoming ? 'Sign-in window has not opened yet' : undefined}><LogIn className="h-4 w-4" /> {upcoming ? 'Opens soon' : 'Sign in'}</Button>}
                            {canSignOut && <Button size="sm" variant="outline" onClick={() => setSignOutLecture(lecture)}><LogOut className="h-4 w-4" /> Sign out</Button>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </SectionCard>
            </div>
            <AttendanceDistributionChart data={distribution} loading={statsQuery.isLoading && todayQuery.isLoading} title="My status distribution" description="Your overall attendance record breakdown." centerLabel={summary ? `${summary.total} records` : undefined} />
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <PersonalAttendanceChart data={personalTrend} loading={historyQuery.isLoading} title="My attendance (last 14 days)" description="Daily breakdown from your real attendance records." />
            </div>
            <AttendanceRateLine data={rateTrend} loading={historyQuery.isLoading} title="My weekly attendance rate" description="Your attendance rate by week (last 5 weeks)." />
          </div>
        </>
      )}

      <Dialog open={Boolean(signInLecture)} onClose={() => { if (signInMutation.isPending) return; setSignInLecture(null); setShowScanner(false); setShowMap(false); }} title="Sign in to lecture" description={signInLecture ? `${signInLecture.subjectName} · ${signInLecture.startTime}–${signInLecture.endTime} · ${signInLecture.classroomName}` : undefined}
        footer={<><Button variant="outline" onClick={() => setSignInLecture(null)} disabled={signInMutation.isPending}>Cancel</Button><Button onClick={() => signInLecture && signInMutation.mutate(signInLecture)} disabled={signInMutation.isPending}><LogIn className="h-4 w-4" /> {signInMutation.isPending ? 'Signing in…' : 'Confirm sign-in'}</Button></>}>
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200"><MapPin className="h-4 w-4 text-emerald-600" /> Location {source === 'manual' && <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-700">Manual</span>}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => void locate()} disabled={locating}><LocateFixed className={`h-4 w-4 ${locating ? 'animate-pulse' : ''}`} />{locating ? 'Locating…' : 'Use device GPS'}</Button>
                <Button variant={showMap ? 'default' : 'outline'} size="sm" onClick={() => setShowMap((v) => !v)}><MapIcon className="h-4 w-4" /> {showMap ? 'Hide map' : 'Pick on map'}</Button>
              </div>
            </div>
            {coords ? <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">{coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)} · accuracy ±{Math.round(coords.accuracy)}m{source === 'manual' ? ' · manually selected' : ''}</p> : <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">No location captured yet.</p>}
            {geoError && <p className="mt-2 text-xs text-amber-600">{geoError}</p>}
            {showMap && (
              <div className="mt-3 space-y-2">
                <ManualLocationMap latitude={coords?.latitude ?? school?.latitude ?? 9.03} longitude={coords?.longitude ?? school?.longitude ?? 38.74} radius={school?.geofenceRadiusMeters ?? 200} onPick={(latitude, longitude) => setManual({ latitude, longitude, accuracy: 15 })} />
                <p className="text-xs text-amber-600">Manual selection is intended for testing when device GPS is unavailable. Prefer real GPS.</p>
              </div>
            )}
          </div>
          <details className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 text-sm">
            <summary className="flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-200"><HelpCircle className="h-4 w-4 text-slate-400 dark:text-slate-500" /> Location not working? Open help</summary>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs text-slate-600 dark:text-slate-300">
              <li>Allow location access and turn on GPS/location in device settings.</li>
              <li>Browsers only share location on <strong>HTTPS</strong> or <strong>localhost</strong>.</li>
              <li>Accuracy must be within the campus limit. Move near a window or outdoors and retry.</li>
              <li>You must be inside your campus geofence.</li>
            </ul>
          </details>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <Label>QR code (if required)</Label>
              <Button variant="ghost" size="sm" onClick={() => setShowScanner((v) => !v)}><QrCode className="h-4 w-4" /> {showScanner ? 'Hide scanner' : 'Open scanner'}</Button>
            </div>
            <Input value={qrToken} onChange={(e) => setQrToken(e.target.value)} placeholder="Paste the code shown in the classroom" />
            {showScanner && <div className="mt-3"><QrScanner onResult={(value) => { setQrToken(value.replace(/^BVA:/i, '')); setShowScanner(false); toast.success('QR code captured'); }} /></div>}
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">Scan the classroom QR or type the token shared by the registrar.</p>
          </div>
        </div>
      </Dialog>

      <Dialog open={Boolean(signOutLecture)} onClose={() => { if (!signOutMutation.isPending) setSignOutLecture(null); }} title="Sign out of lecture" description={signOutLecture ? `${signOutLecture.subjectName} · ${signOutLecture.classroomName}` : undefined}
        footer={<><Button variant="outline" onClick={() => setSignOutLecture(null)} disabled={signOutMutation.isPending}>Cancel</Button><Button onClick={() => signOutLecture && signOutMutation.mutate(signOutLecture)} disabled={signOutMutation.isPending}><LogOut className="h-4 w-4" /> {signOutMutation.isPending ? 'Signing out…' : 'Confirm sign-out'}</Button></>}>
        <p className="text-sm text-slate-600 dark:text-slate-300">Ending the lecture records your sign-out time. If you leave without signing out, the lecture may be flagged for missing sign-out.</p>
      </Dialog>
    </div>
  );
}
