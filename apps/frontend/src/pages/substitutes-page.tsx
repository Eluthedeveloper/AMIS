import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Repeat, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { schedulesService } from '@/services/schedules.service';
import { teachersService } from '@/services/teachers.service';
import { substitutesService } from '@/services/misc.service';
import { PageHeader, SectionCard } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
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
import { DAY_NAMES } from '@/lib/constants';
import { formatDate, getErrorMessage, toDateInput , formatClock} from '@/lib/utils';

function dayOfLocalDate(dateString: string): number {
  if (!dateString) return new Date().getDay();
  return new Date(`${dateString}T12:00:00Z`).getUTCDay();
}

export default function SubstitutesPage() {
  const queryClient = useQueryClient();
  const today = toDateInput(new Date());
  const [date, setDate] = useState(today);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ scheduleId: '', substituteTeacherId: '', reason: '' });
  const [removeId, setRemoveId] = useState<string | null>(null);

  const day = dayOfLocalDate(date);

  const assignmentsQuery = useQuery({
    queryKey: ['substitutes', date],
    queryFn: () => substitutesService.list({ date }),
  });

  const schedulesQuery = useQuery({
    queryKey: ['schedules', 'substitute-options', day],
    queryFn: () =>
      schedulesService.list({
        pageSize: 100,
        dayOfWeek: day,
        status: 'ACTIVE',
      }),
  });

  const teachersQuery = useQuery({
    queryKey: ['teachers', 'active'],
    queryFn: () => teachersService.list({ pageSize: 100, status: 'ACTIVE' }),
  });

  const assignments = assignmentsQuery.data ?? [];
  const schedules = schedulesQuery.data?.items ?? [];
  const teachers = teachersQuery.data?.items ?? [];

  const assignedScheduleIds = useMemo(
    () => new Set(assignments.map((a) => a.scheduleId)),
    [assignments],
  );
  const availableSchedules = schedules.filter((s) => !assignedScheduleIds.has(s.id));

  const createMutation = useMutation({
    mutationFn: () =>
      substitutesService.create({
        scheduleId: form.scheduleId,
        lectureDate: date,
        substituteTeacherId: form.substituteTeacherId,
        reason: form.reason || undefined,
      }),
    onSuccess: () => {
      toast.success('Substitute assigned');
      setCreateOpen(false);
      setForm({ scheduleId: '', substituteTeacherId: '', reason: '' });
      queryClient.invalidateQueries({ queryKey: ['substitutes'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const removeMutation = useMutation({
    mutationFn: () => substitutesService.remove(removeId!),
    onSuccess: () => {
      toast.success('Substitute assignment removed');
      setRemoveId(null);
      queryClient.invalidateQueries({ queryKey: ['substitutes'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <div>
      <PageHeader
        title="Substitute teachers"
        description="Assign a different teacher to a specific lecture date. The original teacher remains on record."
        actions={
          <>
            <Input
              type="date"
              className="w-auto"
              value={date}
              onChange={(e) => setDate(e.target.value || today)}
            />
            <Button onClick={() => setCreateOpen(true)} disabled={availableSchedules.length === 0}>
              <Plus className="h-4 w-4" /> Assign substitute
            </Button>
          </>
        }
      />

      <SectionCard
        title="Assignments"
        description={`${DAY_NAMES[day]}, ${formatDate(date, 'MMM d, yyyy')} · ${assignments.length} assignment(s)`}
      >
        {assignmentsQuery.isLoading && <LoadingState label="Loading assignments…" />}
        {assignmentsQuery.isError && (
          <ErrorState message={getErrorMessage(assignmentsQuery.error)} onRetry={() => assignmentsQuery.refetch()} />
        )}
        {assignmentsQuery.data && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Classroom</TableHead>
                <TableHead>Original teacher</TableHead>
                <TableHead>Substitute teacher</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignments.length === 0 && (
                <TableEmpty colSpan={7}>
                  No substitutes assigned for this date. Lectures scheduled: {schedules.length}.
                </TableEmpty>
              )}
              {assignments.map((assignment) => {
                const teacher = teachers.find((t) => t.id === assignment.substituteTeacherId);
                return (
                  <TableRow key={assignment.id}>
                    <TableCell className="font-medium text-slate-800 dark:text-slate-100">
                      {formatDate(assignment.lectureDate, 'MMM d, yyyy')}
                    </TableCell>
                    <TableCell>{assignment.subjectName}</TableCell>
                    <TableCell>{assignment.classroomName}</TableCell>
                    <TableCell>{assignment.originalTeacherName}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Repeat className="h-3.5 w-3.5 text-primary-600" />
                        {teacher?.fullName ?? assignment.substituteTeacherId.slice(0, 8)}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[240px] whitespace-normal text-slate-600 dark:text-slate-300">
                      {assignment.reason ?? '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" title="Remove" onClick={() => setRemoveId(assignment.id)}>
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </SectionCard>

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Assign substitute teacher"
        description={`${DAY_NAMES[day]} lectures on ${formatDate(date, 'MMM d, yyyy')}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createMutation.mutate()}
              disabled={createMutation.isPending || !form.scheduleId || !form.substituteTeacherId}
            >
              {createMutation.isPending ? 'Assigning…' : 'Assign substitute'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <Label>Lecture *</Label>
            <Select
              value={form.scheduleId}
              onChange={(e) => setForm({ ...form, scheduleId: e.target.value })}
            >
              <option value="">Select lecture</option>
              {availableSchedules.map((schedule) => (
                <option key={schedule.id} value={schedule.id}>
                  {formatClock(schedule.startTime)}–{formatClock(schedule.endTime)} · {schedule.subjectName} · {schedule.gradeName}{' '}
                  {schedule.sectionName} · {schedule.teacherName}
                </option>
              ))}
            </Select>
            {availableSchedules.length === 0 && (
              <p className="mt-1 text-xs text-amber-600">
                Every lecture on this day already has a substitute assignment.
              </p>
            )}
          </div>
          <div>
            <Label>Substitute teacher *</Label>
            <Select
              value={form.substituteTeacherId}
              onChange={(e) => setForm({ ...form, substituteTeacherId: e.target.value })}
            >
              <option value="">Select teacher</option>
              {teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.fullName} · {teacher.employeeId}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Reason</Label>
            <Textarea
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Sick leave, training, etc. (optional)"
            />
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(removeId)}
        onClose={() => setRemoveId(null)}
        onConfirm={() => removeMutation.mutate()}
        title="Remove substitute assignment"
        description="The lecture will revert to its original teacher for this date."
        confirmLabel="Remove"
        destructive
        loading={removeMutation.isPending}
      />
    </div>
  );
}
