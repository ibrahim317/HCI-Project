import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import type {
  AuthResponse,
  LoginPayload,
  RegisterPayload,
  RegisterResponse,
  User,
  UserRole,
} from '../models/lms.models';

const TOKEN_KEY = 'edupress_token';
const USER_KEY = 'edupress_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly userSignal = signal<User | null>(this.readStoredUser());
  private readonly tokenSignal = signal<string | null>(this.readStoredToken());

  readonly user = this.userSignal.asReadonly();
  readonly token = this.tokenSignal.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this.tokenSignal() && this.userSignal()));

  login(payload: LoginPayload): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/login', payload).pipe(
      tap((res) => {
        this.tokenSignal.set(res.token);
        this.userSignal.set(res.user);
        this.persistSession(res.token, res.user);
      }),
    );
  }

  register(payload: RegisterPayload): Observable<RegisterResponse> {
    return this.http.post<RegisterResponse>('/api/auth/register', payload);
  }

  logout(): void {
    this.http.post('/api/auth/logout', {}).subscribe({ error: () => undefined });
    this.tokenSignal.set(null);
    this.userSignal.set(null);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
  }

  refreshMe(): Observable<{ user: User }> {
    const token = this.tokenSignal();
    return this.http
      .get<{ user: User }>('/api/auth/me', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      .pipe(
        tap((res) => {
          this.userSignal.set(res.user);
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(USER_KEY, JSON.stringify(res.user));
          }
        }),
      );
  }

  getDashboardRoute(role: UserRole): string {
    switch (role) {
      case 'student':
        return '/students';
      case 'instructor':
        return '/instructors';
      case 'admin':
        return '/admins';
    }
  }

  private persistSession(token: string, user: User): void {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  private readStoredToken(): string | null {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(TOKEN_KEY);
  }

  private readStoredUser(): User | null {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  }
}
