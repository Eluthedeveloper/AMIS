import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { notificationsService } from '@/services/misc.service';
import { PageHeader, SectionCard, Pagination } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback';
import { formatRelative, getErrorMessage } from '@/lib/utils';
import type { Notification } from '@/types';

const PAGE_SIZE = 20;

const typeTone: Record<string, string> = {
  INFO: 'border-blue-200 bg-blue-50 text-blue-700',
  SUCCESS: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  WARNING: 'border-amber-200 bg-amber-50 text-amber-700',
  ERROR: 'border-red-200 bg-red-50 text-red-700',
  ALERT: 'border-red-200 bg-red-50 text-red-700',
};

export default function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['notifications', 'list', page],
    queryFn: () => notificationsService.list({ page, pageSize: PAGE_SIZE }),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => notificationsService.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAll = useMutation({
    mutationFn: () => notificationsService.markAllRead(),
    onSuccess: () => {
      toast.success('All notifications marked as read');
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const open = (notification: Notification) => {
    if (!notification.isRead) markRead.mutate(notification.id);
    if (notification.link) navigate(notification.link);
  };

  return (
    <div>
      <PageHeader
        title="Notifications"
        description={`${data?.unread ?? 0} unread notification(s)`}
        actions={
          <Button
            variant="outline"
            onClick={() => markAll.mutate()}
            disabled={markAll.isPending || (data?.unread ?? 0) === 0}
          >
            <CheckCheck className="h-4 w-4" /> Mark all as read
          </Button>
        }
      />

      <SectionCard title="Inbox" description="Alerts about your lectures, corrections and substitutes.">
        {isLoading && <LoadingState label="Loading notifications…" />}
        {isError && <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />}
        {data && data.items.length === 0 && (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="You're all caught up"
            description="New alerts and updates will appear here."
          />
        )}
        {data && data.items.length > 0 && (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.items.map((notification) => (
              <button
                type="button"
                key={notification.id}
                onClick={() => open(notification)}
                className={`flex w-full items-start gap-3 px-5 py-4 text-left transition-colors hover:bg-slate-50 dark:bg-slate-950 ${
                  notification.isRead ? '' : 'bg-primary-50/40'
                }`}
              >
                <span
                  className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                    notification.isRead ? 'bg-slate-200' : 'bg-primary-600'
                  }`}
                />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{notification.title}</p>
                    <Badge className={typeTone[notification.type] ?? typeTone.INFO}>
                      {notification.type}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{notification.message}</p>
                  <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{formatRelative(notification.createdAt)}</p>
                </div>
                {notification.link && <ChevronRight className="mt-2 h-4 w-4 text-slate-300" />}
              </button>
            ))}
          </div>
        )}
        {data && data.meta.total > PAGE_SIZE && (
          <Pagination page={page} pageSize={PAGE_SIZE} total={data.meta.total} onPageChange={setPage} />
        )}
      </SectionCard>
    </div>
  );
}
