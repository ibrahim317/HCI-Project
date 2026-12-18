import { Component, inject, OnInit, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import type { ApiErrorResponse } from '../../core/models/lms.models';
import { AuthService } from '../../core/services/auth.service';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';
import { AUTH_PAGE_STYLES } from './auth.styles';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, BreadcrumbComponent],
  template: `
    <app-breadcrumb [items]="[{ label: 'Homepage', link: '/' }, { label: 'Login' }]" />

    <section class="auth-section">
      <div class="learnsphere-container auth-single">
        <div class="auth-card card-surface">
          <h2>Login</h2>

          <form [formGroup]="loginForm" (ngSubmit)="submitLogin()" novalidate class="auth-form">
            <div class="field-group">
              <label for="login-identifier" class="sr-only">Email or username</label>
              <input
                id="login-identifier"
                type="text"
                formControlName="identifier"
                placeholder="Email or username*"
                autocomplete="username"
                [class.is-invalid]="isInvalid(loginForm.controls.identifier)"
              />
              @if (isInvalid(loginForm.controls.identifier)) {
                <span class="field-error">Email or username is required.</span>
              }
            </div>

            <div class="field-group">
              <label for="login-password" class="sr-only">Password</label>
              <div class="password-wrap">
                <input
                  id="login-password"
                  [type]="showLoginPassword() ? 'text' : 'password'"
                  formControlName="password"
                  placeholder="Password*"
                  autocomplete="current-password"
                  [class.is-invalid]="isInvalid(loginForm.controls.password)"
                />
                <button
                  type="button"
                  class="eye-btn"
                  [attr.aria-label]="showLoginPassword() ? 'Hide password' : 'Show password'"
                  (click)="showLoginPassword.set(!showLoginPassword())"
                >
                  <i class="pi" [class.pi-eye]="!showLoginPassword()" [class.pi-eye-slash]="showLoginPassword()"></i>
                </button>
              </div>
              @if (isInvalid(loginForm.controls.password)) {
                <span class="field-error">Password is required.</span>
              }
            </div>

            <label class="checkbox-row">
              <input type="checkbox" formControlName="rememberMe" />
              <span>Remember me</span>
            </label>

            @if (loginError()) {
              <div class="alert-error" role="alert">{{ loginError() }}</div>
            }

            <button type="submit" class="btn-primary submit-btn" [disabled]="loginLoading()">
              {{ loginLoading() ? 'Signing in...' : 'Login' }}
            </button>

            <div class="login-footer-row">
              <span class="lost-hint">Demo quick-fill:</span>
              <div class="demo-chips">
                <button type="button" class="demo-chip" (click)="fillDemo('student')">Student</button>
                <button type="button" class="demo-chip" (click)="fillDemo('instructor')">Instructor</button>
                <button type="button" class="demo-chip" (click)="fillDemo('admin')">Admin</button>
              </div>
            </div>
          </form>

          <p class="auth-switch">
            Don&rsquo;t have an account?
            <a routerLink="/register">Register</a>
          </p>
        </div>
      </div>
    </section>
  `,
  styles: AUTH_PAGE_STYLES,
})
export class LoginPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly messageService = inject(MessageService);

  private returnUrl: string | null = null;

  readonly showLoginPassword = signal(false);
  readonly loginLoading = signal(false);
  readonly loginError = signal('');

  readonly loginForm = this.fb.nonNullable.group({
    identifier: ['', Validators.required],
    password: ['', Validators.required],
    rememberMe: [false],
  });

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const nextUrl = params.get('returnUrl');
      this.returnUrl = nextUrl && nextUrl.startsWith('/') ? nextUrl : null;
    });
  }

  isInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.dirty || control.touched);
  }

  fillDemo(role: 'student' | 'instructor' | 'admin'): void {
    const creds = {
      student: { identifier: 'sarah.ahmed@student.edu', password: 'Student123!' },
      instructor: { identifier: 'mona.hassan@learnsphere.edu', password: 'Instructor123!' },
      admin: { identifier: 'admin@learnsphere.edu', password: 'Admin123!' },
    }[role];
    this.loginForm.patchValue(creds);
    this.loginError.set('');
  }

  submitLogin(): void {
    this.loginError.set('');
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.loginLoading.set(true);
    const { identifier, password, rememberMe } = this.loginForm.getRawValue();
    this.auth.login({ identifier, password }, rememberMe).subscribe({
      next: (res) => {
        this.loginLoading.set(false);
        this.messageService.add({
          severity: 'success',
          summary: `Welcome back, ${res.user.name}`,
          detail: rememberMe ? 'Session saved on this device.' : 'Signed in for this browser session.',
          life: 3000,
        });
        const fallback = this.auth.getDashboardRoute(res.user.role);
        const target =
          this.returnUrl && this.returnUrl !== '/login' && this.returnUrl !== '/auth'
            ? this.returnUrl
            : fallback;
        void this.router.navigateByUrl(target);
      },
      error: (err: { error?: ApiErrorResponse }) => {
        this.loginLoading.set(false);
        this.loginError.set(
          err?.error?.error?.message ?? 'Unable to sign in. Please check your credentials.',
        );
      },
    });
  }
}
