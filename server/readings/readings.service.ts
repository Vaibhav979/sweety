import { CreateReadingInput } from './readings.schema';
import { insertReading } from './readings.repository';

export function createReading(userId: string, input: CreateReadingInput) {
  // Keep the selected calendar date independent of the server's local timezone.
  const date = new Date(input.date + 'T00:00:00.000Z');
  // The database's unique constraint prevents concurrent duplicate slots.
  return insertReading(userId, date, input.slot, input.value);
}
