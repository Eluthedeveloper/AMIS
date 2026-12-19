"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DAY_NAMES = exports.DEFAULT_TZ = void 0;
exports.localDateString = localDateString;
exports.localDayOfWeek = localDayOfWeek;
exports.localTimeMinutes = localTimeMinutes;
exports.zonedDateTime = zonedDateTime;
exports.minutesBetween = minutesBetween;
exports.addMinutes = addMinutes;
exports.isValidTime = isValidTime;
exports.timeToMinutes = timeToMinutes;
exports.isValidDate = isValidDate;
const dayjs_1 = __importDefault(require("dayjs"));
const utc_1 = __importDefault(require("dayjs/plugin/utc"));
const timezone_1 = __importDefault(require("dayjs/plugin/timezone"));
const customParseFormat_1 = __importDefault(require("dayjs/plugin/customParseFormat"));
dayjs_1.default.extend(utc_1.default);
dayjs_1.default.extend(timezone_1.default);
dayjs_1.default.extend(customParseFormat_1.default);
exports.DEFAULT_TZ = 'Africa/Addis_Ababa';
exports.DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function localDateString(instant, tz = exports.DEFAULT_TZ) {
    return (0, dayjs_1.default)(instant).tz(tz).format('YYYY-MM-DD');
}
function localDayOfWeek(instant, tz = exports.DEFAULT_TZ) {
    return (0, dayjs_1.default)(instant).tz(tz).day();
}
function localTimeMinutes(instant, tz = exports.DEFAULT_TZ) {
    const local = (0, dayjs_1.default)(instant).tz(tz);
    return local.hour() * 60 + local.minute();
}
function zonedDateTime(dateStr, timeStr, tz = exports.DEFAULT_TZ) {
    return dayjs_1.default.tz(`${dateStr} ${timeStr}`, 'YYYY-MM-DD HH:mm', tz).toDate();
}
function minutesBetween(later, earlier) {
    return Math.max(0, Math.round((later.getTime() - earlier.getTime()) / 60_000));
}
function addMinutes(instant, minutes) {
    return new Date(instant.getTime() + minutes * 60_000);
}
function isValidTime(time) {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}
function timeToMinutes(time) {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
}
function isValidDate(dateStr) {
    return /^\d{4}-\d{2}-\d{2}$/.test(dateStr) && (0, dayjs_1.default)(dateStr, 'YYYY-MM-DD', true).isValid();
}
//# sourceMappingURL=time.js.map