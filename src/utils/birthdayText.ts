import { de } from '@/i18n/de';
import type { Birthday } from '@/models/stats';

export type Pronoun = 'his' | 'her';

/**
 * Congratulation text for today's birthdays (admin Geburtstage). One person:
 * "Heute feiert Max Muster seinen 22. Geburtstag 🥳🍻"; several:
 * "Heute feiern A (22), B (30) und C (44) ihren Geburtstag 🥳🍻". `age` is already the new age.
 */
export function birthdayText(people: Pick<Birthday, 'name' | 'age'>[], pronoun: Pronoun = 'his'): string {
  const t = de.admin.bd;
  const [first, ...rest] = people;
  if (!first) return '';
  if (!rest.length) return t.textOne(first.name, t.pronoun[pronoun], first.age);
  const parts = people.map((p) => `${p.name} (${p.age})`);
  const last = parts.pop() as string;
  return t.textMany(`${parts.join(', ')} ${t.and} ${last}`);
}
