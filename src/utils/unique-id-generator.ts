import { v4 as uuidv4 } from 'uuid';
import { nanoid } from 'nanoid';

export function uniqueId(shorter: boolean = false): string {
  if (shorter) {
    return nanoid(10); // Similar to snowflake but shorter
  }
  return uuidv4();
}

// Test function
export function testUniqueId(): void {
  const id = uniqueId(false);
  console.log(id);
}