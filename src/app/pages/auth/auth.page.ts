import { Component, inject, OnInit, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import type { ApiErrorResponse } from '../../core/models/lms.models';
import { AuthService } from '../../core/services/auth.service';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';

function passwordsMatchValidator(group: AbstractControl): ValidationErrors | null {
  const pw = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  if (pw && confirm && pw !== confirm) {
    return { passwordMismatch: true };
  }
  return null;
}

@Component({
  selector: 'app-auth-page',
  standalone: true,
  imports: [ReactiveFormsModule, BreadcrumbComponent],
  template: `
    <app-breadcrumb [items]="[{ label: 'Homepage', link: '/' }, { label: 'Login / Register' }]" />

    <section class="auth-section">
      <div class="edupress-container auth-grid">
        <!-- Login Card -->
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
        </div>

        <!-- Register Card -->
        <div class="auth-card card-surface">
          <h2>Register</h2>

          <form [formGroup]="registerForm" (ngSubmit)="submitRegister()" novalidate class="auth-form">
            <div class="role-selector" role="group" aria-label="Account role">
              <button
                type="button"
                class="role-pill"
                [class.is-active]="registerForm.controls.role.value === 'student'"
                (click)="setRegisterRole('student')"
              >
                Register as Student
              </button>
              <button
                type="button"
                class="role-pill"
                [class.is-active]="registerForm.controls.role.value === 'instructor'"
                (click)="setRegisterRole('instructor')"
              >
                Register as Instructor
              </button>
            </div>

            <div class="field-group">
              <label for="reg-name" class="sr-only">Full Name</label>
              <input
                id="reg-name"
                type="text"
                formControlName="name"
                placeholder="Full Name*"
                autocomplete="name"
                [class.is-invalid]="isInvalid(registerForm.controls.name)"
              />
              @if (isInvalid(registerForm.controls.name)) {
                <span class="field-error">Full name must be at least 2 characters.</span>
              }
            </div>

            <div class="field-group">
              <label for="reg-email" class="sr-only">Email</label>
              <input
                id="reg-email"
                type="email"
                formControlName="email"
                placeholder="Email*"
                autocomplete="email"
                [class.is-invalid]="isInvalid(registerForm.controls.email)"
              />
              @if (isInvalid(registerForm.controls.email)) {
                <span class="field-error">Enter a valid email address.</span>
              }
            </div>

            <div class="field-group">
              <label for="reg-username" class="sr-only">Username</label>
              <input
                id="reg-username"
                type="text"
                formControlName="username"
                placeholder="Username*"
                autocomplete="username"
                [class.is-invalid]="isInvalid(registerForm.controls.username)"
              />
              @if (isInvalid(registerForm.controls.username)) {
                <span class="field-error">
                  Username must be at least 3 characters (letters, numbers, ., _, -).
                </span>
              }
            </div>

            <div class="field-group">
              <label for="reg-password" class="sr-only">Password</label>
              <div class="password-wrap">
                <input
                  id="reg-password"
                  [type]="showRegPassword() ? 'text' : 'password'"
                  formControlName="password"
                  placeholder="Password* (min 6 chars)"
                  autocomplete="new-password"
                  [class.is-invalid]="isInvalid(registerForm.controls.password)"
                />
                <button
                  type="button"
                  class="eye-btn"
                  [attr.aria-label]="showRegPassword() ? 'Hide password' : 'Show password'"
                  (click)="showRegPassword.set(!showRegPassword())"
                >
                  <i class="pi" [class.pi-eye]="!showRegPassword()" [class.pi-eye-slash]="showRegPassword()"></i>
                </button>
              </div>
              @if (isInvalid(registerForm.controls.password)) {
                <span class="field-error">Password must be at least 6 characters.</span>
              }
            </div>

            <div class="field-group">
              <label for="reg-confirm" class="sr-only">Confirm Password</label>
              <div class="password-wrap">
                <input
                  id="reg-confirm"
                  [type]="showConfirmPassword() ? 'text' : 'password'"
                  formControlName="confirmPassword"
                  placeholder="Confirm Password*"
                  autocomplete="new-password"
                  [class.is-invalid]="
                    isInvalid(registerForm.controls.confirmPassword) ||
                    (registerForm.hasError('passwordMismatch') && registerForm.controls.confirmPassword.touched)
                  "
                />
                <button
                  type="button"
                  class="eye-btn"
                  [attr.aria-label]="showConfirmPassword() ? 'Hide confirm password' : 'Show confirm password'"
                  (click)="showConfirmPassword.set(!showConfirmPassword())"
                >
                  <i class="pi" [class.pi-eye]="!showConfirmPassword()" [class.pi-eye-slash]="showConfirmPassword()"></i>
                </button>
              </div>
              @if (
                registerForm.hasError('passwordMismatch') &&
                registerForm.controls.confirmPassword.touched
              ) {
                <span class="field-error">Passwords do not match.</span>
              }
            </div>

            @if (registerError()) {
              <div class="alert-error" role="alert">{{ registerError() }}</div>
            }

            @if (registerSuccess()) {
              <div class="alert-success" role="status">{{ registerSuccess() }}</div>
            }

            <button type="submit" class="btn-primary submit-btn" [disabled]="registerLoading()">
              {{ registerLoading() ? 'Creating account...' : 'Register' }}
            </button>
          </form>
        </div>
      </div>
    </section>
  `,
  styles: `
    .auth-section {
      padding: 60px 0 40px;
    }

    .auth-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 30px;
      align-items: start;
    }

    .auth-card {
      padding: 32px;
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .auth-card h2 {
      font-size: 32px;
    }

    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .role-selector {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    .role-pill {
      padding: 11px 16px;
      border-radius: 8px;
      border: 1px solid var(--light-grey);
      background: var(--white-grey);
      color: var(--dark-gray);
      font-size: 16px;
      font-weight: 500;
      cursor: pointer;
      transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
    }

    .role-pill.is-active {
      background: var(--primary);
      border-color: var(--primary);
      color: var(--white);
    }

    .field-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .field-group input {
      width: 100%;
      height: 48px;
      padding: 10px 16px;
      border: 1px solid var(--grey);
      border-radius: 8px;
      font-size: 17px;
      color: var(--black);
      background: var(--white);
      outline: none;
      transition: border-color 0.2s ease;
    }

    .field-group input::placeholder {
      color: var(--grey);
    }

    .field-group input:focus {
      border-color: var(--primary);
    }

    .field-group input.is-invalid {
      border-color: var(--red);
    }

    .password-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }

    .password-wrap input {
      padding-right: 46px;
    }

    .eye-btn {
      position: absolute;
      right: 12px;
      border: none;
      background: transparent;
      color: var(--grey);
      cursor: pointer;
      padding: 4px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .eye-btn:hover {
      color: var(--black);
    }

    .field-error {
      color: var(--red);
      font-size: 14px;
    }

    .checkbox-row {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 17px;
      color: var(--dark-gray);
      cursor: pointer;
    }

    .checkbox-row input {
      width: 16px;
      height: 16px;
      accent-color: var(--primary);
      cursor: pointer;
    }

    .submit-btn {
      width: 100%;
    }

    .alert-error {
      padding: 12px 14px;
      border-radius: 8px;
      background: #fff1f1;
      border: 1px solid var(--red);
      color: #a11212;
      font-size: 15px;
    }

    .alert-success {
      padding: 12px 14px;
      border-radius: 8px;
      background: #f0fbe9;
      border: 1px solid var(--green);
      color: #2c6d0d;
      font-size: 15px;
    }

    .login-footer-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding-top: 6px;
    }

    .lost-hint {
      font-size: 15px;
      color: var(--dark-gray);
    }

    .demo-chips {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .demo-chip {
      padding: 5px 12px;
      border-radius: 16px;
      border: 1px solid var(--light-grey);
      background: var(--white-grey);
      color: var(--dark-gray);
      font-size: 14px;
      cursor: pointer;
      transition: border-color 0.2s ease, color 0.2s ease;
    }

    .demo-chip:hover {
      border-color: var(--primary);
      color: var(--primary);
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
    }

    @media (max-width: 900px) {
      .auth-grid {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 480px) {
      .role-selector {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class AuthPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly messageService = inject(MessageService);

  private returnUrl: string | null = null;

  readonly showLoginPassword = signal(false);
  readonly showRegPassword = signal(false);
  readonly showConfirmPassword = signal(false);

  readonly loginLoading = signal(false);
  readonly loginError = signal('');

  readonly registerLoading = signal(false);
  readonly registerError = signal('');
  readonly registerSuccess = signal('');

  readonly loginForm = this.fb.nonNullable.group({
    identifier: ['', Validators.required],
    password: ['', Validators.required],
    rememberMe: [false],
  });

  readonly registerForm = this.fb.nonNullable.group(
    {
      role: ['student' as 'student' | 'instructor', Validators.required],
      name: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      username: [
        '',
        [Validators.required, Validators.minLength(3), Validators.pattern(/^[a-zA-Z0-9._-]+$/)],
      ],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordsMatchValidator },
  );

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const role = params.get('role');
      if (role === 'instructor' || role === 'student') {
        this.registerForm.controls.role.setValue(role);
      }
      const nextUrl = params.get('returnUrl');
      this.returnUrl = nextUrl && nextUrl.startsWith('/') ? nextUrl : null;
    });
  }

  setRegisterRole(role: 'student' | 'instructor'): void {
    this.registerForm.controls.role.setValue(role);
  }

  isInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.dirty || control.touched);
  }

  fillDemo(role: 'student' | 'instructor' | 'admin'): void {
    const creds = {
      student: { identifier: 'sarah.ahmed@student.edu', password: 'Student123!' },
      instructor: { identifier: 'mona.hassan@edupress.edu', password: 'Instructor123!' },
      admin: { identifier: 'admin@edupress.edu', password: 'Admin123!' },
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
        const target = this.returnUrl && this.returnUrl !== '/auth' ? this.returnUrl : fallback;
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

  submitRegister(): void {
    this.registerError.set('');
    this.registerSuccess.set('');
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.registerLoading.set(true);
    const { name, username, email, password, role } = this.registerForm.getRawValue();
    this.auth.register({ name, username, email, password, role }).subscribe({
      next: (res) => {
        this.registerLoading.set(false);
        this.registerSuccess.set(res.message);
        this.messageService.add({
          severity: 'success',
          summary: 'Registration Submitted',
          detail: res.message,
          life: 4500,
        });
        this.registerForm.reset({
          role,
          name: '',
          email: '',
          username: '',
          password: '',
          confirmPassword: '',
        });
      },
      error: (err: { error?: ApiErrorResponse }) => {
        this.registerLoading.set(false);
        this.registerError.set(
          err?.error?.error?.message ?? 'Registration failed. Please verify your inputs.',
        );
      },
    });
  }
}
