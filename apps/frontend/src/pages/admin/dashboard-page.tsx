import { chartColors } from '@/components/charts/chart-primitives';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen, CalendarDays, Clock3, Percent, RefreshCw, UserCheck, UserX, Users } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { adminService } from '@/services/admin.service';
import { reportsService } from '@/services/reports.service';
import { academicService } from '@/services/academic.service';
import { PageHeader, StatCard, SectionCard } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableEmpty } from '@/components/ui/table';
import { ErrorState, LoadingState } from '@/components/ui/feedback';
import { formatDate, getErrorMessage, toDateInput , formatClock} from '@/lib/utils';
import { AttendanceDistributionChart, AttendanceTrendChart, TeacherPerformanceChart } from '@/components/charts/attendance-charts';


type RangeKey = '7d' | '30d' | 'custom';

export default function AdminDashboardPage() {
  const today = toDateInput(new Date());
  const [date, setDate] = useState(today);
  const [range, setRange] = useState<RangeKey>('7d');
  const [dateFrom, setDateFrom] = useState(toDateInput(subDays(new Date(), 6)));
  const [dateTo, setDateTo] = useState(today);

  const effectiveFrom = range === '7d' ? toDateInput(subDays(new Date(), 6)) : range === '30d' ? toDateInput(subDays(new Date(), 29)) : dateFrom;
  const effectiveTo = range === 'custom' ? dateTo : today;

  const dashboardQuery = useQuery({
    queryKey: ['admin', 'dashboard', date],
    queryFn: () => adminService.dashboard(date),
    refetchInterval: date === today ? 30_000 : false,
  });
  const lookupQuery = useQuery({ queryKey: ['academic', 'lookup'], queryFn: academicService.lookup, staleTime: 60_000 });
  const reportQuery = useQuery({
    queryKey: ['reports', 'attendance', 'admin-dashboard', effectiveFrom, effectiveTo],
    queryFn: () => reportsService.attendance({ dateFrom: effectiveFrom, dateTo: effectiveTo }),
  });

  const data = dashboardQuery.data;
  const report = reportQuery.data;
  const totalClasses = lookupQuery.data?.classrooms?.length ?? null;

  const presentToday = useMemo(() => (data?.live ?? []).filter((r) => Boolean(r.actualStart) && r.status !== 'MISSED').length, [data]);
  const absentToday = data?.lecturesWithoutSignIn ?? 0;
  const lateToday = data?.lateLectures ?? 0;
  const attendanceRate = data?.averageLectureAttendancePercentage ?? null;

  const trendData = useMemo(() => {
    const rows = report?.rows ?? [];
    const byDate = new Map<string, { total: number; attended: number }>();
    const start = new Date(effectiveFrom + 'T00:00:00');
    const end = new Date(effectiveTo + 'T00:00:00');
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) byDate.set(toDateInput(d), { total: 0, attended: 0 });
    for (const row of rows) {
      const key = String(row.lectureDate).slice(0, 10);
      const bucket = byDate.get(key) ?? { total: 0, attended: 0 };
      bucket.total += 1;
      if (row.actualStart && !['MISSED', 'MISSING_SIGN_OUT'].includes(row.status)) bucket.attended += 1;
      byDate.set(key, bucket);
    }
    return Array.from(byDate.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([key, v]) => ({
      label: format(new Date(key + 'T00:00:00'), 'MMM d'),
      attendanceRate: v.total > 0 ? Math.round((v.attended / v.total) * 1000) / 10 : null,
      total: v.total,
    }));
  }, [report?.rows, effectiveFrom, effectiveTo]);

  const distribution = useMemo(() => {
    const s = report?.summary;
    if (!s) return [];
    return [
      { name: 'On time', value: s.onTime, color: chartColors.emerald },
      { name: 'Late', value: s.late, color: chartColors.amber },
      { name: 'Missed', value: s.missed, color: chartColors.rose },
      { name: 'Missing sign-out', value: s.missingSignOut, color: '#fb7185' },
      { name: 'Completed', value: Math.max(0, s.completed - s.onTime), color: chartColors.sky },
    ].filter((d) => d.value > 0);
  }, [report?.summary]);

  const teacherPerformance = useMemo(() => {
    return [...(report?.byTeacher ?? [])]
      .map((t) => {
        const expected = t.attended + t.missed;
        const rate = expected > 0 ? Math.round((t.attended / expected) * 1000) / 10 : (t.total > 0 ? 0 : 0);
        return { name: t.teacherName.split(' ').slice(0, 2).join(' '), attendanceRate: rate, attended: t.attended, missed: t.missed, late: t.late, total: t.total };
      })
      .sort((a, b) => b.attendanceRate - a.attendanceRate)
      .slice(0, 8);
  }, [report?.byTeacher]);

  const onRefresh = () => { void dashboardQuery.refetch(); void reportQuery.refetch(); void lookupQuery.refetch(); };
  const refreshing = dashboardQuery.isFetching || reportQuery.isFetching;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Dashboard"
        description="Institution-wide attendance overview, live lecture status, and performance trends."
        actions={
          <>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value || today)} className="w-auto" />
            <Button variant="outline" onClick={onRefresh} disabled={refreshing}>
              <RefreshCw className={refreshing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} /> Refresh
            </Button>
          </>
        }
      />

      {dashboardQuery.isLoading && <LoadingState label="Loading dashboard…" />}
      {dashboardQuery.isError && <ErrorState message={getErrorMessage(dashboardQuery.error)} onRetry={onRefresh} />}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
            <StatCard title="Total teachers" value={data.totalTeachers} hint="Active teaching staff" icon={<Users className="h-5 w-5" />} tone="info" />
            <StatCard title="Total classes" value={totalClasses ?? '—'} hint="Configured classrooms" icon={<BookOpen className="h-5 w-5" />} />
            <StatCard title="Present today" value={presentToday} hint="Signed in / attended" icon={<UserCheck className="h-5 w-5" />} tone="success" />
            <StatCard title="Absent today" value={absentToday} hint="No sign-in recorded" icon={<UserX className="h-5 w-5" />} tone="danger" />
            <StatCard title="Late check-ins" value={lateToday} hint={`For ${formatDate(data.date)}`} icon={<Clock3 className="h-5 w-5" />} tone="warning" />
            <StatCard title="Attendance rate" value={attendanceRate !== null ? `${attendanceRate}%` : '—'} hint="Started vs scheduled today" icon={<Percent className="h-5 w-5" />} tone={attendanceRate !== null && attendanceRate < 70 ? 'warning' : 'success'} />
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Analytics period</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">Charts use real attendance records for the selected range.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-1">
                {(['7d', '30d', 'custom'] as const).map((k) => (
                  <button key={k} type="button" onClick={() => setRange(k)} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${range === k ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-500 dark:text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:text-slate-200'}`}>
                    {k === '7d' ? '7 days' : k === '30d' ? '30 days' : 'Custom'}
                  </button>
                ))}
              </div>
              {range === 'custom' && (
                <>
                  <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-auto" />
                  <span className="text-xs text-slate-400 dark:text-slate-500">to</span>
                  <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-auto" />
                </>
              )}
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <AttendanceTrendChart data={trendData} loading={reportQuery.isLoading} title="Attendance trend" description={`Institution attendance rate from ${formatDate(effectiveFrom)} to ${formatDate(effectiveTo)}.`} />
            </div>
            <AttendanceDistributionChart data={distribution} loading={reportQuery.isLoading} title="Status distribution" description="Breakdown of attendance records in the selected period." centerLabel={report?.summary ? `${report.summary.total} records` : undefined} />
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <TeacherPerformanceChart data={teacherPerformance} loading={reportQuery.isLoading} title="Teacher performance" description="Top teachers by attendance rate in the selected period." />
            </div>
            <SectionCard title="Needs attention" description="Items requiring administrative follow-up">
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {[
                  { label: 'Without sign-in', value: data.lecturesWithoutSignIn, tone: 'text-rose-600 bg-rose-50', to: '/admin/missed' },
                  { label: 'Late lectures', value: data.lateLectures, tone: 'text-amber-700 bg-amber-50', to: '/admin/monitoring' },
                  { label: 'Missed lectures', value: data.missedLectures, tone: 'text-rose-600 bg-rose-50', to: '/admin/missed' },
                  { label: 'Missing sign-out', value: data.live.filter((r) => r.status === 'MISSING_SIGN_OUT').length, tone: 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800', to: '/admin/monitoring' },
                ].map((item) => (
                  <Link key={item.label} to={item.to} className="flex items-center justify-between px-5 py-3.5 transition-colors hover:bg-slate-50 dark:bg-slate-950">
                    <span className="text-sm text-slate-600 dark:text-slate-300">{item.label}</span>
                    <span className={`inline-flex min-w-7 items-center justify-center rounded-full px-2 py-0.5 text-xs font-semibold ${item.tone}`}>{item.value}</span>
                  </Link>
                ))}
              </div>
              {data.lecturesWithoutSignIn === 0 && data.lateLectures === 0 && data.missedLectures === 0 && (
                <div className="px-5 pb-4"><p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700">No urgent attendance issues for the selected day.</p></div>
              )}
            </SectionCard>
          </div>

          <SectionCard
            title="Today's lectures"
            description={`${data.live.length} scheduled for ${formatDate(data.date)} · ${presentToday} with sign-in recorded`}
            actions={<Link to="/admin/monitoring" className="inline-flex items-center gap-1 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:text-slate-100">Open monitoring <ArrowRight className="h-3.5 w-3.5" /></Link>}
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.live.length === 0 && <TableEmpty colSpan={5}>No lectures scheduled for this day.</TableEmpty>}
                {data.live.slice(0, 10).map((row) => (
                  <TableRow key={row.scheduleId}>
                    <TableCell className="font-medium text-slate-800 dark:text-slate-100"><div className="flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />{formatClock(row.startTime)} – {formatClock(row.endTime)}</div></TableCell>
                    <TableCell><div className="font-medium text-slate-800 dark:text-slate-100">{row.teacherName}</div>{row.substituteTeacherId && <span className="text-xs text-amber-600">Substitute assigned</span>}</TableCell>
                    <TableCell>{row.subjectName}</TableCell>
                    <TableCell>{row.gradeName} {row.sectionName}</TableCell>
                    <TableCell><StatusBadge status={row.status} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>
        </>
      )}
    </div>
  );
}
