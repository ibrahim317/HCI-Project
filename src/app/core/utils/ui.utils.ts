import { HttpErrorResponse } from '@angular/common/http';
import type { AbstractControl } from '@angular/forms';
import type { ApiErrorResponse } from '../models/lms.models';

export function isControlInvalid(control: AbstractControl | null | undefined): boolean {
  return Boolean(control && control.invalid && (control.dirty || control.touched));
}

export function extractApiError(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as (ApiErrorResponse & { message?: string }) | undefined;
    return body?.error?.message || body?.message || fallback;
  }
  const shaped = err as { error?: { error?: { message?: string }; message?: string } } | null;
  return shaped?.error?.error?.message || shaped?.error?.message || fallback;
}

export function getInitials(name: string, fallback = 'LS'): string {
  const result = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
  return result || fallback;
}
