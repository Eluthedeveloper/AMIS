"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.JobsService = void 0;
class JobsService {
    attendance;
    running = false;
    constructor(attendance) {
        this.attendance = attendance;
    }
    async monitorAttendance() {
        if (this.running)
            return;
        this.running = true;
        try {
            const missed = await this.attendance.processMissedLectures();
            const signOuts = await this.attendance.processMissingSignOuts();
            if (missed.marked > 0 || signOuts.marked > 0) {
                this.logger.log(`Attendance monitor: ${missed.marked} missed lecture(s), ${signOuts.marked} missing sign-out(s) for ${missed.date}`);
            }
        }
        catch (err) {
            this.logger.error(`Attendance monitor failed: ${err instanceof Error ? err.message : String(err)}`);
        }
        finally {
            this.running = false;
        }
    }
}
exports.JobsService = JobsService;
__decorate([
    Cron(CronExpression.EVERY_MINUTE, { name: 'attendance-monitor' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], JobsService.prototype, "monitorAttendance", null);
//# sourceMappingURL=jobs.service.js.map