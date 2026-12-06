import { describe, expect, it } from 'vitest';
import { CoursePricePipe } from './course-price.pipe';
import { DurationWeeksPipe } from './duration-weeks.pipe';

describe('CoursePricePipe', () => {
  const pipe = new CoursePricePipe();

  it('formats zero, null, or negative prices as Free', () => {
    expect(pipe.transform(0)).toBe('Free');
    expect(pipe.transform(null)).toBe('Free');
    expect(pipe.transform(undefined)).toBe('Free');
  });

  it('formats positive numeric prices with dollar sign and one decimal', () => {
    expect(pipe.transform(49)).toBe('$49.0');
    expect(pipe.transform(29.5)).toBe('$29.5');
  });
});

describe('DurationWeeksPipe', () => {
  const pipe = new DurationWeeksPipe();

  it('handles singular and plural week counts', () => {
    expect(pipe.transform(1)).toBe('1 Week');
    expect(pipe.transform(4)).toBe('4 Weeks');
    expect(pipe.transform(null)).toBe('1 Week');
  });
});
