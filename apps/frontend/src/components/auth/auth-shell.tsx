import { type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Monitor, Moon, ShieldCheck, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTheme, type ThemePreference } from '@/hooks/use-theme';

const themeOptions: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light theme', icon: Sun },
  { value: 'dark', label: 'Dark theme', icon: Moon },
  { value: 'system', label: 'System theme', icon: Monitor },
];

function AppearanceToggle() {
  const { preference, setPreference } = useTheme();
  return (
    <div
      className="inline-flex items-center gap-0.5 rounded-xl border border-slate-200/80 bg-white/80 p-0.5 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/5"
      role="group"
      aria-label="Color theme"
    >
      {themeOptions.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          onClick={() => setPreference(value)}
          aria-label={label}
          aria-pressed={preference === value}
          title={label}
          className={cn(
            'inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
            preference === value
              ? 'bg-slate-900 text-white dark:bg-white/15 dark:text-white'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white',
          )}
        >
          <Icon className="h-4 w-4" />
        </button>
      ))}
    </div>
  );
}

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div
        className={cn(
          'flex items-center justify-center rounded-2xl bg-slate-900 font-bold text-white shadow-lg shadow-slate-900/20 dark:bg-white/10 dark:shadow-none',
          compact ? 'h-9 w-9 text-xs' : 'h-12 w-12 text-sm',
        )}
      >
        AIS
      </div>
      <div>
        <p className={cn('font-semibold leading-none tracking-tight', compact ? 'text-sm' : 'text-base')}>AIS</p>
        <p className={cn('mt-1', compact ? 'text-[11px]' : 'text-xs', 'text-slate-500 dark:text-slate-400')}>
          Attendance Information System
        </p>
      </div>
    </div>
  );
}

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { pathname } = useLocation();
  const isLogin = pathname === '/login';

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f6f8fb] text-slate-900 dark:bg-[#060b16] dark:text-slate-100">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-40 -top-48 h-[30rem] w-[30rem] rounded-full bg-emerald-300/35 blur-3xl dark:bg-emerald-500/10" />
        <div className="absolute -bottom-52 -right-40 h-[34rem] w-[34rem] rounded-full bg-sky-300/35 blur-3xl dark:bg-sky-500/10" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.75),transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.05),transparent_55%)]" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-5 py-5 sm:px-6 sm:py-8">
        <header className="flex items-center justify-between">
          <Link to="/login" className="lg:hidden">
            <BrandMark compact />
          </Link>
          <div className="ml-auto flex items-center gap-3">
            <AppearanceToggle />
            {!isLogin && (
              <Link
                to="/login"
                className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" /> <span className="hidden sm:inline">Back to sign in</span>
              </Link>
            )}
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center py-8 sm:py-12">
          <div className="w-full max-w-5xl animate-fade-in-up">
            <div className="grid overflow-hidden rounded-[1.75rem] border border-white/70 bg-white/85 shadow-[0_40px_120px_-45px_rgba(15,23,42,0.4)] backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/80 lg:grid-cols-[1.08fr_1fr]">
              <aside className="relative hidden overflow-hidden bg-slate-950 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-12">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(16,185,129,0.42),transparent_42%),radial-gradient(circle_at_88%_82%,rgba(56,189,248,0.28),transparent_46%)]" />
                <div className="absolute -right-20 top-24 h-64 w-64 rounded-full border border-white/10" />
                <div className="absolute -right-10 top-36 h-40 w-40 rounded-full border border-white/10" />

                <div className="relative">
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-white/70">
                    <ShieldCheck className="h-3.5 w-3.5" /> Secure workspace
                  </div>
                  <h2 className="mt-8 max-w-sm text-[2rem] font-bold leading-[1.12] tracking-tight xl:text-[2.35rem]">
                    Attendance, verified with confidence.
                  </h2>
                  <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/60">
                    One trusted place to sign in and keep every attendance record accurate.
                  </p>
                </div>

                <div className="relative mt-20">
                  <div className="h-px w-full bg-gradient-to-r from-white/20 via-white/5 to-transparent" />
                  <div className="mt-6 flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-xs font-bold">
                      AIS
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Attendance Information System</p>
                      <p className="mt-0.5 text-xs text-white/50">Bright Victory Academy</p>
                    </div>
                  </div>
                </div>
              </aside>

              <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-12">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-400">
                    Welcome back
                  </p>
                  <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-[1.75rem]">
                    {title}
                  </h1>
                  {subtitle && <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{subtitle}</p>}
                </div>

                <div className="mt-7">{children}</div>
                {footer && <div className="mt-6 text-sm text-slate-500 dark:text-slate-400">{footer}</div>}
              </div>
            </div>
          </div>
        </main>

        <footer className="pb-2 text-center text-xs text-slate-400 dark:text-slate-500">
          © {new Date().getFullYear()} AIS · Bright Victory Academy
        </footer>
      </div>
    </div>
  );
}
