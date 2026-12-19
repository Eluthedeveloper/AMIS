import test from 'node:test';
import assert from 'node:assert/strict';
import { Type } from 'class-transformer';
import { IsEmail, IsInt, Min } from 'class-validator';
import { parseDto } from './validation';
import { HttpError } from './errors';

class SampleDto {
  @IsEmail()
  email!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  age!: number;
}

test('validates and converts request DTOs', async () => {
  const dto = await parseDto(SampleDto, { email: 'admin@example.com', age: '42' });
  assert.equal(dto.email, 'admin@example.com');
  assert.equal(dto.age, 42);
});

test('rejects invalid DTOs with a 400 HttpError', async () => {
  await assert.rejects(
    parseDto(SampleDto, { email: 'not-an-email', age: 0 }),
    (err: unknown) => err instanceof HttpError && err.statusCode === 400,
  );
});
