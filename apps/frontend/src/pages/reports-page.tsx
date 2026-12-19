import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileBarChart } from 'lucide-react';
import { toast } from 'sonner';
import { reportsService } from '@/services/reports.service';
import { academicService } from '@/services/academic.service';
import { teachersService } from '@/services/teachers.service';
import { PageHeader, SectionCard, StatCard } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { StatusBadge } from '@/components/ui/badge';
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
import { downloadBlob, formatDate, getErrorMessage, toDateInput , formatTime, formatClock} from '@/lib/utils';

type ReportTab = 'attendance' | 'teacher' | 'missed';

function monthStart() {
  const now = new Date();
  return toDateInput(new Date(now.getFullYear(), now.getMonth(), 1));
}

export default function ReportsPage() {
  const [tab, setTab] = useState<ReportTab>('attendance');
  const [filters, setFilters] = useState({
    dateFrom: monthStart(),
    dateTo: toDateInput(new Date()),
    teacherId: '',
    subjectId: '',
    gradeId: '',
    sectionId: '',
    status: '',
  });
  const [downloading, setDownloading] = useState(false);

  const lookupQuery = useQuery({ queryKey: ['academic', 'lookup'], queryFn: () => academicService.lookup() });
  const teachersQuery = useQuery({
    queryKey: ['teachers', 'all'],
    queryFn: () => teachersService.list({ pageSize: 100 }),
  });
  const lookup = lookupQuery.data;
  const teachers = teachersQuery.data?.items ?? [];

  const params = {
    dateFrom: filters.dateFrom || undefined,
    dateTo: filters.dateTo || undefined,
    teacherId: filters.teacherId || undefined,
    subjectId: filters.subjectId || undefined,
    gradeId: filters.gradeId || undefined,
    sectionId: filters.sectionId || undefined,
    status: filters.status || undefined,
  };

  const attendanceQuery = useQuery({
    queryKey: ['reports', 'attendance', params],
    queryFn: () => reportsService.attendance(params),
    enabled: tab === 'attendance',
  });
  const summaryQuery = useQuery({
    queryKey: ['reports', 'teacher-summary', params],
    queryFn: () => reportsService.teacherSummary(params),
    enabled: tab === 'teacher',
  });
  const missedQuery = useQuery({
    queryKey: ['reports', 'missed', params],
    queryFn: () => reportsService.missed(params),
    enabled: tab === 'missed',
  });

  const sections = (lookup?.sections ?? []).filter((s) => !filters.gradeId || s.gradeId === filters.gradeId);

  const download = async (kind: 'attendance' | 'missed') => {
    setDownloading(true);
    try {
      const csv =
        kind === 'attendance'
          ? await reportsService.downloadAttendanceCsv(params)
          : await reportsService.downloadMissedCsv(params);
      downloadBlob(csv, `${kind}-report-${filters.dateFrom || 'all'}-${filters.dateTo || 'all'}.csv`);
      toast.success('Report downloaded');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDownloading(false);
    }
  };

  const activeError =
    (tab === 'attendance' && attendanceQuery.error) ||
    (tab === 'teacher' && summaryQuery.error) ||
    (tab === 'missed' && missedQuery.error);
  const activeLoading =
    (tab === 'attendance' && attendanceQuery.isLoading) ||
    (tab === 'teacher' && summaryQuery.isLoading) ||
    (tab === 'missed' && missedQuery.isLoading);

  const attendance = attendanceQuery.data;
  const summary = summaryQuery.data;
  const missed = missedQuery.data;

  return (
    <div>
      <PageHeader
        title="Reports & analytics"
        description="Filter attendance, review teacher performance and export CSV reports."
        actions={
          <>
            <Button variant="outline" onClick={() => download('attendance')} disabled={downloading}>
              <Download className="h-4 w-4" /> Attendance CSV
            </Button>
            <Button variant="outline" onClick={() => download('missed')} disabled={downloading}>
              <Download className="h-4 w-4" /> Missed CSV
            </Button>
          </>
        }
      />

      <SectionCard title="Filters" description="Reports use school-local lecture dates." className="mb-6">
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label>From</Label>
            <Input type="date" value={filters.dateFrom} onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })} />
          </div>
          <div>
            <Label>To</Label>
            <Input type="date" value={filters.dateTo} onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })} />
          </div>
          <div>
            <Label>Teacher</Label>
            <Select value={filters.teacherId} onChange={(e) => setFilters({ ...filters, teacherId: e.target.value })}>
              <option value="">All teachers</option>
              {teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.fullName}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Subject</Label>
            <Select value={filters.subjectId} onChange={(e) => setFilters({ ...filters, subjectId: e.target.value })}>
              <option value="">All subjects</option>
              {(lookup?.subjects ?? []).map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Grade</Label>
            <Select
              value={filters.gradeId}
              onChange={(e) => setFilters({ ...filters, gradeId: e.target.value, sectionId: '' })}
            >
              <option value="">All grades</option>
              {(lookup?.grades ?? []).map((grade) => (
                <option key={grade.id} value={grade.id}>
                  {grade.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Section</Label>
            <Select value={filters.sectionId} onChange={(e) => setFilters({ ...filters, sectionId: e.target.value })}>
              <option value="">All sections</option>
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Status</Label>
            <Select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
              <option value="">All statuses</option>
              <option value="ON_TIME">On time</option>
              <option value="LATE">Late</option>
              <option value="COMPLETED">Completed</option>
              <option value="MISSED">Missed</option>
              <option value="MISSING_SIGN_OUT">Missing sign-out</option>
            </Select>
          </div>
          <div className="flex items-end">
            <Button
              variant="outline"
              className="w-full"
              onClick={() =>
                setFilters({
                  dateFrom: monthStart(),
                  dateTo: toDateInput(new Date()),
                  teacherId: '',
                  subjectId: '',
                  gradeId: '',
                  sectionId: '',
                  status: '',
                })
              }
            >
              Reset filters
            </Button>
          </div>
        </div>
      </SectionCard>

      <div className="mb-4">
        <Tabs value={tab} onValueChange={(value) => setTab(value as ReportTab)}>
          <TabsList>
            <TabsTrigger value="attendance">Attendance</TabsTrigger>
            <TabsTrigger value="teacher">Teacher summary</TabsTrigger>
            <TabsTrigger value="missed">Missed lectures</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {activeLoading && <LoadingState label="Building report…" />}
      {activeError && (
        <ErrorState
          message={getErrorMessage(activeError)}
          onRetry={() => {
            if (tab === 'attendance') attendanceQuery.refetch();
            if (tab === 'teacher') summaryQuery.refetch();
            if (tab === 'missed') missedQuery.refetch();
          }}
        />
      )}

      {tab === 'attendance' && attendance && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            <StatCard title="Records" value={attendance.summary.total} icon={<FileBarChart className="h-5 w-5" />} />
            <StatCard title="On time" value={attendance.summary.onTime} tone="success" />
            <StatCard title="Late" value={attendance.summary.late} tone="warning" />
            <StatCard title="Completed" value={attendance.summary.completed} tone="success" />
            <StatCard title="Missed" value={attendance.summary.missed} tone="danger" />
            <StatCard title="No sign-out" value={attendance.summary.missingSignOut} tone="warning" />
            <StatCard
              title="Attendance %"
              value={attendance.summary.attendancePercentage !== null ? `${attendance.summary.attendancePercentage}%` : '—'}
              tone="info"
            />
          </div>

          <SectionCard title="Attendance detail" description={`${attendance.rows.length} record(s)`}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Scheduled</TableHead>
                  <TableHead>Actual</TableHead>
                  <TableHead>Late</TableHead>
                  <TableHead>Verification</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendance.rows.length === 0 && <TableEmpty colSpan={9}>No attendance records for this period.</TableEmpty>}
                {attendance.rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium text-slate-800 dark:text-slate-100">{formatDate(row.lectureDate)}</TableCell>
                    <TableCell>{row.teacherName}</TableCell>
                    <TableCell>{row.subjectName}</TableCell>
                    <TableCell>
                      {row.gradeName} {row.sectionName}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
                      {formatClock(row.scheduledStart)}
                      <div>{formatClock(row.scheduledEnd)}</div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
                      {row.actualStart ? formatTime(row.actualStart) : '—'}
                      <div>{row.actualEnd ? formatTime(row.actualEnd) : '—'}</div>
                    </TableCell>
                    <TableCell>{row.lateMinutes ? `${row.lateMinutes}m` : '—'}</TableCell>
                    <TableCell className="text-xs">
                      <span className={row.gpsVerified ? 'text-emerald-600' : 'text-slate-400 dark:text-slate-500'}>GPS </span>
                      <span className={row.qrVerified ? 'text-emerald-600' : 'text-slate-400 dark:text-slate-500'}>QR</span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>
        </div>
      )}

      {tab === 'teacher' && summary && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Teachers" value={summary.byTeacher.length} />
            <StatCard title="Records" value={summary.summary.total} />
            <StatCard title="Missed" value={summary.summary.missed} tone="danger" />
            <StatCard
              title="Overall %"
              value={summary.summary.attendancePercentage !== null ? `${summary.summary.attendancePercentage}%` : '—'}
              tone="info"
            />
          </div>
          <SectionCard title="Teacher performance" description="Attendance rate excludes pending lectures.">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Attended</TableHead>
                  <TableHead>Late</TableHead>
                  <TableHead>Missed</TableHead>
                  <TableHead>Attendance %</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summary.byTeacher.length === 0 && <TableEmpty colSpan={6}>No data for this period.</TableEmpty>}
                {summary.byTeacher.map((row) => (
                  <TableRow key={row.teacherId}>
                    <TableCell className="font-medium text-slate-800 dark:text-slate-100">{row.teacherName}</TableCell>
                    <TableCell>{row.total}</TableCell>
                    <TableCell>{row.attended}</TableCell>
                    <TableCell>{row.late}</TableCell>
                    <TableCell>{row.missed}</TableCell>
                    <TableCell className="font-medium">
                      {row.attendancePercentage !== null ? `${row.attendancePercentage}%` : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>
        </div>
      )}

      {tab === 'missed' && missed && (
        <SectionCard title="Missed lecture report" description={`${missed.rows.length} alert(s)`}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Teacher</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Message</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {missed.rows.length === 0 && <TableEmpty colSpan={7}>No missed lectures for this period.</TableEmpty>}
              {missed.rows.map((row, index) => (
                <TableRow key={String(row.id ?? index)}>
                  <TableCell className="font-medium text-slate-800 dark:text-slate-100">
                    {formatDate(String(row.lectureDate ?? ''))}
                  </TableCell>
                  <TableCell>{String(row.teacherName ?? '')}</TableCell>
                  <TableCell className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400 dark:text-slate-500">
                    {String(row.type ?? '').replace(/_/g, ' ')}
                  </TableCell>
                  <TableCell>{String(row.subjectName ?? '')}</TableCell>
                  <TableCell>
                    {String(row.gradeName ?? '')} {String(row.sectionName ?? '')}
                  </TableCell>
                  <TableCell>{String(row.status ?? '')}</TableCell>
                  <TableCell className="max-w-[320px] whitespace-normal text-slate-600 dark:text-slate-300">
                    {String(row.message ?? '')}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </SectionCard>
      )}
    </div>
  );
}
