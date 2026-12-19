import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { academicService } from '@/services/academic.service';
import { PageHeader, SectionCard } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Input, Label, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import type { AcademicLookup } from '@/types';

type EntityType =
  | 'department'
  | 'year'
  | 'semester'
  | 'grade'
  | 'section'
  | 'subject'
  | 'classroom';

const entityLabels: Record<EntityType, string> = {
  department: 'Department',
  year: 'Academic year',
  semester: 'Semester',
  grade: 'Grade',
  section: 'Section',
  subject: 'Subject',
  classroom: 'Classroom',
};

type FormValues = Record<string, string>;

const defaults: Record<EntityType, FormValues> = {
  department: { name: '', code: '', isActive: 'true' },
  year: { name: '', startDate: '', endDate: '', isActive: 'true' },
  semester: { academicYearId: '', name: '', startDate: '', endDate: '', isActive: 'true' },
  grade: { name: '', level: '1' },
  section: { gradeId: '', name: '', capacity: '40' },
  subject: { name: '', code: '', departmentId: '', isActive: 'true' },
  classroom: {
    name: '',
    code: '',
    campusId: '',
    building: '',
    floor: '',
    capacity: '40',
    latitude: '',
    longitude: '',
    radiusMeters: '50',
    qrEnabled: 'false',
  },
};

const activeTone: Record<string, string> = {
  true: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  false: 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 dark:text-slate-500',
};

export default function AcademicsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<EntityType>('department');
  const [editorType, setEditorType] = useState<EntityType | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [values, setValues] = useState<FormValues>({});
  const [deleteTarget, setDeleteTarget] = useState<{ type: EntityType; id: string; label: string } | null>(null);

  const lookupQuery = useQuery({
    queryKey: ['academic', 'lookup'],
    queryFn: () => academicService.lookup(),
  });
  const lookup = lookupQuery.data;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['academic', 'lookup'] });
    queryClient.invalidateQueries({ queryKey: ['schedules'] });
    queryClient.invalidateQueries({ queryKey: ['teachers'] });
  };

  const notifyError = (err: unknown) => toast.error(getErrorMessage(err));

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!editorType) return;
      const isEdit = Boolean(editingId);
      const payloads: Record<EntityType, Record<string, unknown>> = {
        department: {
          name: values.name,
          code: values.code,
          isActive: values.isActive === 'true',
        },
        year: {
          name: values.name,
          startDate: values.startDate,
          endDate: values.endDate,
          isActive: values.isActive === 'true',
        },
        semester: {
          academicYearId: values.academicYearId,
          name: values.name,
          startDate: values.startDate,
          endDate: values.endDate,
          isActive: values.isActive === 'true',
        },
        grade: { name: values.name, level: Number(values.level) },
        section: {
          gradeId: values.gradeId,
          name: values.name,
          capacity: values.capacity ? Number(values.capacity) : undefined,
        },
        subject: {
          name: values.name,
          code: values.code,
          departmentId: values.departmentId || undefined,
          isActive: values.isActive === 'true',
        },
        classroom: {
          name: values.name,
          code: values.code,
          campusId: values.campusId || null,
          building: values.building || undefined,
          floor: values.floor || undefined,
          capacity: values.capacity ? Number(values.capacity) : undefined,
          latitude: values.latitude ? Number(values.latitude) : undefined,
          longitude: values.longitude ? Number(values.longitude) : undefined,
          radiusMeters: values.radiusMeters ? Number(values.radiusMeters) : undefined,
          qrEnabled: values.qrEnabled === 'true',
        },
      };
      const payload = payloads[editorType];
      const api = academicService[pluralKey(editorType)];
      if (isEdit) await api.update(editingId!, payload);
      else await api.create(payload);
    },
    onSuccess: () => {
      toast.success(editingId ? 'Updated successfully' : 'Created successfully');
      setEditorType(null);
      setEditingId(null);
      invalidate();
    },
    onError: notifyError,
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!deleteTarget) return;
      await academicService[pluralKey(deleteTarget.type)].remove(deleteTarget.id);
    },
    onSuccess: () => {
      toast.success('Deleted successfully');
      setDeleteTarget(null);
      invalidate();
    },
    onError: notifyError,
  });

  const openCreate = (type: EntityType) => {
    setEditorType(type);
    setEditingId(null);
    setValues({ ...defaults[type] });
    if (type === 'semester') {
      const yearId = lookup?.academicYears.find((y) => y.isActive)?.id ?? lookup?.academicYears[0]?.id ?? '';
      setValues({ ...defaults[type], academicYearId: yearId });
    }
  };

  const openEdit = (type: EntityType, row: Record<string, unknown>) => {
    setEditorType(type);
    setEditingId(String(row.id));
    const base = { ...defaults[type] };
    const mapped: FormValues = { ...base };
    Object.keys(base).forEach((key) => {
      const value = row[key];
      if (value === null || value === undefined) return;
      if (typeof value === 'boolean') mapped[key] = value ? 'true' : 'false';
      else if (key.toLowerCase().includes('date')) mapped[key] = toDateInput(String(value));
      else mapped[key] = String(value);
    });
    setValues(mapped);
  };

  const set = (key: string, value: string) => setValues((prev) => ({ ...prev, [key]: value }));

  const submit = () => {
    if (!editorType) return;
    const required: Record<EntityType, string[]> = {
      department: ['name', 'code'],
      year: ['name', 'startDate', 'endDate'],
      semester: ['academicYearId', 'name', 'startDate', 'endDate'],
      grade: ['name', 'level'],
      section: ['gradeId', 'name'],
      subject: ['name', 'code'],
      classroom: ['name', 'code'],
    };
    if (required[editorType].some((key) => !values[key]?.trim())) {
      toast.error('Please fill all required fields.');
      return;
    }
    saveMutation.mutate();
  };

  const counts = lookup
    ? {
        department: lookup.departments.length,
        year: lookup.academicYears.length,
        semester: lookup.semesters.length,
        grade: lookup.grades.length,
        section: lookup.sections.length,
        subject: lookup.subjects.length,
        classroom: lookup.classrooms.length,
      }
    : null;

  const action = (type: EntityType, row: Record<string, unknown>) => (
    <div className="flex items-center justify-end gap-1">
      <Button variant="ghost" size="icon" title="Edit" onClick={() => openEdit(type, row)}>
        <Pencil className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        title="Delete"
        onClick={() =>
          setDeleteTarget({
            type,
            id: String(row.id),
            label: String(row.name ?? row.code ?? ''),
          })
        }
      >
        <Trash2 className="h-4 w-4 text-red-600" />
      </Button>
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Academic setup"
        description="Departments, years, semesters, grades, sections, subjects and classrooms."
        actions={
          <Button onClick={() => openCreate(tab)}>
            <Plus className="h-4 w-4" /> Add {entityLabels[tab].toLowerCase()}
          </Button>
        }
      />

      {lookupQuery.isLoading && <LoadingState label="Loading academic data…" />}
      {lookupQuery.isError && (
        <ErrorState message={getErrorMessage(lookupQuery.error)} onRetry={() => lookupQuery.refetch()} />
      )}

      {lookup && (
        <SectionCard title="Reference data" description="These values power schedules, attendance and reports.">
          <div className="border-b border-slate-100 dark:border-slate-800 p-4">
            <Tabs value={tab} onValueChange={(value) => setTab(value as EntityType)}>
              <TabsList>
                {(Object.keys(entityLabels) as EntityType[]).map((type) => (
                  <TabsTrigger key={type} value={type}>
                    {entityLabels[type]}
                    {counts ? ` (${counts[type]})` : ''}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          {tab === 'department' && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lookup.departments.length === 0 && <TableEmpty colSpan={4}>No departments yet.</TableEmpty>}
                {lookup.departments.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium text-slate-800 dark:text-slate-100">{row.name}</TableCell>
                    <TableCell>{row.code}</TableCell>
                    <TableCell>
                      <Badge className={activeTone[String(row.isActive)]}>
                        {row.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>{action('department', row as unknown as Record<string, unknown>)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {tab === 'year' && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Start</TableHead>
                  <TableHead>End</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lookup.academicYears.length === 0 && <TableEmpty colSpan={5}>No academic years yet.</TableEmpty>}
                {lookup.academicYears.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium text-slate-800 dark:text-slate-100">{row.name}</TableCell>
                    <TableCell>{formatDate(row.startDate)}</TableCell>
                    <TableCell>{formatDate(row.endDate)}</TableCell>
                    <TableCell>
                      <Badge className={activeTone[String(row.isActive)]}>
                        {row.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>{action('year', row as unknown as Record<string, unknown>)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {tab === 'semester' && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Academic year</TableHead>
                  <TableHead>Start</TableHead>
                  <TableHead>End</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lookup.semesters.length === 0 && <TableEmpty colSpan={6}>No semesters yet.</TableEmpty>}
                {lookup.semesters.map((row) => {
                  const year = lookup.academicYears.find((y) => y.id === row.academicYearId);
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="font-medium text-slate-800 dark:text-slate-100">{row.name}</TableCell>
                      <TableCell>{year?.name ?? '—'}</TableCell>
                      <TableCell>{formatDate(row.startDate)}</TableCell>
                      <TableCell>{formatDate(row.endDate)}</TableCell>
                      <TableCell>
                        <Badge className={activeTone[String(row.isActive)]}>
                          {row.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell>{action('semester', row as unknown as Record<string, unknown>)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}

          {tab === 'grade' && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lookup.grades.length === 0 && <TableEmpty colSpan={3}>No grades yet.</TableEmpty>}
                {lookup.grades.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium text-slate-800 dark:text-slate-100">{row.name}</TableCell>
                    <TableCell>{row.level}</TableCell>
                    <TableCell>{action('grade', row as unknown as Record<string, unknown>)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {tab === 'section' && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Section</TableHead>
                  <TableHead>Grade</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lookup.sections.length === 0 && <TableEmpty colSpan={4}>No sections yet.</TableEmpty>}
                {lookup.sections.map((row) => {
                  const grade = lookup.grades.find((g) => g.id === row.gradeId);
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="font-medium text-slate-800 dark:text-slate-100">{row.name}</TableCell>
                      <TableCell>{grade?.name ?? '—'}</TableCell>
                      <TableCell>{row.capacity ?? '—'}</TableCell>
                      <TableCell>{action('section', row as unknown as Record<string, unknown>)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}

          {tab === 'subject' && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lookup.subjects.length === 0 && <TableEmpty colSpan={5}>No subjects yet.</TableEmpty>}
                {lookup.subjects.map((row) => {
                  const dept = lookup.departments.find((d) => d.id === row.departmentId);
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="font-medium text-slate-800 dark:text-slate-100">{row.name}</TableCell>
                      <TableCell>{row.code}</TableCell>
                      <TableCell>{dept?.name ?? '—'}</TableCell>
                      <TableCell>
                        <Badge className={activeTone[String(row.isActive ?? true)]}>
                          {row.isActive === false ? 'Inactive' : 'Active'}
                        </Badge>
                      </TableCell>
                      <TableCell>{action('subject', row as unknown as Record<string, unknown>)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}

          {tab === 'classroom' && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Classroom</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Campus</TableHead>
                  <TableHead>Building</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Radius</TableHead>
                  <TableHead>QR</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lookup.classrooms.length === 0 && <TableEmpty colSpan={8}>No classrooms yet.</TableEmpty>}
                {lookup.classrooms.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium text-slate-800 dark:text-slate-100">{row.name}</TableCell>
                    <TableCell>{row.code}</TableCell>
                    <TableCell>
                      {lookup.campuses.find((campus) => campus.id === row.campusId)?.name ?? '—'}
                    </TableCell>
                    <TableCell>{row.building ?? '—'}</TableCell>
                    <TableCell>{row.capacity ?? '—'}</TableCell>
                    <TableCell>{row.radiusMeters ? `${row.radiusMeters}m` : '—'}</TableCell>
                    <TableCell>
                      <Badge className={activeTone[String(row.qrEnabled)]}>
                        {row.qrEnabled ? 'Enabled' : 'Off'}
                      </Badge>
                    </TableCell>
                    <TableCell>{action('classroom', row as unknown as Record<string, unknown>)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </SectionCard>
      )}

      <Dialog
        open={Boolean(editorType)}
        onClose={() => setEditorType(null)}
        title={
          editorType
            ? editingId
              ? `Edit ${entityLabels[editorType].toLowerCase()}`
              : `Add ${entityLabels[editorType].toLowerCase()}`
            : ''
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setEditorType(null)}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving…' : editingId ? 'Save changes' : 'Create'}
            </Button>
          </>
        }
      >
        {editorType && (
          <EntityForm type={editorType} values={values} set={set} lookup={lookup!} />
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate()}
        title={deleteTarget ? `Delete ${entityLabels[deleteTarget.type].toLowerCase()}` : 'Delete'}
        description={
          deleteTarget
            ? `“${deleteTarget.label}” will be permanently removed. Records linked to it may prevent deletion.`
            : undefined
        }
        confirmLabel="Delete"
        destructive
        loading={deleteMutation.isPending}
      />
    </div>
  );
}

function pluralKey(type: EntityType) {
  switch (type) {
    case 'department':
      return 'departments';
    case 'year':
      return 'years';
    case 'semester':
      return 'semesters';
    case 'grade':
      return 'grades';
    case 'section':
      return 'sections';
    case 'subject':
      return 'subjects';
    case 'classroom':
      return 'classrooms';
  }
}

function EntityForm({
  type,
  values,
  set,
  lookup,
}: {
  type: EntityType;
  values: FormValues;
  set: (key: string, value: string) => void;
  lookup: AcademicLookup;
}) {
  const activeToggle = (key: string) => (
    <div>
      <Label>Status</Label>
      <Select value={values[key] ?? 'true'} onChange={(e) => set(key, e.target.value)}>
        <option value="true">Active</option>
        <option value="false">Inactive</option>
      </Select>
    </div>
  );

  if (type === 'department') {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Name *</Label>
          <Input value={values.name ?? ''} onChange={(e) => set('name', e.target.value)} />
        </div>
        <div>
          <Label>Code *</Label>
          <Input value={values.code ?? ''} onChange={(e) => set('code', e.target.value)} />
        </div>
        {activeToggle('isActive')}
      </div>
    );
  }

  if (type === 'year') {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label>Name *</Label>
          <Input
            value={values.name ?? ''}
            onChange={(e) => set('name', e.target.value)}
            placeholder="2025/2026"
          />
        </div>
        <div>
          <Label>Start date *</Label>
          <Input type="date" value={values.startDate ?? ''} onChange={(e) => set('startDate', e.target.value)} />
        </div>
        <div>
          <Label>End date *</Label>
          <Input type="date" value={values.endDate ?? ''} onChange={(e) => set('endDate', e.target.value)} />
        </div>
        {activeToggle('isActive')}
      </div>
    );
  }

  if (type === 'semester') {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Academic year *</Label>
          <Select value={values.academicYearId ?? ''} onChange={(e) => set('academicYearId', e.target.value)}>
            <option value="">Select year</option>
            {lookup.academicYears.map((year) => (
              <option key={year.id} value={year.id}>
                {year.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Name *</Label>
          <Input
            value={values.name ?? ''}
            onChange={(e) => set('name', e.target.value)}
            placeholder="Semester 1"
          />
        </div>
        <div>
          <Label>Start date *</Label>
          <Input type="date" value={values.startDate ?? ''} onChange={(e) => set('startDate', e.target.value)} />
        </div>
        <div>
          <Label>End date *</Label>
          <Input type="date" value={values.endDate ?? ''} onChange={(e) => set('endDate', e.target.value)} />
        </div>
        {activeToggle('isActive')}
      </div>
    );
  }

  if (type === 'grade') {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Name *</Label>
          <Input
            value={values.name ?? ''}
            onChange={(e) => set('name', e.target.value)}
            placeholder="Grade 9"
          />
        </div>
        <div>
          <Label>Level *</Label>
          <Input
            type="number"
            min={1}
            max={12}
            value={values.level ?? '1'}
            onChange={(e) => set('level', e.target.value)}
          />
        </div>
      </div>
    );
  }

  if (type === 'section') {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Grade *</Label>
          <Select value={values.gradeId ?? ''} onChange={(e) => set('gradeId', e.target.value)}>
            <option value="">Select grade</option>
            {lookup.grades.map((grade) => (
              <option key={grade.id} value={grade.id}>
                {grade.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Section name *</Label>
          <Input
            value={values.name ?? ''}
            onChange={(e) => set('name', e.target.value)}
            placeholder="A"
          />
        </div>
        <div>
          <Label>Capacity</Label>
          <Input
            type="number"
            min={1}
            value={values.capacity ?? ''}
            onChange={(e) => set('capacity', e.target.value)}
          />
        </div>
      </div>
    );
  }

  if (type === 'subject') {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Name *</Label>
          <Input value={values.name ?? ''} onChange={(e) => set('name', e.target.value)} />
        </div>
        <div>
          <Label>Code *</Label>
          <Input value={values.code ?? ''} onChange={(e) => set('code', e.target.value)} />
        </div>
        <div>
          <Label>Department</Label>
          <Select value={values.departmentId ?? ''} onChange={(e) => set('departmentId', e.target.value)}>
            <option value="">None</option>
            {lookup.departments.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name}
              </option>
            ))}
          </Select>
        </div>
        {activeToggle('isActive')}
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <Label>Name *</Label>
        <Input value={values.name ?? ''} onChange={(e) => set('name', e.target.value)} />
      </div>
      <div>
        <Label>Code *</Label>
        <Input value={values.code ?? ''} onChange={(e) => set('code', e.target.value)} />
      </div>
      <div>
        <Label>Campus</Label>
        <Select value={values.campusId ?? ''} onChange={(e) => set('campusId', e.target.value)}>
          <option value="">Unassigned</option>
          {lookup.campuses.map((campus) => (
            <option key={campus.id} value={campus.id}>
              {campus.name}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <Label>Building</Label>
        <Input value={values.building ?? ''} onChange={(e) => set('building', e.target.value)} />
      </div>
      <div>
        <Label>Floor</Label>
        <Input value={values.floor ?? ''} onChange={(e) => set('floor', e.target.value)} />
      </div>
      <div>
        <Label>Capacity</Label>
        <Input
          type="number"
          min={1}
          value={values.capacity ?? ''}
          onChange={(e) => set('capacity', e.target.value)}
        />
      </div>
      <div>
        <Label>QR geofence radius (m)</Label>
        <Input
          type="number"
          min={10}
          value={values.radiusMeters ?? ''}
          onChange={(e) => set('radiusMeters', e.target.value)}
        />
      </div>
      <div>
        <Label>Latitude</Label>
        <Input
          type="number"
          step="any"
          value={values.latitude ?? ''}
          onChange={(e) => set('latitude', e.target.value)}
          placeholder="9.0300"
        />
      </div>
      <div>
        <Label>Longitude</Label>
        <Input
          type="number"
          step="any"
          value={values.longitude ?? ''}
          onChange={(e) => set('longitude', e.target.value)}
          placeholder="38.7400"
        />
      </div>
      <div>
        <Label>Classroom QR</Label>
        <Select value={values.qrEnabled ?? 'false'} onChange={(e) => set('qrEnabled', e.target.value)}>
          <option value="false">Disabled</option>
          <option value="true">Enabled</option>
        </Select>
      </div>
    </div>
  );
}
