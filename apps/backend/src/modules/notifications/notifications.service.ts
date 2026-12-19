import { and, count, desc, eq, inArray } from 'drizzle-orm';
import { Database } from '../../database/db';
import { notifications, teachers, users } from '../../database/schema';
import { newId, pageMeta, paginate } from '../../common/utils/ids';

export interface NotifyInput {
  userId: string;
  title: string;
  message: string;
  type?: string;
  link?: string;
}export class NotificationsService {
  constructor(private readonly db: Database) {}

  async notify(input: NotifyInput) {
    await this.db.insert(notifications).values({
      id: newId(),
      userId: input.userId,
      title: input.title,
      message: input.message,
      type: input.type ?? 'INFO',
      link: input.link,
    });
  }

  async notifyMany(inputs: NotifyInput[]) {
    if (!inputs.length) return;
    await this.db.insert(notifications).values(
      inputs.map((n) => ({
        id: newId(),
        userId: n.userId,
        title: n.title,
        message: n.message,
        type: n.type ?? 'INFO',
        link: n.link,
      })),
    );
  }

  async notifyAdmins(title: string, message: string, type = 'WARNING', link?: string) {
    const admins = await this.db
      .select({ id: users.id })
      .from(users)
      .where(and(inArray(users.role, ['SUPER_ADMIN', 'ADMIN']), eq(users.status, 'ACTIVE')));
    await this.notifyMany(admins.map((a) => ({ userId: a.id, title, message, type, link })));
  }

  async notifyTeacherUser(teacherId: string, title: string, message: string, type = 'INFO', link?: string) {
    const [teacher] = await this.db
      .select({ userId: teachers.userId })
      .from(teachers)
      .where(eq(teachers.id, teacherId))
      .limit(1);
    if (teacher) await this.notify({ userId: teacher.userId, title, message, type, link });
  }

  async listForUser(userId: string, page = 1, pageSize = 20) {
    const { limit, offset } = paginate(page, pageSize);
    const items = await this.db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset(offset);
    const [total] = await this.db
      .select({ value: count() })
      .from(notifications)
      .where(eq(notifications.userId, userId));
    const [unread] = await this.db
      .select({ value: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
    return {
      items,
      unread: Number(unread?.value ?? 0),
      meta: pageMeta(Number(total?.value ?? 0), page, pageSize),
    };
  }

  async unreadCount(userId: string) {
    const [row] = await this.db
      .select({ value: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
    return { unread: Number(row?.value ?? 0) };
  }

  async markRead(userId: string, id: string) {
    await this.db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
    return { message: 'Notification marked as read' };
  }

  async markAllRead(userId: string) {
    await this.db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
    return { message: 'All notifications marked as read' };
  }
}
