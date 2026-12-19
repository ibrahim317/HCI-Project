import { TitleCasePipe } from '@angular/common';
import {
  Component,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  OnInit,
  Output,
  signal,
  SimpleChanges,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Tag } from 'primeng/tag';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import type { User, UserRole, UserStatus } from '../../../../core/models/lms.models';
import { AdminService } from '../../../../core/services/admin.service';
import { extractApiError } from '../../../../core/utils/ui.utils';

@Component({
  selector: 'app-admin-users-panel',
  standalone: true,
  imports: [TitleCasePipe, ReactiveFormsModule, Tag],
  templateUrl: './admin-users-panel.component.html',
  styleUrl: './admin-users-panel.component.css',
})
export class AdminUsersPanelComponent implements OnInit, OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly adminService = inject(AdminService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);

  @Input() refreshTrigger = 0;
  @Input() currentUserId: number | null = null;
  @Output() addUserClick = new EventEmitter<void>();
  @Output() usersChanged = new EventEmitter<void>();

  readonly users = signal<User[]>([]);
  readonly usersLoading = signal(true);
  readonly usersError = signal('');
  readonly busyUserId = signal<number | null>(null);

  readonly userFilterForm = this.fb.nonNullable.group({
    search: [''],
    role: [''],
    status: [''],
  });

  ngOnInit(): void {
    this.userFilterForm.valueChanges
      .pipe(
        debounceTime(220),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      )
      .subscribe(() => this.loadUsers());

    this.loadUsers();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['refreshTrigger'] && !changes['refreshTrigger'].firstChange) {
      this.loadUsers();
    }
  }

  userStatusSeverity(status: UserStatus): 'success' | 'warn' | 'secondary' {
    if (status === 'active') return 'success';
    if (status === 'pending') return 'warn';
    return 'secondary';
  }

  loadUsers(): void {
    this.usersLoading.set(true);
    this.usersError.set('');
    const { search, role, status } = this.userFilterForm.getRawValue();
    this.adminService
      .getUsers({
        search: search.trim() || undefined,
        role: (role || undefined) as UserRole | undefined,
        status: (status || undefined) as UserStatus | undefined,
      })
      .subscribe({
        next: (res) => {
          this.users.set(res.users);
          this.usersLoading.set(false);
        },
        error: (err: unknown) => {
          this.usersError.set(extractApiError(err, 'Users API is unavailable.'));
          this.usersLoading.set(false);
        },
      });
  }

  approveUser(user: User): void {
    this.busyUserId.set(user.id);
    this.adminService.approveUser(user.id).subscribe({
      next: () => this.finishUserAction(`${user.name} approved and activated.`),
      error: (err: unknown) => this.handleActionError(err),
    });
  }

  changeUserStatus(user: User, status: 'active' | 'deactivated'): void {
    this.busyUserId.set(user.id);
    this.adminService.updateUserStatus(user.id, status).subscribe({
      next: () =>
        this.finishUserAction(
          status === 'active' ? `${user.name} activated.` : `${user.name} deactivated.`,
        ),
      error: (err: unknown) => this.handleActionError(err),
    });
  }

  confirmDeleteUser(user: User): void {
    this.confirmationService.confirm({
      header: 'Delete User Account',
      message: `Are you sure you want to permanently delete "${user.name}" (${user.email})?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.busyUserId.set(user.id);
        this.adminService.deleteUser(user.id).subscribe({
          next: () => this.finishUserAction(`User "${user.name}" deleted.`),
          error: (err: unknown) => this.handleActionError(err),
        });
      },
    });
  }

  private finishUserAction(detail: string): void {
    this.busyUserId.set(null);
    this.messageService.add({ severity: 'success', summary: 'Users Updated', detail, life: 3500 });
    this.loadUsers();
    this.usersChanged.emit();
  }

  private handleActionError(err: unknown): void {
    this.busyUserId.set(null);
    this.messageService.add({
      severity: 'error',
      summary: 'Action Failed',
      detail: extractApiError(err, 'The requested action could not be completed.'),
      life: 3500,
    });
  }
}
