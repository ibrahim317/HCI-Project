import { describe, expect, it } from 'vitest';
import { CoursePricePipe } from './course-price.pipe';
import { DurationWeeksPipe } from './duration-weeks.pipe';
import { FileSizePipe } from './file-size.pipe';
import { GradeLetterPipe } from './grade-letter.pipe';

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

describe('GradeLetterPipe', () => {
  const pipe = new GradeLetterPipe();

  it('maps percentage scores to letter grades and handles missing values', () => {
    expect(pipe.transform(null)).toBe('—');
    expect(pipe.transform(undefined)).toBe('—');
    expect(pipe.transform(96)).toBe('A+');
    expect(pipe.transform(91)).toBe('A');
    expect(pipe.transform(87)).toBe('B+');
    expect(pipe.transform(82)).toBe('B');
    expect(pipe.transform(76)).toBe('C+');
    expect(pipe.transform(72)).toBe('C');
    expect(pipe.transform(64)).toBe('D');
    expect(pipe.transform(45)).toBe('F');
  });
});

describe('FileSizePipe', () => {
  const pipe = new FileSizePipe();

  it('formats zero or missing values using default or custom fallback', () => {
    expect(pipe.transform(0)).toBe('0 B');
    expect(pipe.transform(null)).toBe('0 B');
    expect(pipe.transform(undefined, 'File')).toBe('File');
  });

  it('formats bytes, kilobytes, and megabytes cleanly', () => {
    expect(pipe.transform(512)).toBe('512 B');
    expect(pipe.transform(2048)).toBe('2 KB');
    expect(pipe.transform(1572864)).toBe('1.5 MB');
  });
});
