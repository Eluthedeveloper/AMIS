import {
  Bell,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  Search,
  Settings,
  TrendingUp,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const nav = [
  { icon: LayoutDashboard, label: 'Dashboard', active: true },
  { icon: CalendarDays, label: 'Schedules' },
  { icon: Users, label: 'Teachers' },
  { icon: ClipboardList, label: 'Reports' },
  { icon: Settings, label: 'Settings' },
];

const rows = [
  { time: '08:00', teacher: 'Abebe Kebede', subject: 'Mathematics', status: 'On time', tone: 'emerald' },
  { time: '09:00', teacher: 'Sara Tesfaye', subject: 'Physics', status: 'On time', tone: 'emerald' },
  { time: '10:00', teacher: 'Dawit Mekonnen', subject: 'English', status: 'Late', tone: 'amber' },
  { time: '11:00', teacher: 'Hana Girma', subject: 'Biology', status: 'Missed', tone: 'red' },
];

const statCards = [
  { label: 'Active teachers', value: '24', change: '+2' },
  { label: 'Lectures started', value: '18', change: '92%' },
  { label: 'Attendance', value: '96%', change: '+4%' },
];

const bars = [42, 58, 50, 72, 66, 84, 78];

export function DashboardPreview({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 shadow-[0_30px_80px_-40px_rgba(15,23,42,0.35)]',
        className,
      )}
    >
      <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
        <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
        <div className="mx-auto hidden rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-[10px] text-slate-400 dark:text-slate-500 sm:block">
          app.yourschool.edu.et
        </div>
      </div>

      <div className="flex">
        <aside className="hidden w-40 shrink-0 flex-col justify-between border-r border-slate-100 dark:border-slate-800 bg-slate-50/50 p-3 sm:flex">
          <div>
            <div className="mb-4 flex items-center gap-2 px-1">
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900 text-[9px] font-bold text-white">
                AIS
              </div>
              <div>
                <p className="text-[10px] font-semibold leading-tight text-slate-800 dark:text-slate-100">AIS</p>
                <p className="text-[8px] text-slate-400 dark:text-slate-500">Attendance System</p>
              </div>
            </div>
            <nav className="space-y-0.5">
              {nav.map((item) => (
                <div
                  key={item.label}
                  className={cn(
                    'flex items-center gap-2 rounded-md px-2 py-1.5 text-[10px]',
                    item.active ? 'bg-white dark:bg-slate-900 font-medium text-emerald-700 shadow-sm' : 'text-slate-500 dark:text-slate-400 dark:text-slate-500',
                  )}
                >
                  <item.icon className="h-3 w-3" />
                  {item.label}
                </div>
              ))}
            </nav>
          </div>
          <div className="rounded-lg border border-slate-200/70 dark:border-slate-700/70 bg-white dark:bg-slate-900 p-2">
            <p className="text-[8px] font-medium text-slate-500 dark:text-slate-400 dark:text-slate-500">Administration</p>
            <p className="text-[8px] text-slate-400 dark:text-slate-500">Registrar access</p>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-4 py-2.5">
            <div>
              <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-100">Life School dashboard</p>
              <p className="text-[9px] text-slate-400 dark:text-slate-500">Monday · Live monitoring</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="hidden items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[9px] text-slate-400 dark:text-slate-500 sm:flex">
                <Search className="h-2.5 w-2.5" /> Search
              </div>
              <div className="relative rounded-md p-1 text-slate-400 dark:text-slate-500">
                <Bell className="h-3 w-3" />
                <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </div>
              <div className="h-5 w-5 rounded-full bg-emerald-600 text-center text-[8px] font-semibold leading-5 text-white">
                AK
              </div>
            </div>
          </div>

          <div className="space-y-2.5 p-3 sm:p-4">
            <div className="grid grid-cols-3 gap-2">
              {statCards.map((stat) => (
                <div key={stat.label} className="rounded-lg border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <p className="truncate text-[8px] text-slate-400 dark:text-slate-500">{stat.label}</p>
                  <p className="mt-0.5 text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-100">{stat.value}</p>
                  <p className="mt-0.5 flex items-center gap-0.5 text-[8px] font-medium text-emerald-600 dark:text-emerald-400">
                    <TrendingUp className="h-2 w-2" /> {stat.change}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2 rounded-lg border border-slate-100 dark:border-slate-800 p-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[9px] font-semibold text-slate-700 dark:text-slate-200">Attendance trend</p>
                  <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[7px] font-medium text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                    This week
                  </span>
                </div>
                <svg viewBox="0 0 300 80" className="mt-1.5 h-16 w-full" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="previewArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[20, 40, 60].map((y) => (
                    <line key={y} x1="0" y1={y} x2="300" y2={y} className="text-slate-100 dark:text-slate-800" stroke="currentColor" strokeWidth="1" />
                  ))}
                  <path
                    d="M0,58 C30,50 45,36 75,40 C105,44 120,22 150,26 C180,30 195,14 225,18 C255,22 275,10 300,8 L300,80 L0,80 Z"
                    fill="url(#previewArea)"
                  />
                  <path
                    d="M0,58 C30,50 45,36 75,40 C105,44 120,22 150,26 C180,30 195,14 225,18 C255,22 275,10 300,8"
                    fill="none"
                    stroke="#059669"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <circle cx="300" cy="8" r="2.5" fill="#059669" />
                </svg>
                <div className="mt-1 flex justify-between text-[7px] text-slate-400 dark:text-slate-500">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-slate-100 dark:border-slate-800 p-2.5">
                <p className="text-[9px] font-semibold text-slate-700 dark:text-slate-200">Completion</p>
                <div className="mt-2 flex items-end gap-1">
                  {bars.map((h, i) => (
                    <div
                      key={i}
                      className={cn('flex-1 rounded-sm', i === bars.length - 1 ? 'bg-emerald-500' : 'bg-emerald-200 dark:bg-emerald-500/30')}
                      style={{ height: `${h * 0.5}px` }}
                    />
                  ))}
                </div>
                <p className="mt-2 text-[8px] text-slate-400 dark:text-slate-500">96% of lectures completed</p>
              </div>
            </div>

            <div className="hidden overflow-hidden rounded-lg border border-slate-100 dark:border-slate-800 sm:block">
              <div className="grid grid-cols-[48px_1fr_1fr_58px] gap-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 px-2.5 py-1.5 text-[8px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                <span>Time</span>
                <span>Teacher</span>
                <span>Subject</span>
                <span>Status</span>
              </div>
              {rows.map((row) => (
                <div
                  key={row.time}
                  className="grid grid-cols-[48px_1fr_1fr_58px] items-center gap-2 border-b border-slate-50 px-2.5 py-1.5 text-[9px] last:border-0"
                >
                  <span className="font-medium text-slate-600 dark:text-slate-300">{row.time}</span>
                  <span className="truncate text-slate-700 dark:text-slate-200">{row.teacher}</span>
                  <span className="truncate text-slate-500 dark:text-slate-400 dark:text-slate-500">{row.subject}</span>
                  <span
                    className={cn(
                      'inline-flex w-fit items-center gap-1 rounded-full px-1.5 py-0.5 text-[7px] font-medium',
                      row.tone === 'emerald' && 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
                      row.tone === 'amber' && 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
                      row.tone === 'red' && 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400',
                    )}
                  >
                    <span className="h-1 w-1 rounded-full bg-current" />
                    {row.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
