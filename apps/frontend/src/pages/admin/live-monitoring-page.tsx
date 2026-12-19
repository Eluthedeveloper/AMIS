import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  MapPin,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { attendanceService } from '@/services/attendance.service';
import { PageHeader, StatCard, SectionCard } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { StatusBadge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableEmpty,
} from '@/components/ui/table';
import { LoadingState, ErrorState } from '@/components/ui/feedback';
import { getErrorMessage, toDateInput , formatTime, formatClock} from '@/lib/utils';
import type { AttendanceStatus } from '@/types';

const STATUSES: AttendanceStatus[] = [
  'SCHEDULED',
  'PENDING_REVIEW',
  'ON_TIME',
  'LATE',
  'MISSED',
  'MISSING_SIGN_OUT',
  'COMPLETED',
  'CANCELLED',
];

export default function LiveMonitoringPage() {
  const today = toDateInput(new Date());
  const [date, setDate] = useState(today);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'live', date],
    queryFn: () => attendanceService.liveMonitoring(date),
    refetchInterval: date === today ? 30_000 : false,
  });

  const monitor = useMutation({
    mutationFn: () => attendanceService.runMonitor(),
    onSuccess: (result) => {
      toast.success(
        `Monitor complete — ${result.missed.marked} missed lecture(s), ${result.signOuts.marked} missing sign-out(s) flagged.`,
      );
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const rows = useMemo(() => {
    if (!data) return [];
    const term = search.trim().toLowerCase();
    return data.rows.filter((row) => {
      if (status && row.status !== status) return false;
      if (!term) return true;
      return [row.teacherName, row.subjectName, row.gradeName, row.sectionName, row.classroomName]
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [data, status, search]);

  return (
    <div>
      <PageHeader
        title="Live lecture monitoring"
        description="Server-side view of every lecture for the selected day. Refreshes automatically."
        actions={
          <>
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value || today)}
              className="w-auto"
            />
            <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} /> Refresh
            </Button>
            <Button onClick={() => monitor.mutate()} disabled={monitor.isPending}>
              <Zap className="h-4 w-4" /> Run monitor
            </Button>
          </>
        }
      />

      {isLoading && <LoadingState label="Loading live monitoring…" />}
      {isError && <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />}

      {data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard title="Scheduled" value={data.summary.scheduled} icon={<Clock className="h-5 w-5" />} />
            <StatCard
              title="Started"
              value={data.summary.started}
              tone="success"
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <StatCard
              title="Completed"
              value={data.summary.completed}
              tone="success"
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <StatCard
              title="Late"
              value={data.summary.late}
              tone="warning"
              icon={<ShieldAlert className="h-5 w-5" />}
            />
            <StatCard
              title="Without sign-in"
              value={data.summary.missingSignIn}
              tone="danger"
              icon={<ShieldAlert className="h-5 w-5" />}
            />
          </div>

          <SectionCard
            title="Lecture board"
            description={`${rows.length} of ${data.rows.length} lectures shown`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
                  <Input
                    placeholder="Search teacher, subject, class…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-9 w-56 pl-8"
                  />
                </div>
                <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-40">
                  <option value="">All statuses</option>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, ' ')}
                    </option>
                  ))}
                </Select>
              </div>
            }
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Sign-in</TableHead>
                  <TableHead>Sign-out</TableHead>
                  <TableHead>Verification</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 && <TableEmpty colSpan={8}>No lectures match these filters.</TableEmpty>}
                {rows.map((row) => (
                  <TableRow key={row.scheduleId} className={row.missingSignIn ? 'bg-red-50/40' : undefined}>
                    <TableCell className="font-medium text-slate-800 dark:text-slate-100">
                      {formatClock(row.startTime)}
                      <span className="text-slate-400 dark:text-slate-500"> – </span>
                      {formatClock(row.endTime)}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-slate-800 dark:text-slate-100">{row.teacherName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
                        {row.employeeId ?? row.teacherId.slice(0, 8)}
                        {row.substituteTeacherId ? ' · substitute' : ''}
                      </div>
                    </TableCell>
                    <TableCell>{row.subjectName}</TableCell>
                    <TableCell>
                      <div>{row.gradeName} {row.sectionName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">{row.classroomName}</div>
                    </TableCell>
                    <TableCell>
                      {row.actualStart ? (
                        <div>
                          <div className="text-slate-800 dark:text-slate-100">{formatTime(row.actualStart)}</div>
                          {row.lateMinutes ? (
                            <div className="text-xs text-amber-600">{row.lateMinutes}m late</div>
                          ) : (
                            <div className="text-xs text-emerald-600">On time</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 dark:text-slate-500">Not signed in</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {row.actualEnd ? (
                        <div>
                          <div className="text-slate-800 dark:text-slate-100">{formatTime(row.actualEnd)}</div>
                          {row.earlyLeaveMinutes ? (
                            <div className="text-xs text-orange-600">{row.earlyLeaveMinutes}m early</div>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className={
                            row.gpsVerified
                              ? 'inline-flex items-center gap-1 text-emerald-600'
                              : 'inline-flex items-center gap-1 text-slate-400 dark:text-slate-500'
                          }
                        >
                          <MapPin className="h-3.5 w-3.5" /> GPS
                        </span>
                        <span
                          className={
                            row.qrVerified
                              ? 'inline-flex items-center gap-1 text-emerald-600'
                              : 'inline-flex items-center gap-1 text-slate-400 dark:text-slate-500'
                          }
                        >
                          <QrCode className="h-3.5 w-3.5" /> QR
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>
        </div>
      )}
    </div>
  );
}
