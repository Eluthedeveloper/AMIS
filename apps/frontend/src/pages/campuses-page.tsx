import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, LocateFixed, MapPin, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { campusService } from '@/services/campus.service';
import { PageHeader } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Input, Label, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback';
import { getCurrentPosition } from '@/lib/geolocation';
import { getErrorMessage } from '@/lib/utils';
import type { Campus } from '@/types';

interface CampusForm {
  name: string;
  code: string;
  address: string;
  latitude: string;
  longitude: string;
  radiusMeters: string;
  gpsAccuracyThresholdMeters: string;
  isActive: string;
}

const emptyForm: CampusForm = {
  name: '',
  code: '',
  address: '',
  latitude: '',
  longitude: '',
  radiusMeters: '200',
  gpsAccuracyThresholdMeters: '150',
  isActive: 'true',
};

export default function CampusesPage() {
  const queryClient = useQueryClient();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [values, setValues] = useState<CampusForm>(emptyForm);
  const [locating, setLocating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Campus | null>(null);

  const campusesQuery = useQuery({
    queryKey: ['campuses'],
    queryFn: () => campusService.list(),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['campuses'] });
    queryClient.invalidateQueries({ queryKey: ['academic', 'lookup'] });
  };

  const set = (key: keyof CampusForm, value: string) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const openCreate = () => {
    setEditingId(null);
    setValues(emptyForm);
    setEditorOpen(true);
  };

  const openEdit = (campus: Campus) => {
    setEditingId(campus.id);
    setValues({
      name: campus.name,
      code: campus.code,
      address: campus.address ?? '',
      latitude: String(campus.latitude),
      longitude: String(campus.longitude),
      radiusMeters: String(campus.radiusMeters),
      gpsAccuracyThresholdMeters: String(campus.gpsAccuracyThresholdMeters),
      isActive: campus.isActive ? 'true' : 'false',
    });
    setEditorOpen(true);
  };

  const useMyLocation = async () => {
    setLocating(true);
    try {
      const position = await getCurrentPosition();
      setValues((prev) => ({
        ...prev,
        latitude: position.latitude.toFixed(7),
        longitude: position.longitude.toFixed(7),
      }));
      toast.success('Location captured');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to read your location');
    } finally {
      setLocating(false);
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!values.name.trim() || !values.code.trim()) {
        throw new Error('Name and code are required.');
      }
      if (!values.latitude.trim() || !values.longitude.trim()) {
        throw new Error('Latitude and longitude are required.');
      }
      const payload = {
        name: values.name.trim(),
        code: values.code.trim(),
        address: values.address.trim() || undefined,
        latitude: Number(values.latitude),
        longitude: Number(values.longitude),
        radiusMeters: values.radiusMeters ? Number(values.radiusMeters) : undefined,
        gpsAccuracyThresholdMeters: values.gpsAccuracyThresholdMeters
          ? Number(values.gpsAccuracyThresholdMeters)
          : undefined,
        isActive: values.isActive === 'true',
      };
      if (editingId) await campusService.update(editingId, payload);
      else await campusService.create(payload);
    },
    onSuccess: () => {
      toast.success(editingId ? 'Campus updated' : 'Campus created');
      setEditorOpen(false);
      setEditingId(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!deleteTarget) return;
      await campusService.remove(deleteTarget.id);
    },
    onSuccess: () => {
      toast.success('Campus deleted');
      setDeleteTarget(null);
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const campuses = campusesQuery.data ?? [];

  return (
    <div>
      <PageHeader
        title="Campuses"
        description="Each campus has its own GPS area. Classrooms belong to a campus, and sign-in is verified against that campus."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add campus
          </Button>
        }
      />

      {campusesQuery.isLoading && <LoadingState label="Loading campuses…" />}
      {campusesQuery.isError && (
        <ErrorState message={getErrorMessage(campusesQuery.error)} onRetry={() => campusesQuery.refetch()} />
      )}

      {campusesQuery.isSuccess && campuses.length === 0 && (
        <div className="surface">
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="No campuses yet"
            description="Add your first campus with its GPS center and allowed radius."
            action={
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" /> Add campus
              </Button>
            }
          />
        </div>
      )}

      {campuses.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {campuses.map((campus) => (
            <div key={campus.id} className="surface surface-hover flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200/70 bg-emerald-50 text-emerald-600">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{campus.name}</p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">{campus.code}</p>
                  </div>
                </div>
                <Badge
                  className={
                    campus.isActive
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 dark:text-slate-500'
                  }
                >
                  {campus.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>

              <p className="mt-3 flex items-start gap-1.5 text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                <span>{campus.address || 'No address set'}</span>
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-2.5">
                  <p className="text-slate-400 dark:text-slate-500">Center</p>
                  <p className="mt-0.5 font-medium text-slate-700 dark:text-slate-200">
                    {Number(campus.latitude).toFixed(5)}, {Number(campus.longitude).toFixed(5)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-2.5">
                  <p className="text-slate-400 dark:text-slate-500">Radius</p>
                  <p className="mt-0.5 font-medium text-slate-700 dark:text-slate-200">{campus.radiusMeters} m</p>
                </div>
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-2.5">
                  <p className="text-slate-400 dark:text-slate-500">Max accuracy</p>
                  <p className="mt-0.5 font-medium text-slate-700 dark:text-slate-200">{campus.gpsAccuracyThresholdMeters} m</p>
                </div>
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-2.5">
                  <p className="flex items-center gap-1 text-slate-400 dark:text-slate-500">
                    <Users className="h-3 w-3" /> Classrooms
                  </p>
                  <p className="mt-0.5 font-medium text-slate-700 dark:text-slate-200">{campus.classroomCount ?? 0}</p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-end gap-1 border-t border-slate-100 dark:border-slate-800 pt-3">
                <Button variant="ghost" size="sm" onClick={() => openEdit(campus)}>
                  <Pencil className="h-4 w-4" /> Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                  onClick={() => setDeleteTarget(campus)}
                >
                  <Trash2 className="h-4 w-4" /> Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog
        open={editorOpen}
        onClose={() => {
          if (!saveMutation.isPending) setEditorOpen(false);
        }}
        title={editingId ? 'Edit campus' : 'Add campus'}
        description="Set the GPS center and allowed sign-in radius for this campus."
        footer={
          <>
            <Button variant="outline" onClick={() => setEditorOpen(false)} disabled={saveMutation.isPending}>
              Cancel
            </Button>
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving…' : editingId ? 'Save changes' : 'Create campus'}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Name *</Label>
            <Input value={values.name} onChange={(e) => set('name', e.target.value)} placeholder="Main Campus" />
          </div>
          <div>
            <Label>Code *</Label>
            <Input value={values.code} onChange={(e) => set('code', e.target.value)} placeholder="MAIN" />
          </div>
          <div className="sm:col-span-2">
            <Label>Address</Label>
            <Input
              value={values.address}
              onChange={(e) => set('address', e.target.value)}
              placeholder="Bole Sub-city, Addis Ababa"
            />
          </div>
          <div>
            <Label>Latitude *</Label>
            <Input
              type="number"
              step="any"
              value={values.latitude}
              onChange={(e) => set('latitude', e.target.value)}
              placeholder="9.0300000"
            />
          </div>
          <div>
            <Label>Longitude *</Label>
            <Input
              type="number"
              step="any"
              value={values.longitude}
              onChange={(e) => set('longitude', e.target.value)}
              placeholder="38.7400000"
            />
          </div>
          <div className="sm:col-span-2">
            <Button variant="outline" size="sm" onClick={() => void useMyLocation()} disabled={locating}>
              <LocateFixed className={locating ? 'h-4 w-4 animate-pulse' : 'h-4 w-4'} />
              {locating ? 'Locating…' : 'Use my current location'}
            </Button>
            <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
              Stand at the campus center before capturing. Requires HTTPS or localhost.
            </p>
          </div>
          <div>
            <Label>Radius (m)</Label>
            <Input
              type="number"
              min={20}
              max={5000}
              value={values.radiusMeters}
              onChange={(e) => set('radiusMeters', e.target.value)}
            />
          </div>
          <div>
            <Label>Max GPS accuracy (m)</Label>
            <Input
              type="number"
              min={5}
              max={1000}
              value={values.gpsAccuracyThresholdMeters}
              onChange={(e) => set('gpsAccuracyThresholdMeters', e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Label>Status</Label>
            <Select value={values.isActive} onChange={(e) => set('isActive', e.target.value)}>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </Select>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate()}
        title="Delete campus"
        description={
          deleteTarget
            ? `Delete “${deleteTarget.name}”? Classrooms assigned to it will become unassigned.`
            : undefined
        }
        confirmLabel="Delete campus"
        destructive
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
