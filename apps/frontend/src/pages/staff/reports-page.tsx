import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileBarChart } from 'lucide-react';
import { staffAttendanceService } from '@/services/staff.service';
import { PageHeader, SectionCard, StatCard } from '@/components/ui/misc';
import { StaffStatusBadge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableEmpty } from '@/components/ui/table';
import { ErrorState, LoadingState } from '@/components/ui/feedback';
import { formatDate, formatTime, getErrorMessage, toDateInput } from '@/lib/utils';

function monthStart() {
  const now = new Date();
  return toDateInput(new Date(now.getFullYear(), now.getMonth(), 1));
}

export default function StaffReportsPage() {
  const [dateFrom, setDateFrom] = useState(monthStart());
  const [dateTo, setDateTo] = useState(toDateInput(new Date()));

  const query = useQuery({
    queryKey: ['reports', 'staff-attendance', dateFrom, dateTo],
    queryFn: () => staffAttendanceService.adminHistory({ dateFrom, dateTo, page: 1, pageSize: 10000 }),
  });

  const rows = query.data?.items ?? [];
  const completed = rows.filter((r) => r.status === 'CHECKED_OUT').length;
  const open = rows.filter((r) => r.status === 'CHECKED_IN').length;

  return (
    <div>
      <PageHeader title="Staff attendance report" description="Daily check-in/check-out records for non-teaching employees." />

      <SectionCard title="Filters" className="mb-6">
        <div className="grid gap-3 p-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">From</label>
            <input type="date" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">To</label>
            <input type="date" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
        </div>
      </SectionCard>

      {query.isLoading ? (
        <LoadingState label="Building staff report…" />
      ) : query.isError ? (
        <ErrorState message={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard title="Records" value={rows.length} icon={<FileBarChart className="h-5 w-5" />} />
            <StatCard title="Completed" value={completed} tone="success" />
            <StatCard title="Open" value={open} tone="warning" />
          </div>
          <SectionCard title="Staff attendance detail" description={`${rows.length} record(s)`}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Staff</TableHead>
                  <TableHead>Employee ID</TableHead>
                  <TableHead>Check-in</TableHead>
                  <TableHead>Check-out</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Verified</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableEmpty colSpan={7}>No staff attendance records for this period.</TableEmpty>
                ) : (
                  rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>{formatDate(r.attendanceDate)}</TableCell>
                      <TableCell>{r.staffName}</TableCell>
                      <TableCell>{r.employeeId}</TableCell>
                      <TableCell>{r.checkInAt ? formatTime(r.checkInAt) : '—'}</TableCell>
                      <TableCell>{r.checkOutAt ? formatTime(r.checkOutAt) : '—'}</TableCell>
                      <TableCell><StaffStatusBadge status={r.status} /></TableCell>
                      <TableCell>{r.gpsVerified || r.qrVerified ? 'Verified' : '—'}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </SectionCard>
        </div>
      )}
    </div>
  );
}
