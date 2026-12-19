"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseDto = parseDto;
require("reflect-metadata");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const errors_1 = require("./errors");
function flatten(errors, parent = '') {
    const out = [];
    for (const e of errors) {
        const property = parent ? `${parent}.${e.property}` : e.property;
        if (e.constraints) {
            for (const msg of Object.values(e.constraints))
                out.push(msg);
        }
        if (e.children?.length) {
            out.push(...flatten(e.children, property));
        }
    }
    return out;
}
async function parseDto(cls, value, opts) {
    const instance = (0, class_transformer_1.plainToInstance)(cls, (value ?? {}), {
        enableImplicitConversion: true,
    });
    const errors = await (0, class_validator_1.validate)(instance, {
        whitelist: true,
        forbidNonWhitelisted: false,
        skipMissingProperties: opts?.partial ?? false,
    });
    if (errors.length) {
        const messages = flatten(errors);
        throw new errors_1.HttpError(400, messages.join(', '), messages);
    }
    return instance;
}
//# sourceMappingURL=validation.js.map