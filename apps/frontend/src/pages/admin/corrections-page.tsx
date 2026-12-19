import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { correctionsService } from '@/services/misc.service';
import { PageHeader, SectionCard, Pagination } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Label, Select, Textarea } from '@/components/ui/input';
import { Badge, StatusBadge } from '@/components/ui/badge';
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
import { formatDate, getErrorMessage } from '@/lib/utils';
import type { CorrectionRequest } from '@/types';

const PAGE_SIZE = 20;

const requestTone: Record<string, string> = {
  PENDING: 'border-amber-200 bg-amber-50 text-amber-700',
  APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  REJECTED: 'border-red-200 bg-red-50 text-red-700',
  INFO_REQUESTED: 'border-blue-200 bg-blue-50 text-blue-700',
};

export default function AdminCorrectionsPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('PENDING');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<CorrectionRequest | null>(null);
  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED' | 'INFO_REQUESTED'>('APPROVED');
  const [response, setResponse] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'corrections', { status, page }],
    queryFn: () =>
      correctionsService.list({ page, pageSize: PAGE_SIZE, status: status || undefined }),
  });

  const review = useMutation({
    mutationFn: () =>
      correctionsService.review(selected!.id, {
        decision,
        adminResponse: response || undefined,
      }),
    onSuccess: () => {
      toast.success('Correction request reviewed');
      setSelected(null);
      setResponse('');
      queryClient.invalidateQueries({ queryKey: ['admin', 'corrections'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const openReview = (request: CorrectionRequest) => {
    setSelected(request);
    setDecision('APPROVED');
    setResponse('');
  };

  return (
    <div>
      <PageHeader
        title="Attendance corrections"
        description="Review teacher-submitted correction requests and update attendance records."
      />

      <SectionCard
        title="Requests"
        description={`${data?.meta.total ?? 0} request(s)`}
        actions={
          <Select
            className="h-9 w-44"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="INFO_REQUESTED">Info requested</option>
          </Select>
        }
      >
        {isLoading && <LoadingState label="Loading corrections…" />}
        {isError && <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />}
        {data && (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Lecture</TableHead>
                  <TableHead>Requested</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.length === 0 && <TableEmpty colSpan={7}>No correction requests found.</TableEmpty>}
                {data.items.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell className="font-medium text-slate-800 dark:text-slate-100">{request.teacherName}</TableCell>
                    <TableCell>
                      <div>{request.subjectName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
                        {formatDate(request.lectureDate, 'MMM d, yyyy')}
                        {request.gradeName ? ` · ${request.gradeName} ${request.sectionName}` : ''}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={request.requestedStatus} />
                    </TableCell>
                    <TableCell className="max-w-[260px] whitespace-normal text-slate-600 dark:text-slate-300">
                      {request.reason}
                      {request.evidenceUrl && (
                        <a
                          href={request.evidenceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 flex items-center gap-1 text-xs text-primary-700 hover:underline"
                        >
                          Evidence <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge className={requestTone[request.status] ?? requestTone.PENDING}>
                        {request.status.replace(/_/g, ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-slate-500 dark:text-slate-400 dark:text-slate-500">{formatDate(request.createdAt, 'MMM d, HH:mm')}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => openReview(request)}>
                        Review
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={page} pageSize={PAGE_SIZE} total={data.meta.total} onPageChange={setPage} />
          </>
        )}
      </SectionCard>

      <Dialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Review correction request"
        description={selected ? `${selected.teacherName} · ${selected.lectureDate}` : undefined}
        footer={
          <>
            <Button variant="outline" onClick={() => setSelected(null)}>
              Cancel
            </Button>
            <Button onClick={() => review.mutate()} disabled={review.isPending}>
              {review.isPending ? 'Saving…' : 'Submit decision'}
            </Button>
          </>
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="text-slate-500 dark:text-slate-400 dark:text-slate-500">Subject</div>
              <div className="font-medium text-slate-800 dark:text-slate-100">{selected.subjectName ?? '—'}</div>
              <div className="text-slate-500 dark:text-slate-400 dark:text-slate-500">Class</div>
              <div className="font-medium text-slate-800 dark:text-slate-100">
                {selected.gradeName ? `${selected.gradeName} ${selected.sectionName}` : '—'}
              </div>
              <div className="text-slate-500 dark:text-slate-400 dark:text-slate-500">Requested status</div>
              <div>
                <StatusBadge status={selected.requestedStatus} />
              </div>
              <div className="text-slate-500 dark:text-slate-400 dark:text-slate-500">Current status</div>
              <div>
                <Badge className={requestTone[selected.status] ?? requestTone.PENDING}>
                  {selected.status.replace(/_/g, ' ')}
                </Badge>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-slate-700 dark:text-slate-200">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">Reason</p>
              {selected.reason}
            </div>
            {selected.adminResponse && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 text-sm text-slate-600 dark:text-slate-300">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  Previous admin response
                </p>
                {selected.adminResponse}
              </div>
            )}
            <div>
              <Label>Decision</Label>
              <Select value={decision} onChange={(e) => setDecision(e.target.value as typeof decision)}>
                <option value="APPROVED">Approve and update attendance</option>
                <option value="REJECTED">Reject request</option>
                <option value="INFO_REQUESTED">Request more information</option>
              </Select>
            </div>
            <div>
              <Label>Response to teacher</Label>
              <Textarea
                value={response}
                onChange={(e) => setResponse(e.target.value)}
                placeholder="Explain your decision (optional)…"
              />
            </div>
            {decision === 'APPROVED' && (
              <p className="text-xs text-amber-600">
                Approving will update the stored attendance record and notify the teacher.
              </p>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
