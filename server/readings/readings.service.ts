import { CreateReadingInput } from './readings.schema';
import * as repo from './readings.repository';

export type UpdateReadingInput = Partial<CreateReadingInput>;

function toDbDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

export function createReading(userId: string, input: CreateReadingInput) {
  return repo.insertReading(
    userId,
    toDbDate(input.date),
    input.slot,
    input.value,
  );
}

export function getReadings(userId: string, date?: string) {
  return repo.findReadings(userId, date ? toDbDate(date) : undefined);
}

export function getReadingById(userId: string, id: string) {
  return repo.findReadingById(userId, id);
}

export function updateReading(
  userId: string,
  id: string,
  input: UpdateReadingInput,
) {
  const { date, slot, value } = input;

  return repo.updateReadingById(userId, id, {
    ...(date !== undefined && { date: toDbDate(date) }),
    ...(slot !== undefined && { slot }),
    ...(value !== undefined && { value }),
  });
}

export function deleteReading(userId: string, id: string) {
  return repo.deleteReadingById(userId, id);
}
