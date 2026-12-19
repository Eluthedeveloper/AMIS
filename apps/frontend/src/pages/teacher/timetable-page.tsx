import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Clock, MapPin, BookOpen } from 'lucide-react';
import { schedulesService } from '@/services/schedules.service';
import { PageHeader, StatCard } from '@/components/ui/misc';
import { StateBadge } from '@/components/ui/badge';
import { ErrorState, LoadingState } from '@/components/ui/feedback';
import { DAY_NAMES, WEEK_ORDER } from '@/lib/constants';
import { cn, getErrorMessage , formatClock} from '@/lib/utils';
import type { Schedule } from '@/types';

function minutesBetween(start: string, end: string) {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  return Math.max(0, eh * 60 + em - (sh * 60 + sm));
}

export default function TeacherTimetablePage() {
  const weekQuery = useQuery({
    queryKey: ['teacher', 'week-schedule'],
    queryFn: () => schedulesService.weekSchedule(),
  });
  const todayQuery = useQuery({
    queryKey: ['teacher', 'today-schedule'],
    queryFn: () => schedulesService.todaySchedule(),
  });

  const lectures = weekQuery.data ?? [];
  const todayDay = todayQuery.data?.dayOfWeek;
  const totalMinutes = lectures.reduce((sum, lecture) => sum + minutesBetween(lecture.startTime, lecture.endTime), 0);
  const subjects = new Set(lectures.map((lecture) => lecture.subjectName));

  const byDay = (day: number) => lectures.filter((lecture) => lecture.dayOfWeek === day);

  return (
    <div>
      <PageHeader
        title="My timetable"
        description="Your weekly lecture schedule. Cancelled lectures remain visible for reference."
      />

      {weekQuery.isLoading && <LoadingState label="Loading timetable…" />}
      {weekQuery.isError && (
        <ErrorState message={getErrorMessage(weekQuery.error)} onRetry={() => weekQuery.refetch()} />
      )}

      {weekQuery.data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard title="Weekly lectures" value={lectures.length} icon={<CalendarDays className="h-5 w-5" />} />
            <StatCard
              title="Teaching hours"
              value={`${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`}
              icon={<Clock className="h-5 w-5" />}
              tone="info"
            />
            <StatCard title="Subjects" value={subjects.size} icon={<BookOpen className="h-5 w-5" />} tone="success" />
          </div>

          <div className="overflow-x-auto pb-2">
            <div className="flex min-w-[1000px] gap-3">
              {WEEK_ORDER.map((day) => {
                const dayLectures = byDay(day);
                const isToday = day === todayDay;
                return (
                  <div
                    key={day}
                    className={cn(
                      'flex w-full flex-1 flex-col rounded-xl border bg-white dark:bg-slate-900',
                      isToday ? 'border-primary-300 ring-1 ring-primary-100' : 'border-slate-200 dark:border-slate-700',
                    )}
                  >
                    <div
                      className={cn(
                        'flex items-center justify-between rounded-t-xl border-b px-3 py-2.5',
                        isToday ? 'border-primary-100 bg-primary-50' : 'border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950',
                      )}
                    >
                      <span className={cn('text-sm font-semibold', isToday ? 'text-primary-700' : 'text-slate-700 dark:text-slate-200')}>
                        {DAY_NAMES[day]}
                      </span>
                      <span className="text-xs text-slate-400 dark:text-slate-500">{dayLectures.length}</span>
                    </div>
                    <div className="flex flex-1 flex-col gap-2 p-2">
                      {dayLectures.length === 0 && (
                        <p className="px-1 py-6 text-center text-xs text-slate-400 dark:text-slate-500">No lectures</p>
                      )}
                      {dayLectures.map((lecture: Schedule) => (
                        <div
                          key={lecture.id}
                          className={cn(
                            'rounded-lg border p-2.5',
                            lecture.status === 'CANCELLED'
                              ? 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 opacity-70'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900',
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                              {formatClock(lecture.startTime)}–{formatClock(lecture.endTime)}
                            </span>
                            <StateBadge state={lecture.status} />
                          </div>
                          <p className="mt-1 truncate text-sm font-medium text-slate-800 dark:text-slate-100">{lecture.subjectName}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">
                            {lecture.gradeName} {lecture.sectionName}
                          </p>
                          <p className="mt-1 flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
                            <MapPin className="h-3 w-3" /> {lecture.classroomName}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
