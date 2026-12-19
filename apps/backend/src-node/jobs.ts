import * as cron from 'node-cron';
import type { PoolConnection } from 'mysql2/promise';
import { FastifyBaseLogger } from 'fastify';
import { services } from './core/container';
import { pool } from './core/db';

export interface JobsHandle {
  stop(): void;
}

async function withDbLock<T>(name: string, fn: () => Promise<T>): Promise<T | undefined> {
  let connection: PoolConnection | undefined;
  let acquired = false;
  try {
    connection = await pool.getConnection();
    const [rows] = await connection.query('SELECT GET_LOCK(?, 0) AS acquired', [name]);
    acquired = Number((rows as Array<{ acquired: number | null }>)[0]?.acquired ?? 0) === 1;
    if (!acquired) return undefined;
    return await fn();
  } finally {
    if (connection && acquired) {
      try {
        await connection.query('SELECT RELEASE_LOCK(?)', [name]);
      } catch {
        // The connection closing also releases the lock.
      }
    }
    connection?.release();
  }
}

export function startJobs(log: FastifyBaseLogger): JobsHandle {
  let monitoring = false;

  const monitorTask = cron.schedule('* * * * *', async () => {
    if (monitoring) return;
    monitoring = true;
    try {
      await withDbLock('bva_attendance_monitor', async () => {
        const missed = await services.attendance.processMissedLectures();
        const signOuts = await services.attendance.processMissingSignOuts();
        if (missed.marked > 0 || signOuts.marked > 0) {
          log.info(
            `Attendance monitor: ${missed.marked} missed lecture(s), ${signOuts.marked} missing sign-out(s) for ${missed.dates.join(', ')}`,
          );
        }
      });
    } catch (err) {
      log.error(`Attendance monitor failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      monitoring = false;
    }
  });

  const cleanupTask = cron.schedule('15 3 * * *', async () => {
    try {
      await withDbLock('bva_auth_cleanup', async () => {
        await services.auth.cleanupExpired();
        log.info('Expired auth sessions and password-reset tokens cleaned up');
      });
    } catch (err) {
      log.error(`Auth cleanup failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  });

  return {
    stop() {
      monitorTask.stop();
      cleanupTask.stop();
    },
  };
}
