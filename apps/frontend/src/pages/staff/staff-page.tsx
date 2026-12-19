import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { staffAttendanceService, staffService } from '@/services/staff.service';
import { academicService } from '@/services/academic.service';
import { PageHeader, SectionCard, Pagination, Avatar } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Input, Label, Select } from '@/components/ui/input';
import { Badge, StaffStatusBadge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableEmpty } from '@/components/ui/table';
import { ErrorState, LoadingState } from '@/components/ui/feedback';
import { formatDate, formatTime, getErrorMessage, toDateInput } from '@/lib/utils';
import type { StaffProfile } from '@/types';

const PAGE_SIZE = 20;

interface StaffForm {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  position: string;
  employeeId: string;
  departmentId: string;
}
const blankForm: StaffForm = { fullName: '', email: '', password: '', phone: '', position: '', employeeId: '', departmentId: '' };

const WEEK_DAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
];

interface ScheduleFormState {
  startTime: string;
  endTime: string;
  workDays: number[];
}
const blankSchedule: ScheduleFormState = { startTime: '08:00', endTime: '17:00', workDays: [1, 2, 3, 4, 5] };

export default function StaffPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'people' | 'attendance'>('people');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [attPage, setAttPage] = useState(1);
  const [dateFrom, setDateFrom] = useState(`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01`);
  const [dateTo, setDateTo] = useState(toDateInput(new Date()));
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState<StaffForm>(blankForm);
  const [deleteTarget, setDeleteTarget] = useState<StaffProfile | null>(null);
  const [scheduleTarget, setScheduleTarget] = useState<StaffProfile | null>(null);
  const [scheduleForm, setScheduleForm] = useState<ScheduleFormState>(blankSchedule);
  const [qr, setQr] = useState<string | null>(null);

  const lookupQuery = useQuery({ queryKey: ['academic', 'lookup'], queryFn: () => academicService.lookup() });
  const staffQuery = useQuery({
    queryKey: ['staff', { search, page }],
    queryFn: () => staffService.list({ search: search || undefined, page, pageSize: PAGE_SIZE }),
    enabled: tab === 'people',
  });
  const attendanceQuery = useQuery({
    queryKey: ['staff', 'attendance', { dateFrom, dateTo, attPage }],
    queryFn: () => staffAttendanceService.adminHistory({ dateFrom, dateTo, page: attPage, pageSize: PAGE_SIZE }),
    enabled: tab === 'attendance',
  });
  const scheduleQuery = useQuery({
    queryKey: ['staff', 'schedule', scheduleTarget?.id],
    queryFn: () => staffAttendanceService.getSchedule(scheduleTarget!.id),
    enabled: Boolean(scheduleTarget),
  });

  useEffect(() => {
    if (!scheduleTarget || !scheduleQuery.isSuccess) return;
    const saved = scheduleQuery.data;
    if (saved) {
      setScheduleForm({
        startTime: saved.startTime,
        endTime: saved.endTime,
        workDays: saved.workDays.split(',').map(Number).filter((n) => !Number.isNaN(n)),
      });
    } else {
      setScheduleForm(blankSchedule);
    }
  }, [scheduleTarget, scheduleQuery.data, scheduleQuery.isSuccess]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['staff'] });

  const createMutation = useMutation({
    mutationFn: () => staffService.create({ ...form, password: form.password || undefined }),
    onSuccess: () => { toast.success('Staff member created'); setEditorOpen(false); setForm(blankForm); invalidate(); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => staffService.remove(id),
    onSuccess: () => { toast.success('Staff member removed'); setDeleteTarget(null); invalidate(); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
  const qrMutation = useMutation({
    mutationFn: () => staffAttendanceService.generateQr(),
    onSuccess: (result) => { setQr(result.payload); toast.success('Staff QR generated'); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
  const scheduleMutation = useMutation({
    mutationFn: () => staffAttendanceService.saveSchedule(scheduleTarget!.id, scheduleForm),
    onSuccess: () => {
      toast.success('Work schedule saved');
      setScheduleTarget(null);
      queryClient.invalidateQueries({ queryKey: ['staff', 'schedule'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const openSchedule = (staff: StaffProfile) => {
    setScheduleForm(blankSchedule);
    setScheduleTarget(staff);
  };
  const toggleWorkDay = (day: number) => {
    setScheduleForm((f) => ({
      ...f,
      workDays: f.workDays.includes(day) ? f.workDays.filter((d) => d !== day) : [...f.workDays, day].sort((a, b) => a - b),
    }));
  };

  return (
    <div>
      <PageHeader title="Staff" description="Manage non-teaching employees and review their daily attendance." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant={tab === 'people' ? 'default' : 'outline'} onClick={() => setTab('people')}>Staff members</Button>
        <Button variant={tab === 'attendance' ? 'default' : 'outline'} onClick={() => setTab('attendance')}>Attendance</Button>
      </div>

      {tab === 'people' ? (
        <SectionCard
          title="Staff members"
          description="Employees with daily check-in/check-out attendance."
          actions={<Button onClick={() => { setForm(blankForm); setEditorOpen(true); }} >Add staff</Button>}
        >
          <div className="flex items-center gap-2 border-b border-slate-100 p-4 dark:border-slate-800">
            <div className="relative max-w-sm flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9" placeholder="Search staff…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
          </div>
          {staffQuery.isLoading ? (
            <LoadingState label="Loading staff…" />
          ) : staffQuery.isError ? (
            <ErrorState message={getErrorMessage(staffQuery.error)} onRetry={() => staffQuery.refetch()} />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Employee</TableHead><TableHead>Employee ID</TableHead><TableHead>Position</TableHead><TableHead>Status</TableHead><TableHead /></TableRow>
                </TableHeader>
                <TableBody>
                  {staffQuery.data?.items.length === 0 ? (
                    <TableEmpty colSpan={5} children="No staff yet — add a staff member to enable daily attendance." />
                  ) : (
                    staffQuery.data?.items.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Avatar name={s.fullName} className="h-8 w-8" />
                            <div><p className="font-medium text-slate-800 dark:text-slate-100">{s.fullName}</p><p className="text-xs text-slate-400 dark:text-slate-500">{s.email}</p></div>
                          </div>
                        </TableCell>
                        <TableCell>{s.employeeId}</TableCell>
                        <TableCell>{s.position ?? '—'}</TableCell>
                        <TableCell><Badge className={s.status === 'ACTIVE' ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300' : ''}>{s.status}</Badge></TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1">
                            <Button variant="ghost" onClick={() => openSchedule(s)}><CalendarClock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> Schedule</Button>
                            <Button variant="ghost" onClick={() => setDeleteTarget(s)}><Trash2 className="h-4 w-4 text-rose-500" /> Delete</Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <Pagination page={staffQuery.data?.meta.page ?? page} pageSize={PAGE_SIZE} total={staffQuery.data?.meta.total ?? 0} onPageChange={setPage} />
            </>
          )}
        </SectionCard>
      ) : (
        <SectionCard
          title="Staff attendance"
          description="Two punches per day: check-in and check-out."
          actions={<Button variant="outline" onClick={() => qrMutation.mutate()} >Generate check-in QR</Button>}
        >
          {qr && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Staff QR token (valid 2 minutes)</p>
              <p className="break-all font-mono text-sm text-slate-800 dark:text-slate-100">{qr}</p>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Share this with staff who need to scan a code for check-in or check-out.</p>
            </div>
          )}
          <div className="grid gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:grid-cols-3">
            <div><Label>From</Label><Input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setAttPage(1); }} /></div>
            <div><Label>To</Label><Input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setAttPage(1); }} /></div>
          </div>
          {attendanceQuery.isLoading ? (
            <LoadingState label="Loading attendance…" />
          ) : attendanceQuery.isError ? (
            <ErrorState message={getErrorMessage(attendanceQuery.error)} onRetry={() => attendanceQuery.refetch()} />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Date</TableHead><TableHead>Staff</TableHead><TableHead>Employee ID</TableHead><TableHead>Check-in</TableHead><TableHead>Check-out</TableHead><TableHead>Status</TableHead><TableHead>Verified</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {attendanceQuery.data?.items.length === 0 ? (
                    <TableEmpty colSpan={7} children="No staff attendance yet — staff check-ins will appear here." />
                  ) : (
                    attendanceQuery.data?.items.map((r) => (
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
              <Pagination page={attendanceQuery.data?.meta.page ?? attPage} pageSize={PAGE_SIZE} total={attendanceQuery.data?.meta.total ?? 0} onPageChange={setAttPage} />
            </>
          )}
        </SectionCard>
      )}

      <Dialog open={editorOpen} onClose={() => setEditorOpen(false)} title="Add staff member" description="Creates a staff login and daily attendance profile.">
        <form
          onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label>Full name</Label><Input required value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} /></div>
            <div><Label>Email</Label><Input required type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></div>
            <div><Label>Password</Label><Input type="password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} placeholder="Leave blank for default" /></div>
            <div><Label>Employee ID</Label><Input value={form.employeeId} onChange={(e) => setForm((f) => ({ ...f, employeeId: e.target.value }))} placeholder="Auto-generated" /></div>
            <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></div>
            <div><Label>Position</Label><Input value={form.position} onChange={(e) => setForm((f) => ({ ...f, position: e.target.value }))} /></div>
            <div className="sm:col-span-2">
              <Label>Department</Label>
              <Select value={form.departmentId} onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))}>
                <option value="">None</option>
                {lookupQuery.data?.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={createMutation.isPending}>{createMutation.isPending ? 'Creating…' : 'Create staff'}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(scheduleTarget)}
        onClose={() => setScheduleTarget(null)}
        title="Work schedule"
        description={scheduleTarget ? `Set the working hours for ${scheduleTarget.fullName}.` : undefined}
      >
        {scheduleQuery.isLoading ? (
          <LoadingState label="Loading schedule…" />
        ) : scheduleQuery.isError ? (
          <ErrorState message={getErrorMessage(scheduleQuery.error)} onRetry={() => scheduleQuery.refetch()} />
        ) : (
          <form
            onSubmit={(e) => { e.preventDefault(); scheduleMutation.mutate(); }}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Morning start (check-in)</Label>
                <Input type="time" required value={scheduleForm.startTime} onChange={(e) => setScheduleForm((f) => ({ ...f, startTime: e.target.value }))} />
              </div>
              <div>
                <Label>Out from work (check-out)</Label>
                <Input type="time" required value={scheduleForm.endTime} onChange={(e) => setScheduleForm((f) => ({ ...f, endTime: e.target.value }))} />
              </div>
            </div>
            <div>
              <Label>Work days</Label>
              <div className="mt-1 flex flex-wrap gap-2">
                {WEEK_DAYS.map((day) => {
                  const active = scheduleForm.workDays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleWorkDay(day.value)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${active ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'}`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">Staff check in and out twice a day: once in the morning and once when leaving work.</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setScheduleTarget(null)}>Cancel</Button>
              <Button type="submit" disabled={scheduleMutation.isPending || scheduleForm.workDays.length === 0}>
                {scheduleMutation.isPending ? 'Saving…' : 'Save schedule'}
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Remove staff member"
        description={`Remove ${deleteTarget?.fullName ?? 'this staff member'} and their attendance records?`}
        confirmLabel="Remove"
      />
    </div>
  );
}
