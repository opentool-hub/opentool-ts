import { randomUUID } from 'node:crypto';

export function uniqueId(shorter: boolean = false): string {
  const id = randomUUID();
  return shorter ? id.slice(0, 10) : id;
}

// Test function
export function testUniqueId(): void {
  const id = uniqueId(false);
  console.log(id);
}
