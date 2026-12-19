import { and, eq, isNull } from 'drizzle-orm';
import { createHash, randomBytes } from 'crypto';
import { Database } from '../../database/db';
import { classrooms, lectureSchedules, qrTokens } from '../../database/schema';
import { newId } from '../../common/utils/ids';
import { badRequest, conflict, notFound } from '../../common/http-error';


const QR_TTL_SECONDS = 120;
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');export class QrService {
  constructor(private readonly db: Database) {}

  async generate(classroomId: string, scheduleId: string, actorId?: string) {
    const [classroom] = await this.db
      .select()
      .from(classrooms)
      .where(eq(classrooms.id, classroomId))
      .limit(1);
    if (!classroom) throw notFound('Classroom not found');

    const [schedule] = await this.db
      .select()
      .from(lectureSchedules)
      .where(eq(lectureSchedules.id, scheduleId))
      .limit(1);
    if (!schedule) throw notFound('Schedule not found');
    if (schedule.classroomId !== classroomId) {
      throw badRequest('Schedule is not assigned to this classroom');
    }
    if (!classroom.qrEnabled) {
      throw badRequest('QR verification is not enabled for this classroom');
    }

    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + QR_TTL_SECONDS * 1000);
    await this.db.insert(qrTokens).values({
      id: newId(),
      classroomId,
      scheduleId,
      tokenHash: sha256(token),
      expiresAt,
      createdBy: actorId,
    });

    return {
      token,
      payload: `BVA:${token}`,
      classroomId,
      classroomName: classroom.name,
      scheduleId,
      expiresAt,
      ttlSeconds: QR_TTL_SECONDS,
    };
  }

  /** Non-consuming validation used for pre-flight checks. */
  async validate(token: string, scheduleId: string) {
    const normalized = token.startsWith('BVA:') ? token.slice(4) : token;
    const [row] = await this.db
      .select()
      .from(qrTokens)
      .where(and(eq(qrTokens.tokenHash, sha256(normalized)), eq(qrTokens.scheduleId, scheduleId)))
      .limit(1);
    if (!row) return { valid: false, message: 'Invalid QR token for this lecture' };
    if (row.usedAt) return { valid: false, message: 'QR token has already been used' };
    if (row.expiresAt.getTime() < Date.now()) return { valid: false, message: 'QR token has expired' };
    return { valid: true, classroomId: row.classroomId, expiresAt: row.expiresAt };
  }

  /**
   * Atomically consumes a valid token. Returns the classroom id on success.
   * Throws on invalid, expired, wrong-lecture or replayed tokens.
   */
  async consume(
    token: string,
    scheduleId: string,
    actorId?: string,
    executor: Database = this.db,
  ): Promise<string> {
    const normalized = token.startsWith('BVA:') ? token.slice(4) : token;
    const [row] = await executor
      .select()
      .from(qrTokens)
      .where(and(eq(qrTokens.tokenHash, sha256(normalized)), eq(qrTokens.scheduleId, scheduleId)))
      .limit(1);
    if (!row) throw badRequest('Invalid QR token for this lecture');
    if (row.usedAt) throw conflict('QR token has already been used');
    if (row.expiresAt.getTime() < Date.now()) throw badRequest('QR token has expired');

    const result = (await executor
      .update(qrTokens)
      .set({ usedAt: new Date(), usedBy: actorId })
      .where(and(eq(qrTokens.id, row.id), isNull(qrTokens.usedAt)))) as unknown as [
      { affectedRows?: number },
    ];
    if (!result[0]?.affectedRows) {
      throw conflict('QR token has already been used');
    }
    return row.classroomId;
  }
}
