import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, History, Pencil, Plus, Trash2, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { academicService } from '@/services/academic.service';
import { teachersService } from '@/services/teachers.service';
import { schedulesService } from '@/services/schedules.service';
import { PageHeader, SectionCard, Pagination } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { StateBadge } from '@/components/ui/badge';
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
import { DAY_NAMES, WEEK_ORDER } from '@/lib/constants';
import { formatDate, getErrorMessage, toDateInput , formatClock} from '@/lib/utils';
import type { Schedule } from '@/types';

const PAGE_SIZE = 20;

interface ScheduleForm {
  academicYearId: string;
  semesterId: string;
  gradeId: string;
  sectionId: string;
  subjectId: string;
  teacherId: string;
  classroomId: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  effectiveFrom: string;
  effectiveTo: string;
}

const blankForm: ScheduleForm = {
  academicYearId: '',
  semesterId: '',
  gradeId: '',
  sectionId: '',
  subjectId: '',
  teacherId: '',
  classroomId: '',
  dayOfWeek: '1',
  startTime: '08:00',
  endTime: '09:30',
  effectiveFrom: toDateInput(new Date()),
  effectiveTo: '',
};

export default function SchedulesPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState({
    academicYearId: '',
    semesterId: '',
    gradeId: '',
    sectionId: '',
    teacherId: '',
    dayOfWeek: '',
    status: 'ACTIVE',
  });
  const [page, setPage] = useState(1);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Schedule | null>(null);
  const [form, setForm] = useState<ScheduleForm>(blankForm);

  const [cancelTarget, setCancelTarget] = useState<Schedule | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Schedule | null>(null);
  const [versionsTarget, setVersionsTarget] = useState<Schedule | null>(null);

  const [copyOpen, setCopyOpen] = useState<'day' | 'section' | null>(null);
  const [copyDayForm, setCopyDayForm] = useState({ sourceDay: '1', targetDay: '2', semesterId: '', sectionId: '' });
  const [copySectionForm, setCopySectionForm] = useState({ sourceSectionId: '', targetSectionId: '' });

  const lookupQuery = useQuery({
    queryKey: ['academic', 'lookup'],
    queryFn: () => academicService.lookup(),
  });
  const teachersQuery = useQuery({
    queryKey: ['teachers', 'all'],
    queryFn: () => teachersService.list({ pageSize: 100 }),
  });
  const lookup = lookupQuery.data;
  const teachers = teachersQuery.data?.items ?? [];

  const scheduleQuery = useQuery({
    queryKey: ['schedules', { ...filters, page }],
    queryFn: () =>
      schedulesService.list({
        page,
        pageSize: PAGE_SIZE,
        academicYearId: filters.academicYearId || undefined,
        semesterId: filters.semesterId || undefined,
        gradeId: filters.gradeId || undefined,
        sectionId: filters.sectionId || undefined,
        teacherId: filters.teacherId || undefined,
        dayOfWeek: filters.dayOfWeek === '' ? undefined : Number(filters.dayOfWeek),
        status: filters.status || undefined,
      }),
  });

  const versionsQuery = useQuery({
    queryKey: ['schedules', 'versions', versionsTarget?.id],
    queryFn: () => schedulesService.versions(versionsTarget!.id),
    enabled: Boolean(versionsTarget),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['schedules'] });
    queryClient.invalidateQueries({ queryKey: ['admin'] });
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        academicYearId: form.academicYearId,
        semesterId: form.semesterId,
        gradeId: form.gradeId,
        sectionId: form.sectionId,
        subjectId: form.subjectId,
        teacherId: form.teacherId,
        classroomId: form.classroomId,
        dayOfWeek: Number(form.dayOfWeek),
        startTime: form.startTime,
        endTime: form.endTime,
        effectiveFrom: form.effectiveFrom,
        effectiveTo: form.effectiveTo || undefined,
      };
      return editing
        ? schedulesService.update(editing.id, payload)
        : schedulesService.create(payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Lecture updated' : 'Lecture created');
      setEditorOpen(false);
      setEditing(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const cancelMutation = useMutation({
    mutationFn: () => schedulesService.cancel(cancelTarget!.id, cancelReason),
    onSuccess: () => {
      toast.success('Lecture cancelled');
      setCancelTarget(null);
      setCancelReason('');
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => schedulesService.remove(deleteTarget!.id),
    onSuccess: () => {
      toast.success('Lecture archived');
      setDeleteTarget(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const copyDayMutation = useMutation({
    mutationFn: () =>
      schedulesService.copyDay({
        sourceDay: Number(copyDayForm.sourceDay),
        targetDay: Number(copyDayForm.targetDay),
        semesterId: copyDayForm.semesterId || undefined,
        sectionId: copyDayForm.sectionId || undefined,
      }),
    onSuccess: (result) => {
      toast.success(`Copied ${result.createdCount} lecture(s); ${result.skippedCount} skipped.`);
      setCopyOpen(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const copySectionMutation = useMutation({
    mutationFn: () =>
      schedulesService.copySection({
        sourceSectionId: copySectionForm.sourceSectionId,
        targetSectionId: copySectionForm.targetSectionId,
      }),
    onSuccess: (result) => {
      toast.success(`Copied ${result.createdCount} lecture(s); ${result.skippedCount} skipped.`);
      setCopyOpen(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const semesters = useMemo(
    () =>
      (lookup?.semesters ?? []).filter(
        (s) => !form.academicYearId || s.academicYearId === form.academicYearId,
      ),
    [lookup, form.academicYearId],
  );
  const formSections = useMemo(
    () => (lookup?.sections ?? []).filter((s) => !form.gradeId || s.gradeId === form.gradeId),
    [lookup, form.gradeId],
  );
  const filterSemesters = useMemo(
    () =>
      (lookup?.semesters ?? []).filter(
        (s) => !filters.academicYearId || s.academicYearId === filters.academicYearId,
      ),
    [lookup, filters.academicYearId],
  );
  const filterSections = useMemo(
    () => (lookup?.sections ?? []).filter((s) => !filters.gradeId || s.gradeId === filters.gradeId),
    [lookup, filters.gradeId],
  );

  const openCreate = () => {
    const activeYear = lookup?.academicYears.find((y) => y.isActive) ?? lookup?.academicYears[0];
    const activeSemester = lookup?.semesters.find((s) => s.isActive) ?? lookup?.semesters[0];
    setEditing(null);
    setForm({
      ...blankForm,
      academicYearId: filters.academicYearId || activeYear?.id || '',
      semesterId: filters.semesterId || activeSemester?.id || '',
      gradeId: filters.gradeId,
      sectionId: filters.sectionId,
      teacherId: filters.teacherId,
      dayOfWeek: filters.dayOfWeek || '1',
    });
    setEditorOpen(true);
  };

  const openEdit = (schedule: Schedule) => {
    setEditing(schedule);
    setForm({
      academicYearId: schedule.academicYearId,
      semesterId: schedule.semesterId,
      gradeId: schedule.gradeId,
      sectionId: schedule.sectionId,
      subjectId: schedule.subjectId,
      teacherId: schedule.teacherId,
      classroomId: schedule.classroomId,
      dayOfWeek: String(schedule.dayOfWeek),
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      effectiveFrom: toDateInput(schedule.effectiveFrom),
      effectiveTo: toDateInput(schedule.effectiveTo),
    });
    setEditorOpen(true);
  };

  const setField = (key: keyof ScheduleForm, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'academicYearId') next.semesterId = '';
      if (key === 'gradeId') next.sectionId = '';
      return next;
    });
  };

  const submitEditor = () => {
    const required: (keyof ScheduleForm)[] = [
      'academicYearId',
      'semesterId',
      'gradeId',
      'sectionId',
      'subjectId',
      'teacherId',
      'classroomId',
      'effectiveFrom',
    ];
    if (required.some((key) => !form[key])) {
      toast.error('Please fill all required fields.');
      return;
    }
    if (form.startTime >= form.endTime) {
      toast.error('End time must be after start time.');
      return;
    }
    saveMutation.mutate();
  };

  return (
    <div>
      <PageHeader
        title="Lecture schedules"
        description="Build the timetable, detect conflicts and manage schedule versions."
        actions={
          <>
            <Button variant="outline" onClick={() => setCopyOpen('day')}>
              <Copy className="h-4 w-4" /> Copy day
            </Button>
            <Button variant="outline" onClick={() => setCopyOpen('section')}>
              <Copy className="h-4 w-4" /> Copy section
            </Button>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> New lecture
            </Button>
          </>
        }
      />

      <SectionCard
        title="Timetable"
        description={`${scheduleQuery.data?.meta.total ?? 0} lecture(s)`}
        actions={
          <div className="flex flex-wrap items-end gap-2">
            <Select
              className="h-9 w-36"
              value={filters.academicYearId}
              onChange={(e) => {
                setFilters({ ...filters, academicYearId: e.target.value, semesterId: '' });
                setPage(1);
              }}
            >
              <option value="">All years</option>
              {(lookup?.academicYears ?? []).map((year) => (
                <option key={year.id} value={year.id}>
                  {year.name}
                </option>
              ))}
            </Select>
            <Select
              className="h-9 w-36"
              value={filters.semesterId}
              onChange={(e) => {
                setFilters({ ...filters, semesterId: e.target.value });
                setPage(1);
              }}
            >
              <option value="">All semesters</option>
              {filterSemesters.map((semester) => (
                <option key={semester.id} value={semester.id}>
                  {semester.name}
                </option>
              ))}
            </Select>
            <Select
              className="h-9 w-32"
              value={filters.gradeId}
              onChange={(e) => {
                setFilters({ ...filters, gradeId: e.target.value, sectionId: '' });
                setPage(1);
              }}
            >
              <option value="">All grades</option>
              {(lookup?.grades ?? []).map((grade) => (
                <option key={grade.id} value={grade.id}>
                  {grade.name}
                </option>
              ))}
            </Select>
            <Select
              className="h-9 w-32"
              value={filters.sectionId}
              onChange={(e) => {
                setFilters({ ...filters, sectionId: e.target.value });
                setPage(1);
              }}
            >
              <option value="">All sections</option>
              {filterSections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.name}
                </option>
              ))}
            </Select>
            <Select
              className="h-9 w-40"
              value={filters.teacherId}
              onChange={(e) => {
                setFilters({ ...filters, teacherId: e.target.value });
                setPage(1);
              }}
            >
              <option value="">All teachers</option>
              {teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.fullName}
                </option>
              ))}
            </Select>
            <Select
              className="h-9 w-32"
              value={filters.dayOfWeek}
              onChange={(e) => {
                setFilters({ ...filters, dayOfWeek: e.target.value });
                setPage(1);
              }}
            >
              <option value="">All days</option>
              {WEEK_ORDER.map((day) => (
                <option key={day} value={day}>
                  {DAY_NAMES[day]}
                </option>
              ))}
            </Select>
            <Select
              className="h-9 w-32"
              value={filters.status}
              onChange={(e) => {
                setFilters({ ...filters, status: e.target.value });
                setPage(1);
              }}
            >
              <option value="">All</option>
              <option value="ACTIVE">Active</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="ARCHIVED">Archived</option>
            </Select>
          </div>
        }
      >
        {scheduleQuery.isLoading && <LoadingState label="Loading schedules…" />}
        {scheduleQuery.isError && (
          <ErrorState message={getErrorMessage(scheduleQuery.error)} onRetry={() => scheduleQuery.refetch()} />
        )}
        {scheduleQuery.data && (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Day</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Classroom</TableHead>
                  <TableHead>Term</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {scheduleQuery.data.items.length === 0 && (
                  <TableEmpty colSpan={9}>No lectures match these filters.</TableEmpty>
                )}
                {scheduleQuery.data.items.map((schedule) => (
                  <TableRow key={schedule.id}>
                    <TableCell className="font-medium text-slate-800 dark:text-slate-100">
                      {DAY_NAMES[schedule.dayOfWeek]}
                    </TableCell>
                    <TableCell>{formatClock(schedule.startTime)} – {formatClock(schedule.endTime)}</TableCell>
                    <TableCell>{schedule.subjectName}</TableCell>
                    <TableCell>
                      {schedule.gradeName} {schedule.sectionName}
                    </TableCell>
                    <TableCell>
                      <div>{schedule.teacherName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">{schedule.teacherEmployeeId}</div>
                    </TableCell>
                    <TableCell>{schedule.classroomName}</TableCell>
                    <TableCell className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
                      {schedule.academicYearName}
                      <div>{schedule.semesterName}</div>
                    </TableCell>
                    <TableCell>
                      <StateBadge state={schedule.status} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" title="Edit" onClick={() => openEdit(schedule)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Version history"
                          onClick={() => setVersionsTarget(schedule)}
                        >
                          <History className="h-4 w-4" />
                        </Button>
                        {schedule.status === 'ACTIVE' && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Cancel lecture"
                            onClick={() => {
                              setCancelTarget(schedule);
                              setCancelReason('');
                            }}
                          >
                            <XCircle className="h-4 w-4 text-amber-600" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Archive lecture"
                          onClick={() => setDeleteTarget(schedule)}
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={scheduleQuery.data.meta.total}
              onPageChange={setPage}
            />
          </>
        )}
      </SectionCard>

      <Dialog
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? 'Edit lecture' : 'Create lecture'}
        description="Every change creates a new schedule version for auditing."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitEditor} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving…' : editing ? 'Save changes' : 'Create lecture'}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Academic year *</Label>
            <Select value={form.academicYearId} onChange={(e) => setField('academicYearId', e.target.value)}>
              <option value="">Select year</option>
              {(lookup?.academicYears ?? []).map((year) => (
                <option key={year.id} value={year.id}>
                  {year.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Semester *</Label>
            <Select value={form.semesterId} onChange={(e) => setField('semesterId', e.target.value)}>
              <option value="">Select semester</option>
              {semesters.map((semester) => (
                <option key={semester.id} value={semester.id}>
                  {semester.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Grade *</Label>
            <Select value={form.gradeId} onChange={(e) => setField('gradeId', e.target.value)}>
              <option value="">Select grade</option>
              {(lookup?.grades ?? []).map((grade) => (
                <option key={grade.id} value={grade.id}>
                  {grade.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Section *</Label>
            <Select value={form.sectionId} onChange={(e) => setField('sectionId', e.target.value)}>
              <option value="">Select section</option>
              {formSections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Subject *</Label>
            <Select value={form.subjectId} onChange={(e) => setField('subjectId', e.target.value)}>
              <option value="">Select subject</option>
              {(lookup?.subjects ?? []).map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name} ({subject.code})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Teacher *</Label>
            <Select value={form.teacherId} onChange={(e) => setField('teacherId', e.target.value)}>
              <option value="">Select teacher</option>
              {teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.fullName} · {teacher.employeeId}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Classroom *</Label>
            <Select value={form.classroomId} onChange={(e) => setField('classroomId', e.target.value)}>
              <option value="">Select classroom</option>
              {(lookup?.classrooms ?? []).map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name} ({room.code})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Day *</Label>
            <Select value={form.dayOfWeek} onChange={(e) => setField('dayOfWeek', e.target.value)}>
              {WEEK_ORDER.map((day) => (
                <option key={day} value={day}>
                  {DAY_NAMES[day]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Start time *</Label>
            <Input type="time" value={form.startTime} onChange={(e) => setField('startTime', e.target.value)} />
          </div>
          <div>
            <Label>End time *</Label>
            <Input type="time" value={form.endTime} onChange={(e) => setField('endTime', e.target.value)} />
          </div>
          <div>
            <Label>Effective from *</Label>
            <Input
              type="date"
              value={form.effectiveFrom}
              onChange={(e) => setField('effectiveFrom', e.target.value)}
            />
          </div>
          <div>
            <Label>Effective to</Label>
            <Input
              type="date"
              value={form.effectiveTo}
              onChange={(e) => setField('effectiveTo', e.target.value)}
            />
          </div>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel lecture"
        description={cancelTarget ? `${cancelTarget.subjectName} · ${cancelTarget.teacherName}` : undefined}
        footer={
          <>
            <Button variant="outline" onClick={() => setCancelTarget(null)}>
              Keep lecture
            </Button>
            <Button
              variant="destructive"
              onClick={() => cancelMutation.mutate()}
              disabled={cancelMutation.isPending || cancelReason.trim().length < 3}
            >
              {cancelMutation.isPending ? 'Cancelling…' : 'Cancel lecture'}
            </Button>
          </>
        }
      >
        <Label>Reason *</Label>
        <Textarea
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
          placeholder="Explain why this lecture is cancelled…"
        />
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate()}
        title="Archive lecture"
        description="Archived lectures are hidden from attendance but kept for history."
        confirmLabel="Archive"
        destructive
        loading={deleteMutation.isPending}
      />

      <Dialog
        open={copyOpen === 'day'}
        onClose={() => setCopyOpen(null)}
        title="Copy a day's timetable"
        description="Clone every active lecture from a source day to a target day."
        footer={
          <>
            <Button variant="outline" onClick={() => setCopyOpen(null)}>
              Cancel
            </Button>
            <Button onClick={() => copyDayMutation.mutate()} disabled={copyDayMutation.isPending}>
              {copyDayMutation.isPending ? 'Copying…' : 'Copy lectures'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Source day</Label>
              <Select
                value={copyDayForm.sourceDay}
                onChange={(e) => setCopyDayForm({ ...copyDayForm, sourceDay: e.target.value })}
              >
                {WEEK_ORDER.map((day) => (
                  <option key={day} value={day}>
                    {DAY_NAMES[day]}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Target day</Label>
              <Select
                value={copyDayForm.targetDay}
                onChange={(e) => setCopyDayForm({ ...copyDayForm, targetDay: e.target.value })}
              >
                {WEEK_ORDER.map((day) => (
                  <option key={day} value={day}>
                    {DAY_NAMES[day]}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Limit to semester</Label>
              <Select
                value={copyDayForm.semesterId}
                onChange={(e) => setCopyDayForm({ ...copyDayForm, semesterId: e.target.value })}
              >
                <option value="">All semesters</option>
                {(lookup?.semesters ?? []).map((semester) => (
                  <option key={semester.id} value={semester.id}>
                    {semester.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Limit to section</Label>
              <Select
                value={copyDayForm.sectionId}
                onChange={(e) => setCopyDayForm({ ...copyDayForm, sectionId: e.target.value })}
              >
                <option value="">All sections</option>
                {(lookup?.sections ?? []).map((section) => (
                  <option key={section.id} value={section.id}>
                    {section.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={copyOpen === 'section'}
        onClose={() => setCopyOpen(null)}
        title="Copy a section's timetable"
        description="Clone every lecture from one section into another section."
        footer={
          <>
            <Button variant="outline" onClick={() => setCopyOpen(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => copySectionMutation.mutate()}
              disabled={copySectionMutation.isPending || !copySectionForm.sourceSectionId || !copySectionForm.targetSectionId}
            >
              {copySectionMutation.isPending ? 'Copying…' : 'Copy lectures'}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Source section</Label>
            <Select
              value={copySectionForm.sourceSectionId}
              onChange={(e) => setCopySectionForm({ ...copySectionForm, sourceSectionId: e.target.value })}
            >
              <option value="">Select section</option>
              {(lookup?.sections ?? []).map((section) => {
                const grade = lookup?.grades.find((g) => g.id === section.gradeId);
                return (
                  <option key={section.id} value={section.id}>
                    {grade?.name} {section.name}
                  </option>
                );
              })}
            </Select>
          </div>
          <div>
            <Label>Target section</Label>
            <Select
              value={copySectionForm.targetSectionId}
              onChange={(e) => setCopySectionForm({ ...copySectionForm, targetSectionId: e.target.value })}
            >
              <option value="">Select section</option>
              {(lookup?.sections ?? []).map((section) => {
                const grade = lookup?.grades.find((g) => g.id === section.gradeId);
                return (
                  <option key={section.id} value={section.id}>
                    {grade?.name} {section.name}
                  </option>
                );
              })}
            </Select>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(versionsTarget)}
        onClose={() => setVersionsTarget(null)}
        title="Schedule history"
        description={versionsTarget ? `${versionsTarget.subjectName} · ${versionsTarget.teacherName}` : undefined}
        size="lg"
        footer={<Button variant="outline" onClick={() => setVersionsTarget(null)}>Close</Button>}
      >
        {versionsQuery.isLoading && <LoadingState label="Loading versions…" />}
        {versionsQuery.data && versionsQuery.data.length === 0 && (
          <p className="text-sm text-slate-500 dark:text-slate-400 dark:text-slate-500">No version history recorded yet.</p>
        )}
        {versionsQuery.data && versionsQuery.data.length > 0 && (
          <div className="space-y-3">
            {(versionsQuery.data as Array<Record<string, unknown>>).map((version) => (
              <div key={String(version.id)} className="rounded-lg border border-slate-200 dark:border-slate-700 p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-800 dark:text-slate-100">Version {String(version.version)}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
                    {version.createdAt ? formatDate(String(version.createdAt), 'MMM d, yyyy HH:mm') : ''}
                  </span>
                </div>
                {version.reason ? (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">{String(version.reason)}</p>
                ) : null}
                <pre className="mt-2 max-h-40 overflow-auto rounded bg-slate-50 dark:bg-slate-950 p-2 text-xs text-slate-600 dark:text-slate-300">
                  {typeof version.snapshot === 'string'
                    ? JSON.stringify(JSON.parse(version.snapshot as string), null, 2)
                    : JSON.stringify(version.snapshot, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        )}
      </Dialog>
    </div>
  );
}
