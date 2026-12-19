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
exports.ReviewCorrectionDto = exports.CreateCorrectionDto = void 0;
const class_validator_1 = require("class-validator");
const STATUSES = ['ON_TIME', 'LATE', 'COMPLETED', 'MISSED', 'PENDING_REVIEW'];
class CreateCorrectionDto {
    scheduleId;
    lectureDate;
    requestedStatus;
    requestedStart;
    requestedEnd;
    reason;
    evidenceUrl;
}
exports.CreateCorrectionDto = CreateCorrectionDto;
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CreateCorrectionDto.prototype, "scheduleId", void 0);
__decorate([
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], CreateCorrectionDto.prototype, "lectureDate", void 0);
__decorate([
    (0, class_validator_1.IsIn)(STATUSES),
    __metadata("design:type", Object)
], CreateCorrectionDto.prototype, "requestedStatus", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], CreateCorrectionDto.prototype, "requestedStart", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], CreateCorrectionDto.prototype, "requestedEnd", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(10),
    (0, class_validator_1.MaxLength)(2000),
    __metadata("design:type", String)
], CreateCorrectionDto.prototype, "reason", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], CreateCorrectionDto.prototype, "evidenceUrl", void 0);
class ReviewCorrectionDto {
    decision;
    adminResponse;
}
exports.ReviewCorrectionDto = ReviewCorrectionDto;
__decorate([
    (0, class_validator_1.IsIn)(['APPROVED', 'REJECTED', 'INFO_REQUESTED']),
    __metadata("design:type", String)
], ReviewCorrectionDto.prototype, "decision", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(2000),
    __metadata("design:type", String)
], ReviewCorrectionDto.prototype, "adminResponse", void 0);
//# sourceMappingURL=corrections.dto.js.map