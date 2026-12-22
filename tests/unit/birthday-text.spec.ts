import { describe, expect, it } from 'vitest';
import { birthdayText } from '@/utils/birthdayText';

const a = { name: 'Person A', age: 22 };
const b = { name: 'Person B', age: 44 };
const c = { name: 'Person C', age: 30 };

describe('birthdayText', () => {
  it('is empty without a selection', () => {
    expect(birthdayText([])).toBe('');
  });
  it('names one person with age and pronoun', () => {
    expect(birthdayText([a])).toBe('Heute feiert Person A seinen 22. Geburtstag 🥳🍻');
    expect(birthdayText([a], 'her')).toBe('Heute feiert Person A ihren 22. Geburtstag 🥳🍻');
  });
  it('lists two people with "und"', () => {
    expect(birthdayText([a, b])).toBe('Heute feiern Person A (22) und Person B (44) ihren Geburtstag 🥳🍻');
  });
  it('lists three or more with commas and "und"', () => {
    expect(birthdayText([a, c, b])).toBe(
      'Heute feiern Person A (22), Person C (30) und Person B (44) ihren Geburtstag 🥳🍻',
    );
  });
});
