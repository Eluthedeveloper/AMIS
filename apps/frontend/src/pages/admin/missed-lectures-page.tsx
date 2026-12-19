import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, CheckCircle2, Filter, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { adminService } from '@/services/admin.service';
import { PageHeader, SectionCard, Pagination } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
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
import { formatDate, getErrorMessage , formatClock} from '@/lib/utils';
import type { MissedAlert } from '@/types';

const PAGE_SIZE = 20;

const alertTone: Record<string, string> = {
  OPEN: 'border-amber-200 bg-amber-50 text-amber-700',
  RESOLVED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  DISMISSED: 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 dark:text-slate-500',
};

export default function MissedLecturesPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('OPEN');
  const [type, setType] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<MissedAlert | null>(null);
  const [decision, setDecision] = useState<'RESOLVED' | 'DISMISSED' | 'OPEN'>('RESOLVED');
  const [comment, setComment] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'missed', { status, type, dateFrom, dateTo, page }],
    queryFn: () =>
      adminService.missedLectures({
        page,
        pageSize: PAGE_SIZE,
        status: status || undefined,
        type: type || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      }),
  });

  const resolve = useMutation({
    mutationFn: () =>
      adminService.resolveMissed(selected!.id, {
        status: decision,
        adminComment: comment || undefined,
      }),
    onSuccess: () => {
      toast.success('Alert updated');
      setSelected(null);
      setComment('');
      queryClient.invalidateQueries({ queryKey: ['admin', 'missed'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const openResolve = (alert: MissedAlert) => {
    setSelected(alert);
    setDecision(alert.status === 'OPEN' ? 'RESOLVED' : 'RESOLVED');
    setComment(alert.adminComment ?? '');
  };

  return (
    <div>
      <PageHeader
        title="Missed lectures"
        description="Automatically detected missing sign-ins, late sign-ins and missing sign-outs."
      />

      <SectionCard
        title="Alerts"
        description={`${data?.meta.total ?? 0} alert(s) found`}
        actions={
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <Label className="mb-1 text-xs">Status</Label>
              <Select
                className="h-9 w-36"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All</option>
                <option value="OPEN">Open</option>
                <option value="RESOLVED">Resolved</option>
                <option value="DISMISSED">Dismissed</option>
              </Select>
            </div>
            <div>
              <Label className="mb-1 text-xs">Type</Label>
              <Select
                className="h-9 w-44"
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All types</option>
                <option value="MISSED_SIGN_IN">Missed sign-in</option>
                <option value="LATE_SIGN_IN">Late sign-in</option>
                <option value="MISSING_SIGN_OUT">Missing sign-out</option>
              </Select>
            </div>
            <div>
              <Label className="mb-1 text-xs">From</Label>
              <Input
                type="date"
                className="h-9 w-40"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div>
              <Label className="mb-1 text-xs">To</Label>
              <Input
                type="date"
                className="h-9 w-40"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setStatus('');
                setType('');
                setDateFrom('');
                setDateTo('');
                setPage(1);
              }}
            >
              <Filter className="h-4 w-4" /> Clear
            </Button>
          </div>
        }
      >
        {isLoading && <LoadingState label="Loading alerts…" />}
        {isError && <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />}
        {data && (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Lecture</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Message</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.length === 0 && <TableEmpty colSpan={7}>No alerts match these filters.</TableEmpty>}
                {data.items.map((alert) => (
                  <TableRow key={alert.id}>
                    <TableCell className="font-medium text-slate-800 dark:text-slate-100">
                      {formatDate(alert.lectureDate, 'MMM d, yyyy')}
                      <div className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
                        {formatClock(alert.startTime)}–{formatClock(alert.endTime)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-slate-800 dark:text-slate-100">{alert.teacherName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">{alert.employeeId}</div>
                    </TableCell>
                    <TableCell>
                      <div>{alert.subjectName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
                        {alert.gradeName} {alert.sectionName} · {alert.classroomName}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400 dark:text-slate-500">
                        {alert.type.replace(/_/g, ' ')}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge className={alertTone[alert.status] ?? alertTone.OPEN}>{alert.status}</Badge>
                    </TableCell>
                    <TableCell className="max-w-[280px] whitespace-normal text-slate-600 dark:text-slate-300">
                      {alert.message}
                      {alert.adminComment && (
                        <div className="mt-1 text-xs text-slate-400 dark:text-slate-500">Admin: {alert.adminComment}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => openResolve(alert)}>
                        Review
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={data.meta.total}
              onPageChange={setPage}
            />
          </>
        )}
      </SectionCard>

      <Dialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Review alert"
        description={selected ? `${selected.teacherName} · ${selected.subjectName} · ${selected.lectureDate}` : undefined}
        footer={
          <>
            <Button variant="outline" onClick={() => setSelected(null)}>
              Cancel
            </Button>
            <Button onClick={() => resolve.mutate()} disabled={resolve.isPending}>
              {resolve.isPending ? 'Saving…' : 'Save decision'}
            </Button>
          </>
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-slate-600 dark:text-slate-300">
              <p className="font-medium text-slate-800 dark:text-slate-100">{selected.message}</p>
              {selected.type && (
                <p className="mt-1 text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  {selected.type.replace(/_/g, ' ')}
                </p>
              )}
            </div>
            <div>
              <Label>Decision</Label>
              <Select value={decision} onChange={(e) => setDecision(e.target.value as typeof decision)}>
                <option value="RESOLVED">Resolve alert</option>
                <option value="DISMISSED">Dismiss alert</option>
                <option value="OPEN">Re-open alert</option>
              </Select>
            </div>
            <div>
              <Label>Admin comment</Label>
              <Textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Optional note for the audit trail…"
              />
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Resolve keeps history
              </span>
              <span className="inline-flex items-center gap-1">
                <XCircle className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" /> Dismiss marks as not actionable
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500">
              <CalendarClock className="h-3.5 w-3.5" /> Created {formatDate(selected.createdAt)}
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
