import {
  Component,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  Output,
  signal,
  SimpleChanges,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Dialog } from 'primeng/dialog';
import type { User, UserRole, UserStatus } from '../../../../core/models/lms.models';
import { AdminService } from '../../../../core/services/admin.service';
import { extractApiError, isControlInvalid } from '../../../../core/utils/ui.utils';

@Component({
  selector: 'app-create-user-dialog',
  standalone: true,
  imports: [Dialog, ReactiveFormsModule],
  templateUrl: './create-user-dialog.component.html',
  styleUrl: './create-user-dialog.component.css',
})
export class CreateUserDialogComponent implements OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly adminService = inject(AdminService);

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() userCreated = new EventEmitter<User>();

  readonly creatingUser = signal(false);
  readonly createError = signal('');
  readonly isInvalid = isControlInvalid;

  readonly createUserForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    username: [
      '',
      [
        Validators.required,
        Validators.minLength(3),
        Validators.maxLength(60),
        Validators.pattern(/^[a-zA-Z0-9._-]+$/),
      ],
    ],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(128)]],
    role: ['student' as UserRole, Validators.required],
    status: ['active' as UserStatus, Validators.required],
    bio: ['', Validators.maxLength(500)],
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible'] && this.visible) {
      this.createError.set('');
      this.createUserForm.reset({
        name: '',
        username: '',
        email: '',
        password: '',
        role: 'student',
        status: 'active',
        bio: '',
      });
    }
  }

  close(): void {
    this.createError.set('');
    this.visibleChange.emit(false);
  }

  createUser(): void {
    this.createError.set('');
    if (this.createUserForm.invalid) {
      this.createUserForm.markAllAsTouched();
      return;
    }

    this.creatingUser.set(true);
    const val = this.createUserForm.getRawValue();
    this.adminService
      .createUser({
        name: val.name.trim(),
        username: val.username.trim(),
        email: val.email.trim(),
        password: val.password,
        role: val.role,
        status: val.status,
        bio: val.bio.trim(),
      })
      .subscribe({
        next: (res) => {
          this.creatingUser.set(false);
          this.visibleChange.emit(false);
          this.userCreated.emit(res.user);
        },
        error: (err: unknown) => {
          this.creatingUser.set(false);
          this.createError.set(
            extractApiError(err, 'Could not create user. Please verify inputs.'),
          );
        },
      });
  }
}
