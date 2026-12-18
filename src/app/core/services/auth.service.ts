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

const TOKEN_KEY = 'learnsphere_token';
const USER_KEY = 'learnsphere_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly userSignal = signal<User | null>(this.readStoredUser());
  private readonly tokenSignal = signal<string | null>(this.readStoredToken());

  readonly user = this.userSignal.asReadonly();
  readonly token = this.tokenSignal.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this.tokenSignal() && this.userSignal()));

  login(payload: LoginPayload, rememberMe = true): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/login', payload).pipe(
      tap((res) => {
        this.tokenSignal.set(res.token);
        this.userSignal.set(res.user);
        this.persistSession(res.token, res.user, rememberMe);
      }),
    );
  }

  register(payload: RegisterPayload): Observable<RegisterResponse> {
    return this.http.post<RegisterResponse>('/api/auth/register', payload);
  }

  logout(): void {
    this.http.post('/api/auth/logout', {}).subscribe({ error: () => undefined });
    this.clearSession();
  }

  clearSession(): void {
    this.tokenSignal.set(null);
    this.userSignal.set(null);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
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
          this.updateStoredUser(res.user);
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

  private persistSession(token: string, user: User, rememberMe: boolean): void {
    this.clearStorageOnly();
    const target = rememberMe
      ? typeof localStorage !== 'undefined'
        ? localStorage
        : null
      : typeof sessionStorage !== 'undefined'
        ? sessionStorage
        : null;
    if (!target) return;
    target.setItem(TOKEN_KEY, token);
    target.setItem(USER_KEY, JSON.stringify(user));
  }

  private clearStorageOnly(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
    }
  }

  private updateStoredUser(user: User): void {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(TOKEN_KEY)) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    }
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(TOKEN_KEY)) {
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    }
  }

  private readStoredToken(): string | null {
    if (typeof localStorage !== 'undefined') {
      const localToken = localStorage.getItem(TOKEN_KEY);
      if (localToken) return localToken;
    }
    if (typeof sessionStorage !== 'undefined') {
      return sessionStorage.getItem(TOKEN_KEY);
    }
    return null;
  }

  private readStoredUser(): User | null {
    const raw =
      (typeof localStorage !== 'undefined' ? localStorage.getItem(USER_KEY) : null) ??
      (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(USER_KEY) : null);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  }
}
