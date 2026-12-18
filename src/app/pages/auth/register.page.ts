import { Component, inject, OnInit, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import type { ApiErrorResponse } from '../../core/models/lms.models';
import { AuthService } from '../../core/services/auth.service';
import { BreadcrumbComponent } from '../../shared/components/breadcrumb/breadcrumb.component';
import { AUTH_PAGE_STYLES } from './auth.styles';

function passwordsMatchValidator(group: AbstractControl): ValidationErrors | null {
  const pw = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  if (pw && confirm && pw !== confirm) {
    return { passwordMismatch: true };
  }
  return null;
}

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, BreadcrumbComponent],
  template: `
    <app-breadcrumb [items]="[{ label: 'Homepage', link: '/' }, { label: 'Register' }]" />

    <section class="auth-section">
      <div class="learnsphere-container auth-single">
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

          <p class="auth-switch">
            Already have an account?
            <a routerLink="/login">Login</a>
          </p>
        </div>
      </div>
    </section>
  `,
  styles: AUTH_PAGE_STYLES,
})
export class RegisterPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly messageService = inject(MessageService);

  readonly showRegPassword = signal(false);
  readonly showConfirmPassword = signal(false);

  readonly registerLoading = signal(false);
  readonly registerError = signal('');
  readonly registerSuccess = signal('');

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
    });
  }

  setRegisterRole(role: 'student' | 'instructor'): void {
    this.registerForm.controls.role.setValue(role);
  }

  isInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.dirty || control.touched);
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
          err?.error?.error?.message ?? 'Unable to complete registration.',
        );
      },
    });
  }
}
