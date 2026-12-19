import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { attendanceService } from '@/services/attendance.service';
import { PageHeader, Pagination, SectionCard, StatCard } from '@/components/ui/misc';
import { Input, Label, Select } from '@/components/ui/input';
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
import { ErrorState, LoadingState } from '@/components/ui/feedback';
import { getErrorMessage, toDateInput , formatTime} from '@/lib/utils';

const PAGE_SIZE = 15;

function monthStart() {
  const now = new Date();
  return toDateInput(new Date(now.getFullYear(), now.getMonth(), 1));
}

export default function TeacherAttendancePage() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    dateFrom: monthStart(),
    dateTo: toDateInput(new Date()),
    status: '',
  });

  const params = {
    page,
    pageSize: PAGE_SIZE,
    dateFrom: filters.dateFrom || undefined,
    dateTo: filters.dateTo || undefined,
    status: filters.status || undefined,
  };

  const historyQuery = useQuery({
    queryKey: ['teacher', 'attendance', params],
    queryFn: () => attendanceService.myHistory(params),
  });
  const statsQuery = useQuery({
    queryKey: ['teacher', 'stats'],
    queryFn: () => attendanceService.myStats(),
  });

  const stats = statsQuery.data;

  return (
    <div>
      <PageHeader
        title="My attendance"
        description="Review your recorded lecture attendance and verification results."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard title="Total lectures" value={stats?.total ?? '—'} icon={<CalendarCheck className="h-5 w-5" />} />
        <StatCard title="On time" value={stats?.onTime ?? '—'} tone="success" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard title="Late" value={stats?.late ?? '—'} tone="warning" icon={<Clock className="h-5 w-5" />} />
        <StatCard title="Missed" value={stats?.missed ?? '—'} tone="danger" icon={<XCircle className="h-5 w-5" />} />
        <StatCard
          title="Attendance rate"
          value={stats?.attendancePercentage !== null && stats ? `${stats.attendancePercentage}%` : '—'}
          tone="info"
        />
      </div>

      <SectionCard title="Attendance history" description="Filter by date and status.">
        <div className="grid gap-3 border-b border-slate-100 dark:border-slate-800 p-4 sm:grid-cols-3">
          <div>
            <Label>From</Label>
            <Input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => {
                setFilters({ ...filters, dateFrom: e.target.value });
                setPage(1);
              }}
            />
          </div>
          <div>
            <Label>To</Label>
            <Input
              type="date"
              value={filters.dateTo}
              onChange={(e) => {
                setFilters({ ...filters, dateTo: e.target.value });
                setPage(1);
              }}
            />
          </div>
          <div>
            <Label>Status</Label>
            <Select
              value={filters.status}
              onChange={(e) => {
                setFilters({ ...filters, status: e.target.value });
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="ON_TIME">On time</option>
              <option value="LATE">Late</option>
              <option value="COMPLETED">Completed</option>
              <option value="MISSED">Missed</option>
              <option value="MISSING_SIGN_OUT">Missing sign-out</option>
              <option value="PENDING_REVIEW">Pending review</option>
            </Select>
          </div>
        </div>

        {historyQuery.isLoading && <LoadingState label="Loading attendance…" />}
        {historyQuery.isError && (
          <ErrorState message={getErrorMessage(historyQuery.error)} onRetry={() => historyQuery.refetch()} />
        )}

        {historyQuery.data && (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Scheduled</TableHead>
                  <TableHead>Sign in</TableHead>
                  <TableHead>Sign out</TableHead>
                  <TableHead>Late</TableHead>
                  <TableHead>Verified</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historyQuery.data.items.length === 0 && (
                  <TableEmpty colSpan={9}>No attendance records for this period.</TableEmpty>
                )}
                {historyQuery.data.items.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium text-slate-800 dark:text-slate-100">{row.lectureDate}</TableCell>
                    <TableCell>{row.subjectName}</TableCell>
                    <TableCell>
                      {row.gradeName} {row.sectionName}
                      <div className="text-xs text-slate-400 dark:text-slate-500">{row.classroomName}</div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
                      {row.scheduledStart ? formatTime(row.scheduledStart) : '—'}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
                      {row.actualStart ? formatTime(row.actualStart) : '—'}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
                      {row.actualEnd ? formatTime(row.actualEnd) : '—'}
                    </TableCell>
                    <TableCell>{row.lateMinutes ? `${row.lateMinutes}m` : '—'}</TableCell>
                    <TableCell className="text-xs">
                      <span className={row.gpsVerified ? 'text-emerald-600' : 'text-slate-400 dark:text-slate-500'}>GPS </span>
                      <span className={row.qrVerified ? 'text-emerald-600' : 'text-slate-400 dark:text-slate-500'}>QR</span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {historyQuery.data.meta.total > PAGE_SIZE && (
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={historyQuery.data.meta.total}
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </SectionCard>
    </div>
  );
}
