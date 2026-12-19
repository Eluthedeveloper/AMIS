import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, CheckCircle2, Clock, LocateFixed, LogIn, LogOut, Timer } from 'lucide-react';
import { toast } from 'sonner';
import { staffAttendanceService } from '@/services/staff.service';
import { useAuth } from '@/hooks/use-auth';
import { PageHeader, Pagination, SectionCard, StatCard } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { StaffStatusBadge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableEmpty } from '@/components/ui/table';
import { ErrorState, LoadingState } from '@/components/ui/feedback';
import { QrScanner } from '@/components/teacher/qr-scanner';
import { getCurrentPosition, GeolocationError } from '@/lib/geolocation';
import { formatDate, formatTime, getErrorMessage, toDateInput } from '@/lib/utils';

const PAGE_SIZE = 15;

function startOfMonth() {
  const now = new Date();
  return toDateInput(new Date(now.getFullYear(), now.getMonth(), 1));
}

export default function StaffDashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [qrToken, setQrToken] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [locating, setLocating] = useState(false);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ dateFrom: startOfMonth(), dateTo: toDateInput(new Date()) });

  const todayQuery = useQuery({
    queryKey: ['staff', 'attendance', 'today'],
    queryFn: () => staffAttendanceService.today(),
    refetchInterval: 30_000,
  });
  const scheduleQuery = useQuery({
    queryKey: ['staff', 'attendance', 'schedule'],
    queryFn: () => staffAttendanceService.mySchedule(),
  });
  const historyQuery = useQuery({
    queryKey: ['staff', 'attendance', 'history', page, filters],
    queryFn: () =>
      staffAttendanceService.myHistory({
        page,
        pageSize: PAGE_SIZE,
        dateFrom: filters.dateFrom || undefined,
        dateTo: filters.dateTo || undefined,
      }),
  });

  const today = todayQuery.data;
  const checkedIn = Boolean(today?.checkInAt);
  const checkedOut = Boolean(today?.checkOutAt);
  const schedule = scheduleQuery.data?.schedule ?? null;
  const isWorkDay = scheduleQuery.data?.isWorkDay ?? true;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['staff', 'attendance'] });
  };

  const locate = async () => {
    setLocating(true);
    try {
      return await getCurrentPosition();
    } catch (err) {
      toast.error(err instanceof GeolocationError ? err.message : 'Unable to determine your location.');
      return null;
    } finally {
      setLocating(false);
    }
  };

  const punch = async () => {
    const position = await locate();
    if (!position) return;
    return { latitude: position.latitude, longitude: position.longitude, accuracy: position.accuracy, qrToken: qrToken.trim() || undefined };
  };

  const checkInMutation = useMutation({
    mutationFn: async () => {
      const payload = await punch();
      if (!payload) return null;
      return staffAttendanceService.checkIn(payload);
    },
    onSuccess: (result) => {
      if (!result) return;
      toast.success('Checked in successfully');
      setQrToken('');
      setShowScanner(false);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const checkOutMutation = useMutation({
    mutationFn: async () => {
      const payload = await punch();
      if (!payload) return null;
      return staffAttendanceService.checkOut(payload);
    },
    onSuccess: (result) => {
      if (!result) return;
      toast.success('Checked out successfully');
      setQrToken('');
      setShowScanner(false);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const history = historyQuery.data?.items ?? [];
  const summary = useMemo(() => {
    const total = history.length;
    const complete = history.filter((r) => r.status === 'CHECKED_OUT').length;
    const open = history.filter((r) => r.status === 'CHECKED_IN').length;
    return { total, complete, open };
  }, [history]);

  const busy = checkInMutation.isPending || checkOutMutation.isPending || locating;

  return (
    <div>
      <PageHeader
        title="Staff attendance"
        description="Two punches per day: check in between 6:00–7:30 AM and check out between 4:00–6:00 PM. Your location and QR verification follow school policy."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Today" value={checkedOut ? 'Checked out' : checkedIn ? 'Checked in' : 'Not checked in'} tone={checkedOut ? 'info' : checkedIn ? 'success' : 'warning'} icon={<CalendarCheck className="h-5 w-5" />} />
        <StatCard title="Check-in" value={today?.checkInAt ? formatTime(today.checkInAt) : '—'} tone="success" icon={<LogIn className="h-5 w-5" />} />
        <StatCard title="Check-out" value={today?.checkOutAt ? formatTime(today.checkOutAt) : '—'} tone="info" icon={<LogOut className="h-5 w-5" />} />
        <StatCard title="Verified" value={today?.gpsVerified || today?.qrVerified ? 'Yes' : '—'} icon={<CheckCircle2 className="h-5 w-5" />} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <SectionCard title="Today's check-in" description={`Signed in as ${user?.fullName ?? 'staff'}.`}>
          {todayQuery.isLoading ? (
            <LoadingState label="Loading today's attendance…" />
          ) : todayQuery.isError ? (
            <ErrorState message={getErrorMessage(todayQuery.error)} onRetry={() => todayQuery.refetch()} />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-800/50">
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300"><Clock className="h-4 w-4" /> {new Date().toLocaleDateString()}</span>
                <StaffStatusBadge status={today?.status ?? 'NOT_STARTED'} />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-sm dark:border-emerald-500/30 dark:bg-emerald-500/10">
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300"><CalendarCheck className="h-4 w-4" /> Today's work schedule</span>
                {scheduleQuery.isLoading ? (
                  <span className="text-emerald-700/70 dark:text-emerald-300/70">Loading…</span>
                ) : !schedule ? (
                  <span className="text-slate-500 dark:text-slate-400">No schedule set by admin</span>
                ) : !isWorkDay ? (
                  <span className="text-slate-500 dark:text-slate-400">Day off</span>
                ) : (
                  <span className="text-emerald-800 dark:text-emerald-200">Morning start {schedule.startTime} · Out from work {schedule.endTime}</span>
                )}
              </div>

              <div>
                <Label>QR code (if required)</Label>
                <div className="flex gap-2">
                  <Input value={qrToken} onChange={(e) => setQrToken(e.target.value)} placeholder="Scan or paste the staff QR code" />
                  <Button type="button" variant="outline" onClick={() => setShowScanner((v) => !v)} >
                    Scan
                  </Button>
                </div>
                {showScanner && (
                  <div className="mt-3">
                    <QrScanner onResult={(value) => { setQrToken(value.replace(/^BVA-STAFF:/i, '').replace(/^BVA:/i, '')); setShowScanner(false); toast.success('QR code captured'); }} />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-3">
                <Button
                  onClick={() => checkInMutation.mutate()}
                  disabled={busy || checkedIn}
                  
                >
                  {locating ? 'Locating…' : checkInMutation.isPending ? 'Checking in…' : 'Check in (morning)'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => checkOutMutation.mutate()}
                  disabled={busy || !checkedIn || checkedOut}
                  
                >
                  {checkOutMutation.isPending ? 'Checking out…' : 'Check out (out from work)'}
                </Button>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500"><LocateFixed className="h-4 w-4" /> Location is captured automatically</span>
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard title="This month" description="Daily attendance summary.">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-2xl font-semibold text-slate-900 dark:text-slate-100">{summary.total}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Records</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400">{summary.complete}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Completed</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-2xl font-semibold text-amber-600 dark:text-amber-400">{summary.open}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Open</p>
            </div>
          </div>
          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
            <Timer className="mt-0.5 h-4 w-4 shrink-0" />
            Two punches per day: one check-in and one check-out. Both follow the school GPS/QR verification policy.
          </p>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title="Attendance history" description="Filter by date.">
          <div className="grid gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:grid-cols-3">
            <div>
              <Label>From</Label>
              <Input type="date" value={filters.dateFrom} onChange={(e) => { setFilters((f) => ({ ...f, dateFrom: e.target.value })); setPage(1); }} />
            </div>
            <div>
              <Label>To</Label>
              <Input type="date" value={filters.dateTo} onChange={(e) => { setFilters((f) => ({ ...f, dateTo: e.target.value })); setPage(1); }} />
            </div>
          </div>

          {historyQuery.isLoading ? (
            <LoadingState label="Loading history…" />
          ) : historyQuery.isError ? (
            <ErrorState message={getErrorMessage(historyQuery.error)} onRetry={() => historyQuery.refetch()} />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Check-in</TableHead>
                    <TableHead>Check-out</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Verified</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.length === 0 ? (
                    <TableEmpty colSpan={5} children="No attendance yet — your check-ins will appear here." />
                  ) : (
                    history.map((record) => (
                      <TableRow key={record.id}>
                        <TableCell>{formatDate(record.attendanceDate)}</TableCell>
                        <TableCell>{record.checkInAt ? formatTime(record.checkInAt) : '—'}</TableCell>
                        <TableCell>{record.checkOutAt ? formatTime(record.checkOutAt) : '—'}</TableCell>
                        <TableCell><StaffStatusBadge status={record.status ?? 'NOT_STARTED'} /></TableCell>
                        <TableCell>{record.gpsVerified || record.qrVerified ? 'Verified' : '—'}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <Pagination page={historyQuery.data?.meta.page ?? page} pageSize={PAGE_SIZE} total={historyQuery.data?.meta.total ?? 0} onPageChange={setPage} />
            </>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
