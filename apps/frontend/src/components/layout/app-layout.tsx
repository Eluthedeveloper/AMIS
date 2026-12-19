import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  BookOpen,
  Building2,
  CalendarClock,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileBarChart,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Repeat,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useUnreadNotifications } from '@/hooks/use-notifications';
import { settingsService } from '@/services/misc.service';
import { Avatar } from '@/components/ui/misc';
import type { Role } from '@/types';

interface NavItem { to: string; label: string; icon: React.ReactNode; end?: boolean; }
interface NavGroup { label: string; items: NavItem[]; }

const adminGroups: NavGroup[] = [
  { label: 'Overview', items: [
    { to: '/admin', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { to: '/admin/monitoring', label: 'Live monitoring', icon: <MapPin className="h-4 w-4" /> },
  ]},
  { label: 'Academic', items: [
    { to: '/schedules', label: 'Schedules', icon: <CalendarDays className="h-4 w-4" /> },
    { to: '/teachers', label: 'Teachers', icon: <Users className="h-4 w-4" /> },
    { to: '/admin/staff', label: 'Staff', icon: <ClipboardList className="h-4 w-4" /> },
    { to: '/academics', label: 'Academics', icon: <GraduationCap className="h-4 w-4" /> },
    { to: '/campuses', label: 'Campuses', icon: <Building2 className="h-4 w-4" /> },
  ]},
  { label: 'Monitoring', items: [
    { to: '/admin/missed', label: 'Missed lectures', icon: <CalendarClock className="h-4 w-4" /> },
    { to: '/admin/corrections', label: 'Corrections', icon: <ClipboardCheck className="h-4 w-4" /> },
    { to: '/substitutes', label: 'Substitutes', icon: <Repeat className="h-4 w-4" /> },
  ]},
  { label: 'Insights', items: [
    { to: '/reports', label: 'Reports', icon: <FileBarChart className="h-4 w-4" />, end: true },
    { to: '/reports/staff', label: 'Staff attendance', icon: <FileBarChart className="h-4 w-4" /> },
  ] },
  { label: 'System', items: [{ to: '/settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> }] },
];

const staffGroups: NavGroup[] = [
  { label: 'Overview', items: [
    { to: '/staff', label: 'My attendance', icon: <ClipboardCheck className="h-4 w-4" />, end: true },
  ]},
];

const teacherGroups: NavGroup[] = [
  { label: 'Overview', items: [
    { to: '/teacher', label: 'My dashboard', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { to: '/teacher/timetable', label: 'My timetable', icon: <BookOpen className="h-4 w-4" /> },
  ]},
  { label: 'Teaching', items: [
    { to: '/teacher/attendance', label: 'My attendance', icon: <ClipboardList className="h-4 w-4" /> },
    { to: '/teacher/corrections', label: 'Corrections', icon: <ClipboardCheck className="h-4 w-4" /> },
  ]},
];

function groupsForRole(role: Role): NavGroup[] { if (role === 'TEACHER') return teacherGroups; if (role === 'STAFF') return staffGroups; return adminGroups; }

function useSchoolName() {
  const { data } = useQuery({ queryKey: ['school-location'], queryFn: settingsService.schoolLocation, staleTime: 5 * 60_000 });
  return data?.schoolName?.trim() || 'Your School';
}

function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('ais.sidebar.collapsed') === '1';
  });
  useEffect(() => { window.localStorage.setItem('ais.sidebar.collapsed', collapsed ? '1' : '0'); }, [collapsed]);
  return { collapsed, setCollapsed };
}

function SidebarContent({ onNavigate, schoolName, collapsed = false, onToggleCollapse }: { onNavigate?: () => void; schoolName: string; collapsed?: boolean; onToggleCollapse?: () => void; }) {
  const { user } = useAuth();
  if (!user) return null;
  const groups = groupsForRole(user.role);

  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex items-center gap-3 px-4 py-5', collapsed && 'justify-center px-2')}>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-[11px] font-bold tracking-wide text-white shadow-sm shadow-slate-900/10 dark:bg-emerald-600">
          AIS
        </div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold leading-tight tracking-tight text-slate-900 dark:text-slate-100">{schoolName}</p>
            <p className="truncate text-xs text-slate-400 dark:text-slate-500">Attendance workspace</p>
          </div>
        )}
        {onToggleCollapse && !collapsed && (
          <button type="button" onClick={onToggleCollapse} className="hidden rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 lg:inline-flex" aria-label="Collapse sidebar" title="Collapse sidebar">
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {collapsed && onToggleCollapse && (
        <div className="hidden px-2 pb-3 lg:block">
          <button type="button" onClick={onToggleCollapse} className="flex w-full items-center justify-center rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200" aria-label="Expand sidebar" title="Expand sidebar">
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      <nav className={cn('flex-1 space-y-5 overflow-y-auto pb-4', collapsed ? 'px-2' : 'px-3')}>
        {groups.map((group) => (
          <div key={group.label}>
            {!collapsed && <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">{group.label}</p>}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} onClick={onNavigate} title={collapsed ? item.label : undefined}
                  className={({ isActive }) => cn('group relative flex items-center gap-3 rounded-xl text-sm font-medium transition-all duration-200', collapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2.5', isActive ? 'bg-slate-900 text-white shadow-sm shadow-slate-900/10 dark:bg-slate-100 dark:text-slate-900' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100')}>
                  {({ isActive }) => (
                    <>
                      <span className={cn('shrink-0 transition-colors', isActive ? 'text-emerald-300 dark:text-emerald-600' : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300')}>{item.icon}</span>
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className={cn('border-t border-slate-100 p-3 dark:border-slate-800', collapsed && 'px-2')}>
        <div className={cn('flex items-center gap-2.5 rounded-xl border border-slate-200/70 bg-slate-50/80 dark:border-slate-700/70 dark:bg-slate-800/60', collapsed ? 'justify-center p-2.5' : 'px-3 py-2.5')}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">{user.role === 'TEACHER' ? 'Teacher portal' : user.role === 'STAFF' ? 'Staff portal' : 'Administration'}</p>
              <p className="truncate text-[11px] text-slate-400 dark:text-slate-500">{user.role.replace('_', ' ').toLowerCase()}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { data: unread } = useUnreadNotifications();
  const schoolName = useSchoolName();
  const { collapsed, setCollapsed } = useSidebarCollapsed();
  const { theme, preference, setPreference } = useTheme();

  useEffect(() => { setMobileOpen(false); setMenuOpen(false); }, [location.pathname]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const handleLogout = async () => { await logout(); navigate('/login', { replace: true }); };
  const unreadCount = unread?.unread ?? 0;
  const groups = user ? groupsForRole(user.role) : [];
  const activeItem = useMemo(() => groups.flatMap((g) => g.items).filter((item) => item.end ? location.pathname === item.to : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)).sort((a, b) => b.to.length - a.to.length)[0] ?? null, [groups, location.pathname]);
  const activeGroup = useMemo(() => groups.find((g) => g.items.some((i) => i.to === activeItem?.to))?.label ?? 'Workspace', [groups, activeItem]);

  return (
    <div className="relative min-h-screen bg-[#f6f8fb] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(70rem_40rem_at_110%_-10%,rgba(16,185,129,0.08),transparent),radial-gradient(40rem_30rem_at_-10%_10%,rgba(15,23,42,0.04),transparent)] dark:bg-[radial-gradient(70rem_40rem_at_110%_-10%,rgba(16,185,129,0.10),transparent),radial-gradient(40rem_30rem_at_-10%_10%,rgba(255,255,255,0.02),transparent)]" />

      <aside className={cn('fixed inset-y-0 left-0 z-30 hidden border-r border-slate-200/80 bg-white/95 backdrop-blur xl:bg-white lg:block transition-[width] duration-300 dark:border-slate-800 dark:bg-slate-900/95 xl:dark:bg-slate-900', collapsed ? 'w-[84px]' : 'w-[272px]')}>
        <SidebarContent schoolName={schoolName} collapsed={collapsed} onToggleCollapse={() => setCollapsed((v) => !v)} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-slate-900/40 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px] animate-slide-in border-r border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <button type="button" onClick={() => setMobileOpen(false)} className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200" aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
            <SidebarContent schoolName={schoolName} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className={cn('transition-[padding] duration-300', collapsed ? 'lg:pl-[84px]' : 'lg:pl-[272px]')}>
        <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-[#f6f8fb]/85 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/85">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button type="button" onClick={() => setMobileOpen(true)} className="inline-flex rounded-xl border border-slate-200 bg-white p-2 text-slate-600 shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden" aria-label="Open menu">
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  <span className="truncate">{schoolName}</span>
                  <ChevronRight className="h-3 w-3 shrink-0" />
                  <span className="truncate">{activeGroup}</span>
                </div>
                <p className="truncate text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-[15px]">{activeItem?.label ?? 'Dashboard'}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <button type="button" onClick={() => setPreference(theme === 'dark' ? 'light' : 'dark')} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-100" aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title={theme === 'dark' ? 'Light mode' : 'Dark mode'}>
                {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
              </button>
              <button type="button" onClick={() => navigate('/notifications')} className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-100" aria-label="Notifications">
                <Bell className="h-[18px] w-[18px]" />
                {unreadCount > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white ring-2 ring-[#f6f8fb] dark:ring-slate-950">{unreadCount > 9 ? '9+' : unreadCount}</span>}
              </button>

              <div className="relative" ref={menuRef}>
                <button type="button" onClick={() => setMenuOpen((v) => !v)} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1 pl-1 pr-1.5 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600 dark:hover:bg-slate-800 sm:pr-3" aria-label="Open profile menu">
                  <Avatar name={user?.fullName ?? '?'} src={user?.avatarUrl} className="h-8 w-8" />
                  <div className="hidden min-w-0 text-left sm:block">
                    <p className="max-w-[10rem] truncate text-sm font-medium leading-tight text-slate-800 dark:text-slate-100">{user?.fullName}</p>
                    <p className="text-[11px] leading-tight text-slate-400 dark:text-slate-500">{user?.role.replace('_', ' ').toLowerCase()}</p>
                  </div>
                </button>
                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-72 animate-pop-in rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-xl shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900">
                    <div className="px-3 py-3">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{user?.fullName}</p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
                      <p className="mt-2 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300">{user?.role.replace('_', ' ')}</p>
                    </div>
                    <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                    <div className="px-3 py-2">
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">Appearance</p>
                      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                        {(['light', 'dark', 'system'] as const).map((p) => (
                          <button key={p} type="button" onClick={() => setPreference(p)} className={cn('rounded-lg px-2 py-1.5 text-xs font-medium capitalize transition-colors', preference === p ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200')}>
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                    <button type="button" onClick={() => navigate('/notifications')} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100">
                      <Bell className="h-4 w-4" /> Notifications
                      {unreadCount > 0 && <span className="ml-auto rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">{unreadCount}</span>}
                    </button>
                    <button type="button" onClick={() => navigate('/change-password')} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100">
                      <Settings className="h-4 w-4" /> Change password
                    </button>
                    <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                    <button type="button" onClick={handleLogout} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10">
                      <LogOut className="h-4 w-4" /> Sign out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div key={location.pathname} className="animate-fade-in-up motion-reduce:animate-none">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
