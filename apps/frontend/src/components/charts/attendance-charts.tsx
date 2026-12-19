import type { ReactNode } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartCard, ChartEmpty, ChartLegend, ChartLoading, useChartTheme } from './chart-primitives';

export type TrendPoint = { label: string; attendanceRate: number | null; total: number };

export function AttendanceTrendChart({
  data,
  loading,
  title = 'Attendance trend',
  description,
  action,
}: {
  data: TrendPoint[];
  loading?: boolean;
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  const hasData = data.some((d) => d.total > 0 || d.attendanceRate != null);
  const t = useChartTheme();
  return (
    <ChartCard title={title} description={description} action={action}>
      {loading ? (
        <ChartLoading />
      ) : !hasData ? (
        <ChartEmpty title="No trend data yet" description="Attendance trend will appear once records exist for the selected period." />
      ) : (
        <div className="h-[280px] w-full sm:h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="rateFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={t.colors.emerald} stopOpacity={0.28} />
                  <stop offset="95%" stopColor={t.colors.emerald} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="4 4" stroke={t.grid} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: t.axis }} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis tick={{ fontSize: 12, fill: t.axis }} tickLine={false} axisLine={false} domain={[0, 100]} unit="%" width={42} />
              <Tooltip contentStyle={t.tooltip} formatter={(value: number) => [`${value}%`, 'Attendance rate']} />
              <Area type="monotone" dataKey="attendanceRate" name="Attendance rate" stroke={t.colors.emeraldDark} strokeWidth={2.5} fill="url(#rateFill)" activeDot={{ r: 4 }} connectNulls />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}

export type DistributionPoint = { name: string; value: number; color: string };

export function AttendanceDistributionChart({
  data,
  loading,
  title = 'Attendance distribution',
  description,
  centerLabel,
}: {
  data: DistributionPoint[];
  loading?: boolean;
  title?: string;
  description?: string;
  centerLabel?: string;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const t = useChartTheme();
  return (
    <ChartCard title={title} description={description}>
      {loading ? (
        <ChartLoading />
      ) : total === 0 ? (
        <ChartEmpty title="No distribution data" description="Status breakdown will appear when attendance records are available." />
      ) : (
        <div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="82%" paddingAngle={3} strokeWidth={0}>
                  {data.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={t.tooltip} cursor={{ fill: t.dark ? '#1e293b' : '#f8fafc' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          {centerLabel && <p className="-mt-2 mb-2 text-center text-xs text-slate-500 dark:text-slate-400 dark:text-slate-500">{centerLabel}</p>}
          <ChartLegend items={data.filter((d) => d.value > 0).map((d) => ({ label: `${d.name} (${d.value})`, color: d.color }))} />
        </div>
      )}
    </ChartCard>
  );
}

export type TeacherBarPoint = { name: string; attendanceRate: number; attended: number; missed: number; late: number; total: number };

export function TeacherPerformanceChart({
  data,
  loading,
  title = 'Teacher performance',
  description,
}: {
  data: TeacherBarPoint[];
  loading?: boolean;
  title?: string;
  description?: string;
}) {
  const t = useChartTheme();
  return (
    <ChartCard title={title} description={description}>
      {loading ? (
        <ChartLoading height={300} />
      ) : data.length === 0 ? (
        <ChartEmpty title="No teacher performance data" description="Teacher performance will appear for the selected period." />
      ) : (
        <div className="h-[300px] w-full sm:h-[340px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barCategoryGap={18}>
              <CartesianGrid strokeDasharray="4 4" stroke={t.grid} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: t.axis }} tickLine={false} axisLine={false} interval={0} angle={data.length > 5 ? -18 : 0} textAnchor={data.length > 5 ? 'end' : 'middle'} height={data.length > 5 ? 52 : 30} />
              <YAxis tick={{ fontSize: 12, fill: t.axis }} tickLine={false} axisLine={false} domain={[0, 100]} unit="%" width={42} />
              <Tooltip contentStyle={t.tooltip} cursor={{ fill: t.dark ? '#1e293b' : '#f8fafc' }} formatter={(value: number, name: string) => [name === 'attendanceRate' ? `${value}%` : value, name === 'attendanceRate' ? 'Attendance rate' : name]} />
              <Bar dataKey="attendanceRate" name="Attendance rate" fill={t.colors.primary} radius={[6, 6, 0, 0]} maxBarSize={44} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}

export function PersonalAttendanceChart({
  data,
  loading,
  title = 'My attendance by period',
  description,
}: {
  data: { label: string; attended: number; late: number; missed: number }[];
  loading?: boolean;
  title?: string;
  description?: string;
}) {
  const hasData = data.some((d) => d.attended + d.late + d.missed > 0);
  const t = useChartTheme();
  return (
    <ChartCard title={title} description={description}>
      {loading ? (
        <ChartLoading />
      ) : !hasData ? (
        <ChartEmpty title="No personal trend yet" description="Your attendance trend will appear after lectures are recorded." />
      ) : (
        <div className="h-[280px] w-full sm:h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barCategoryGap={16}>
              <CartesianGrid strokeDasharray="4 4" stroke={t.grid} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: t.axis }} tickLine={false} axisLine={false} minTickGap={20} />
              <YAxis tick={{ fontSize: 12, fill: t.axis }} tickLine={false} axisLine={false} allowDecimals={false} width={36} />
              <Tooltip contentStyle={t.tooltip} cursor={{ fill: t.dark ? '#1e293b' : '#f8fafc' }} />
              <Legend wrapperStyle={{ fontSize: 12, color: t.axis }} />
              <Bar dataKey="attended" name="On time / completed" stackId="a" fill={t.colors.emerald} maxBarSize={40} />
              <Bar dataKey="late" name="Late" stackId="a" fill={t.colors.amber} maxBarSize={40} />
              <Bar dataKey="missed" name="Missed / issue" stackId="a" fill={t.colors.rose} radius={[6, 6, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}

export function AttendanceRateLine({
  data,
  loading,
  title = 'Attendance rate',
  description,
}: {
  data: { label: string; rate: number | null }[];
  loading?: boolean;
  title?: string;
  description?: string;
}) {
  const hasData = data.some((d) => d.rate !== null);
  const t = useChartTheme();
  return (
    <ChartCard title={title} description={description}>
      {loading ? (
        <ChartLoading />
      ) : !hasData ? (
        <ChartEmpty title="No rate data yet" description="Your attendance rate trend will appear once records exist." />
      ) : (
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="4 4" stroke={t.grid} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: t.axis }} tickLine={false} axisLine={false} minTickGap={20} />
              <YAxis tick={{ fontSize: 12, fill: t.axis }} tickLine={false} axisLine={false} domain={[0, 100]} unit="%" width={42} />
              <Tooltip contentStyle={t.tooltip} formatter={(v: number) => [`${v}%`, 'Attendance rate']} />
              <Line type="monotone" dataKey="rate" name="Attendance rate" stroke={t.colors.emeraldDark} strokeWidth={2.5} dot={{ r: 3, fill: t.colors.emeraldDark }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}
