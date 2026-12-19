import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { academicService } from '@/services/academic.service';
import { teachersService } from '@/services/teachers.service';
import { PageHeader, SectionCard, Pagination, Avatar } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Input, Label, Select } from '@/components/ui/input';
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
import { formatDate, getErrorMessage, toDateInput } from '@/lib/utils';
import type { Teacher } from '@/types';

const PAGE_SIZE = 20;

interface TeacherForm {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  employeeId: string;
  departmentId: string;
  hireDate: string;
  status: string;
  subjectIds: string[];
}

const blankForm: TeacherForm = {
  fullName: '',
  email: '',
  password: '',
  phone: '',
  employeeId: '',
  departmentId: '',
  hireDate: '',
  status: 'ACTIVE',
  subjectIds: [],
};

const statusTone: Record<string, string> = {
  ACTIVE: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  INACTIVE: 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 dark:text-slate-500',
  SUSPENDED: 'border-red-200 bg-red-50 text-red-700',
};

export default function TeachersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [form, setForm] = useState<TeacherForm>(blankForm);
  const [loadingTeacher, setLoadingTeacher] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<Teacher | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Teacher | null>(null);

  const lookupQuery = useQuery({
    queryKey: ['academic', 'lookup'],
    queryFn: () => academicService.lookup(),
  });
  const lookup = lookupQuery.data;

  const teachersQuery = useQuery({
    queryKey: ['teachers', { search, departmentId, status, page }],
    queryFn: () =>
      teachersService.list({
        page,
        pageSize: PAGE_SIZE,
        search: search || undefined,
        departmentId: departmentId || undefined,
        status: status || undefined,
      }),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['teachers'] });
    queryClient.invalidateQueries({ queryKey: ['academic', 'lookup'] });
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      if (editing) {
        return teachersService.update(editing.id, {
          fullName: form.fullName,
          phone: form.phone || undefined,
          employeeId: form.employeeId || undefined,
          departmentId: form.departmentId || undefined,
          hireDate: form.hireDate || undefined,
          status: form.status,
          subjectIds: form.subjectIds,
          password: form.password || undefined,
        });
      }
      return teachersService.create({
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        phone: form.phone || undefined,
        employeeId: form.employeeId || undefined,
        departmentId: form.departmentId || undefined,
        hireDate: form.hireDate || undefined,
        subjectIds: form.subjectIds,
      });
    },
    onSuccess: () => {
      toast.success(editing ? 'Teacher updated' : 'Teacher created');
      setEditorOpen(false);
      setEditing(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deactivateMutation = useMutation({
    mutationFn: () => teachersService.update(deactivateTarget!.id, { status: 'INACTIVE' }),
    onSuccess: () => {
      toast.success('Teacher deactivated');
      setDeactivateTarget(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => teachersService.remove(deleteTarget!.id),
    onSuccess: () => {
      toast.success('Teacher deleted');
      setDeleteTarget(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const departments = lookup?.departments ?? [];
  const subjects = useMemo(() => lookup?.subjects ?? [], [lookup]);

  const openCreate = () => {
    setEditing(null);
    setForm(blankForm);
    setEditorOpen(true);
  };

  const openEdit = async (teacher: Teacher) => {
    setEditing(teacher);
    setForm({
      fullName: teacher.fullName,
      email: teacher.email,
      password: '',
      phone: teacher.phone ?? '',
      employeeId: teacher.employeeId,
      departmentId: teacher.departmentId ?? '',
      hireDate: toDateInput(teacher.hireDate),
      status: teacher.status,
      subjectIds: (teacher.subjects ?? []).map((s) => s.id),
    });
    setEditorOpen(true);
    setLoadingTeacher(true);
    try {
      const detail = await teachersService.get(teacher.id);
      setForm((prev) => ({ ...prev, subjectIds: (detail.subjects ?? []).map((s) => s.id) }));
    } catch {
      // keep list data
    } finally {
      setLoadingTeacher(false);
    }
  };

  const toggleSubject = (id: string) => {
    setForm((prev) => ({
      ...prev,
      subjectIds: prev.subjectIds.includes(id)
        ? prev.subjectIds.filter((s) => s !== id)
        : [...prev.subjectIds, id],
    }));
  };

  const submit = () => {
    if (!form.fullName.trim()) {
      toast.error('Full name is required.');
      return;
    }
    if (!editing && (!form.email.trim() || form.password.length < 8)) {
      toast.error('A valid email and a password of at least 8 characters are required.');
      return;
    }
    if (editing && form.password && form.password.length < 8) {
      toast.error('Password must be at least 8 characters.');
      return;
    }
    saveMutation.mutate();
  };

  return (
    <div>
      <PageHeader
        title="Teachers"
        description="Manage teaching staff, departments, subjects and account status."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add teacher
          </Button>
        }
      />

      <SectionCard
        title="Teaching staff"
        description={`${teachersQuery.data?.meta.total ?? 0} teacher(s)`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
              <Input
                placeholder="Search name, email, ID…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-56 pl-8"
              />
            </div>
            <Select
              className="h-9 w-44"
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All departments</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </Select>
            <Select
              className="h-9 w-32"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="SUSPENDED">Suspended</option>
            </Select>
          </div>
        }
      >
        {teachersQuery.isLoading && <LoadingState label="Loading teachers…" />}
        {teachersQuery.isError && (
          <ErrorState message={getErrorMessage(teachersQuery.error)} onRetry={() => teachersQuery.refetch()} />
        )}
        {teachersQuery.data && (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Employee ID</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Hire date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {teachersQuery.data.items.length === 0 && (
                  <TableEmpty colSpan={6}>No teachers match these filters.</TableEmpty>
                )}
                {teachersQuery.data.items.map((teacher) => (
                  <TableRow key={teacher.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar name={teacher.fullName} src={teacher.profileImageUrl} />
                        <div>
                          <div className="font-medium text-slate-800 dark:text-slate-100">{teacher.fullName}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">{teacher.email}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-slate-600 dark:text-slate-300">{teacher.employeeId}</TableCell>
                    <TableCell>{teacher.departmentName ?? '—'}</TableCell>
                    <TableCell className="text-slate-500 dark:text-slate-400 dark:text-slate-500">
                      {teacher.hireDate ? formatDate(teacher.hireDate) : '—'}
                    </TableCell>
                    <TableCell>
                      <Badge className={statusTone[teacher.status] ?? statusTone.INACTIVE}>
                        {teacher.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" title="Edit" onClick={() => openEdit(teacher)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {teacher.status !== 'INACTIVE' && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Deactivate"
                            onClick={() => setDeactivateTarget(teacher)}
                          >
                            <UserX className="h-4 w-4 text-amber-600" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Delete"
                          onClick={() => setDeleteTarget(teacher)}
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
              total={teachersQuery.data.meta.total}
              onPageChange={setPage}
            />
          </>
        )}
      </SectionCard>

      <Dialog
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? 'Edit teacher' : 'Add teacher'}
        description={editing ? editing.email : 'A linked teacher account will be created.'}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={saveMutation.isPending || loadingTeacher}>
              {saveMutation.isPending ? 'Saving…' : editing ? 'Save changes' : 'Create teacher'}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Full name *</Label>
            <Input
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="Abebe Kebede"
            />
          </div>
          <div>
            <Label>Email {editing ? '' : '*'}</Label>
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              disabled={Boolean(editing)}
              placeholder="teacher@brightvictory.edu.et"
            />
          </div>
          <div>
            <Label>{editing ? 'New password (optional)' : 'Password *'}</Label>
            <Input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="At least 8 characters"
            />
          </div>
          <div>
            <Label>Phone</Label>
            <Input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+251…"
            />
          </div>
          <div>
            <Label>Employee ID</Label>
            <Input
              value={form.employeeId}
              onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
              placeholder="Auto-generated if blank"
            />
          </div>
          <div>
            <Label>Department</Label>
            <Select
              value={form.departmentId}
              onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
            >
              <option value="">None</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Hire date</Label>
            <Input
              type="date"
              value={form.hireDate}
              onChange={(e) => setForm({ ...form, hireDate: e.target.value })}
            />
          </div>
          {editing && (
            <div>
              <Label>Account status</Label>
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="SUSPENDED">Suspended</option>
              </Select>
            </div>
          )}
        </div>

        <div className="mt-4">
          <Label>Assigned subjects</Label>
          <div className="grid max-h-44 gap-1 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 p-2 sm:grid-cols-2">
            {subjects.length === 0 && (
              <p className="p-2 text-sm text-slate-400 dark:text-slate-500">No subjects defined yet.</p>
            )}
            {subjects.map((subject) => (
              <label
                key={subject.id}
                className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-slate-50 dark:bg-slate-950"
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-primary-600"
                  checked={form.subjectIds.includes(subject.id)}
                  onChange={() => toggleSubject(subject.id)}
                />
                <span className="text-slate-700 dark:text-slate-200">
                  {subject.name} <span className="text-xs text-slate-400 dark:text-slate-500">({subject.code})</span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
            New teachers receive a temporary password and must change it at first sign-in.
          </p>
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={() => deactivateMutation.mutate()}
        title="Deactivate teacher"
        description={deactivateTarget ? `${deactivateTarget.fullName} will no longer be able to sign in.` : undefined}
        confirmLabel="Deactivate"
        destructive
        loading={deactivateMutation.isPending}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate()}
        title="Delete teacher"
        description={
          deleteTarget
            ? `${deleteTarget.fullName}, their schedules and attendance records will be permanently deleted. This cannot be undone.`
            : undefined
        }
        confirmLabel="Delete"
        destructive
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
