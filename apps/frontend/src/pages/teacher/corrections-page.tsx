import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FilePenLine, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { correctionsService } from '@/services/misc.service';
import { schedulesService } from '@/services/schedules.service';
import { PageHeader, SectionCard } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Input, Label, Select, Textarea, FieldError } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback';
import { DAY_NAMES } from '@/lib/constants';
import { formatDate, getErrorMessage, toDateInput , formatClock} from '@/lib/utils';

const correctionStatusStyles: Record<string, string> = {
  PENDING: 'border-amber-200 bg-amber-50 text-amber-700',
  APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  REJECTED: 'border-red-200 bg-red-50 text-red-700',
  INFO_REQUESTED: 'border-blue-200 bg-blue-50 text-blue-700',
};

interface FormState {
  scheduleId: string;
  lectureDate: string;
  requestedStatus: string;
  reason: string;
  evidenceUrl: string;
}

const emptyForm = (): FormState => ({
  scheduleId: '',
  lectureDate: toDateInput(new Date()),
  requestedStatus: 'MISSED',
  reason: '',
  evidenceUrl: '',
});

export default function TeacherCorrectionsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [touched, setTouched] = useState(false);

  const listQuery = useQuery({
    queryKey: ['corrections', 'mine'],
    queryFn: () => correctionsService.mine(),
  });
  const weekQuery = useQuery({
    queryKey: ['teacher', 'week-schedule'],
    queryFn: () => schedulesService.weekSchedule(),
  });

  const schedules = useMemo(
    () => [...(weekQuery.data ?? [])].sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime)),
    [weekQuery.data],
  );

  const createMutation = useMutation({
    mutationFn: () =>
      correctionsService.create({
        scheduleId: form.scheduleId,
        lectureDate: form.lectureDate,
        requestedStatus: form.requestedStatus,
        reason: form.reason.trim(),
        evidenceUrl: form.evidenceUrl.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Correction request submitted');
      setOpen(false);
      setForm(emptyForm());
      setTouched(false);
      queryClient.invalidateQueries({ queryKey: ['corrections'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const reasonError = form.reason.trim().length < 10 ? 'Provide at least 10 characters.' : '';
  const scheduleError = !form.scheduleId ? 'Select a lecture schedule.' : '';
  const dateError = !form.lectureDate ? 'Choose the lecture date.' : '';
  const dayMismatch = (() => {
    const schedule = schedules.find((s) => s.id === form.scheduleId);
    if (!schedule || !form.lectureDate) return false;
    const day = new Date(`${form.lectureDate}T12:00:00`).getDay();
    return day !== schedule.dayOfWeek;
  })();

  const submit = () => {
    setTouched(true);
    if (reasonError || scheduleError || dateError) return;
    createMutation.mutate();
  };

  return (
    <div>
      <PageHeader
        title="Correction requests"
        description="Ask an administrator to correct an attendance record you believe is wrong."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> New request
          </Button>
        }
      />

      <SectionCard title="My requests" description="Track the status of your submitted corrections.">
        {listQuery.isLoading && <LoadingState label="Loading requests…" />}
        {listQuery.isError && (
          <ErrorState message={getErrorMessage(listQuery.error)} onRetry={() => listQuery.refetch()} />
        )}
        {listQuery.data && listQuery.data.length === 0 && (
          <EmptyState
            icon={<FilePenLine className="h-6 w-6" />}
            title="No correction requests"
            description="Submit a request if an attendance record is incorrect."
          />
        )}
        {listQuery.data && listQuery.data.length > 0 && (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {listQuery.data.map((request) => (
              <div key={request.id} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {request.subjectName ?? 'Lecture'} · {formatDate(request.lectureDate)}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
                      Requested status: <span className="font-medium">{request.requestedStatus.replace(/_/g, ' ')}</span>
                    </p>
                  </div>
                  <Badge className={correctionStatusStyles[request.status] ?? 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300'}>
                    {request.status.replace(/_/g, ' ')}
                  </Badge>
                </div>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{request.reason}</p>
                {request.adminResponse && (
                  <div className="mt-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-slate-600 dark:text-slate-300">
                    <span className="font-medium text-slate-700 dark:text-slate-200">Admin response: </span>
                    {request.adminResponse}
                  </div>
                )}
                <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">Submitted {formatDate(request.createdAt)}</p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <Dialog
        open={open}
        onClose={() => {
          if (!createMutation.isPending) setOpen(false);
        }}
        title="New correction request"
        description="Select the affected lecture and explain what should be corrected."
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={createMutation.isPending}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Submitting…' : 'Submit request'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <Label>Lecture schedule *</Label>
            <Select
              value={form.scheduleId}
              onChange={(e) => setForm({ ...form, scheduleId: e.target.value })}
            >
              <option value="">Select a lecture</option>
              {schedules.map((schedule) => (
                <option key={schedule.id} value={schedule.id}>
                  {DAY_NAMES[schedule.dayOfWeek]} {formatClock(schedule.startTime)} · {schedule.subjectName} · {schedule.gradeName}{' '}
                  {schedule.sectionName}
                </option>
              ))}
            </Select>
            {touched && scheduleError && <FieldError message={scheduleError} />}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Lecture date *</Label>
              <Input
                type="date"
                value={form.lectureDate}
                onChange={(e) => setForm({ ...form, lectureDate: e.target.value })}
              />
              {touched && dateError && <FieldError message={dateError} />}
              {dayMismatch && (
                <p className="mt-1 text-xs text-amber-600">
                  Heads up: this date does not fall on the lecture's scheduled weekday.
                </p>
              )}
            </div>
            <div>
              <Label>Requested status</Label>
              <Select
                value={form.requestedStatus}
                onChange={(e) => setForm({ ...form, requestedStatus: e.target.value })}
              >
                <option value="ON_TIME">On time</option>
                <option value="LATE">Late</option>
                <option value="COMPLETED">Completed</option>
                <option value="MISSED">Missed</option>
                <option value="PENDING_REVIEW">Pending review</option>
              </Select>
            </div>
          </div>

          <div>
            <Label>Reason *</Label>
            <Textarea
              rows={4}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Explain what happened and why the record should change."
            />
            {touched && reasonError ? (
              <FieldError message={reasonError} />
            ) : (
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{form.reason.trim().length}/2000 characters</p>
            )}
          </div>

          <div>
            <Label>Evidence link (optional)</Label>
            <Input
              value={form.evidenceUrl}
              onChange={(e) => setForm({ ...form, evidenceUrl: e.target.value })}
              placeholder="https://…"
            />
          </div>

          <p className="text-xs text-slate-400 dark:text-slate-500">
            Statuses are reference values only; administrators make the final decision after review.
          </p>
        </div>
      </Dialog>
    </div>
  );
}
