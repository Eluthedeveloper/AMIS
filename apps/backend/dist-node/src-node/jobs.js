"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.startJobs = startJobs;
const cron = __importStar(require("node-cron"));
const container_1 = require("./core/container");
const db_1 = require("./core/db");
async function withDbLock(name, fn) {
    let connection;
    let acquired = false;
    try {
        connection = await db_1.pool.getConnection();
        const [rows] = await connection.query('SELECT GET_LOCK(?, 0) AS acquired', [name]);
        acquired = Number(rows[0]?.acquired ?? 0) === 1;
        if (!acquired)
            return undefined;
        return await fn();
    }
    finally {
        if (connection && acquired) {
            try {
                await connection.query('SELECT RELEASE_LOCK(?)', [name]);
            }
            catch {
            }
        }
        connection?.release();
    }
}
function startJobs(log) {
    let monitoring = false;
    const monitorTask = cron.schedule('* * * * *', async () => {
        if (monitoring)
            return;
        monitoring = true;
        try {
            await withDbLock('bva_attendance_monitor', async () => {
                const missed = await container_1.services.attendance.processMissedLectures();
                const signOuts = await container_1.services.attendance.processMissingSignOuts();
                if (missed.marked > 0 || signOuts.marked > 0) {
                    log.info(`Attendance monitor: ${missed.marked} missed lecture(s), ${signOuts.marked} missing sign-out(s) for ${missed.dates.join(', ')}`);
                }
            });
        }
        catch (err) {
            log.error(`Attendance monitor failed: ${err instanceof Error ? err.message : String(err)}`);
        }
        finally {
            monitoring = false;
        }
    });
    const cleanupTask = cron.schedule('15 3 * * *', async () => {
        try {
            await withDbLock('bva_auth_cleanup', async () => {
                await container_1.services.auth.cleanupExpired();
                log.info('Expired auth sessions and password-reset tokens cleaned up');
            });
        }
        catch (err) {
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
//# sourceMappingURL=jobs.js.map