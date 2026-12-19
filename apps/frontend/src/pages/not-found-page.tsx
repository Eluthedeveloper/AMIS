import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center gap-4 overflow-hidden bg-slate-50 dark:bg-slate-950 px-6 text-center">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-60" />
      <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-emerald-200/40 blur-3xl" />
      <div className="relative flex h-16 w-16 animate-float items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-600/25">
        <Compass className="h-7 w-7" />
      </div>
      <p className="relative bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-7xl font-extrabold tracking-tight text-transparent">
        404
      </p>
      <h1 className="relative text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Page not found</h1>
      <p className="relative max-w-sm text-sm text-slate-500 dark:text-slate-400 dark:text-slate-500">
        The page you are looking for doesn&apos;t exist or you may not have permission to view it.
      </p>
      <Link to="/" className="relative">
        <Button>Back to dashboard</Button>
      </Link>
    </div>
  );
}
