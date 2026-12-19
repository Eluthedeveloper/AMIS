"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationsService = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const schema_1 = require("../../database/schema");
const ids_1 = require("../../common/utils/ids");
class NotificationsService {
    db;
    constructor(db) {
        this.db = db;
    }
    async notify(input) {
        await this.db.insert(schema_1.notifications).values({
            id: (0, ids_1.newId)(),
            userId: input.userId,
            title: input.title,
            message: input.message,
            type: input.type ?? 'INFO',
            link: input.link,
        });
    }
    async notifyMany(inputs) {
        if (!inputs.length)
            return;
        await this.db.insert(schema_1.notifications).values(inputs.map((n) => ({
            id: (0, ids_1.newId)(),
            userId: n.userId,
            title: n.title,
            message: n.message,
            type: n.type ?? 'INFO',
            link: n.link,
        })));
    }
    async notifyAdmins(title, message, type = 'WARNING', link) {
        const admins = await this.db
            .select({ id: schema_1.users.id })
            .from(schema_1.users)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.inArray)(schema_1.users.role, ['SUPER_ADMIN', 'ADMIN']), (0, drizzle_orm_1.eq)(schema_1.users.status, 'ACTIVE')));
        await this.notifyMany(admins.map((a) => ({ userId: a.id, title, message, type, link })));
    }
    async notifyTeacherUser(teacherId, title, message, type = 'INFO', link) {
        const [teacher] = await this.db
            .select({ userId: schema_1.teachers.userId })
            .from(schema_1.teachers)
            .where((0, drizzle_orm_1.eq)(schema_1.teachers.id, teacherId))
            .limit(1);
        if (teacher)
            await this.notify({ userId: teacher.userId, title, message, type, link });
    }
    async listForUser(userId, page = 1, pageSize = 20) {
        const { limit, offset } = (0, ids_1.paginate)(page, pageSize);
        const items = await this.db
            .select()
            .from(schema_1.notifications)
            .where((0, drizzle_orm_1.eq)(schema_1.notifications.userId, userId))
            .orderBy((0, drizzle_orm_1.desc)(schema_1.notifications.createdAt))
            .limit(limit)
            .offset(offset);
        const [total] = await this.db
            .select({ value: (0, drizzle_orm_1.count)() })
            .from(schema_1.notifications)
            .where((0, drizzle_orm_1.eq)(schema_1.notifications.userId, userId));
        const [unread] = await this.db
            .select({ value: (0, drizzle_orm_1.count)() })
            .from(schema_1.notifications)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.notifications.userId, userId), (0, drizzle_orm_1.eq)(schema_1.notifications.isRead, false)));
        return {
            items,
            unread: Number(unread?.value ?? 0),
            meta: (0, ids_1.pageMeta)(Number(total?.value ?? 0), page, pageSize),
        };
    }
    async unreadCount(userId) {
        const [row] = await this.db
            .select({ value: (0, drizzle_orm_1.count)() })
            .from(schema_1.notifications)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.notifications.userId, userId), (0, drizzle_orm_1.eq)(schema_1.notifications.isRead, false)));
        return { unread: Number(row?.value ?? 0) };
    }
    async markRead(userId, id) {
        await this.db
            .update(schema_1.notifications)
            .set({ isRead: true })
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.notifications.id, id), (0, drizzle_orm_1.eq)(schema_1.notifications.userId, userId)));
        return { message: 'Notification marked as read' };
    }
    async markAllRead(userId) {
        await this.db
            .update(schema_1.notifications)
            .set({ isRead: true })
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.notifications.userId, userId), (0, drizzle_orm_1.eq)(schema_1.notifications.isRead, false)));
        return { message: 'All notifications marked as read' };
    }
}
exports.NotificationsService = NotificationsService;
//# sourceMappingURL=notifications.service.js.map