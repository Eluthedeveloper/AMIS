import 'reflect-metadata';
import { ClassConstructor, plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { HttpError } from './errors';

function flatten(errors: ValidationError[], parent = ''): string[] {
  const out: string[] = [];
  for (const e of errors) {
    const property = parent ? `${parent}.${e.property}` : e.property;
    if (e.constraints) {
      for (const msg of Object.values(e.constraints)) out.push(msg);
    }
    if (e.children?.length) {
      out.push(...flatten(e.children, property));
    }
  }
  return out;
}

/**
 * Validates request payloads using class-validator DTOs.
 */
export async function parseDto<T extends object>(
  cls: ClassConstructor<T>,
  value: unknown,
  opts?: { partial?: boolean },
): Promise<T> {
  const instance = plainToInstance(cls, (value ?? {}) as object, {
    enableImplicitConversion: true,
  });
  const errors = await validate(instance as object, {
    whitelist: true,
    forbidNonWhitelisted: false,
    skipMissingProperties: opts?.partial ?? false,
  });
  if (errors.length) {
    const messages = flatten(errors);
    throw new HttpError(400, messages.join(', '), messages);
  }
  return instance;
}
