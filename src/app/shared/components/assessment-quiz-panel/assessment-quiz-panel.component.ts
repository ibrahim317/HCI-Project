import { DatePipe } from '@angular/common';
import {
  Component,
  computed,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  signal,
  SimpleChanges,
} from '@angular/core';
import { MessageService } from 'primeng/api';
import { ProgressBar } from 'primeng/progressbar';
import type {
  AssessmentSubmitResponse,
  StudentAssessmentDetailPayload,
} from '../../../core/models/lms.models';
import { StudentService } from '../../../core/services/student.service';
import { extractApiError } from '../../../core/utils/ui.utils';

@Component({
  selector: 'app-assessment-quiz-panel',
  standalone: true,
  imports: [DatePipe, ProgressBar],
  templateUrl: './assessment-quiz-panel.component.html',
  styleUrl: './assessment-quiz-panel.component.css',
})
export class AssessmentQuizPanelComponent implements OnChanges, OnDestroy {
  private readonly studentService = inject(StudentService);
  private readonly messageService = inject(MessageService);
  readonly Math = Math;

  @Input() detail: StudentAssessmentDetailPayload | null = null;
  @Input() courseTitle = '';
  @Input() loading = false;
  @Input() variant: 'stage' | 'card' = 'card';
  @Input() autoStart = false;
  @Output() submitted = new EventEmitter<AssessmentSubmitResponse>();

  private timerHandle: ReturnType<typeof setInterval> | null = null;

  readonly quizStarted = signal(false);
  readonly currentQuestionIndex = signal(0);
  readonly answersMap = signal<Record<string, string>>({});
  readonly submitting = signal(false);
  readonly errorMessage = signal('');
  readonly result = signal<AssessmentSubmitResponse | null>(null);
  readonly remainingSeconds = signal(0);
  readonly detailSignal = signal<StudentAssessmentDetailPayload | null>(null);

  readonly activeQuestion = computed(() => {
    const questions = this.detailSignal()?.questions ?? [];
    if (questions.length === 0) return null;
    const idx = Math.min(Math.max(0, this.currentQuestionIndex()), questions.length - 1);
    return questions[idx];
  });

  readonly answeredCount = computed(() =>
    Object.values(this.answersMap()).filter((val) => val.trim().length > 0).length,
  );

  readonly formattedTimer = computed(() => {
    const total = Math.max(0, this.remainingSeconds());
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['detail']) {
      const prevId = changes['detail'].previousValue?.assessment?.id;
      const nextId = this.detail?.assessment?.id;
      this.detailSignal.set(this.detail);

      if (prevId !== nextId || changes['detail'].firstChange) {
        this.resetState();
        if (this.detail && this.autoStart) {
          this.quizStarted.set(true);
          this.startTimer(this.detail.assessment.timeLimitMinutes);
        }
      }
    }
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  startQuiz(minutes: number): void {
    this.result.set(null);
    this.errorMessage.set('');
    this.answersMap.set({});
    this.currentQuestionIndex.set(0);
    this.quizStarted.set(true);
    this.startTimer(minutes);
  }

  formatQuestionType(qType: string): string {
    switch (qType) {
      case 'mcq':
        return 'Multiple Choice';
      case 'true_false':
        return 'True / False';
      default:
        return 'Short Answer';
    }
  }

  quizOptions(q: { questionType: string; options: string[] }): string[] {
    if (q.options && q.options.length > 0) return q.options;
    if (q.questionType === 'true_false') return ['True', 'False'];
    return [];
  }

  optionLetter(idx: number): string {
    return String.fromCharCode(65 + idx);
  }

  answerFor(questionId: number): string {
    return this.answersMap()[String(questionId)] ?? '';
  }

  setAnswer(questionId: number, value: string): void {
    this.answersMap.update((curr) => ({ ...curr, [String(questionId)]: value }));
  }

  prevQuestion(): void {
    this.currentQuestionIndex.update((i) => Math.max(0, i - 1));
  }

  nextQuestion(): void {
    const total = this.detail?.questions.length ?? 0;
    this.currentQuestionIndex.update((i) => Math.min(Math.max(0, total - 1), i + 1));
  }

  submit(assessmentId: number): void {
    this.errorMessage.set('');
    this.submitting.set(true);
    this.studentService.submitAssessment(assessmentId, this.answersMap()).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.result.set(res);
        this.stopTimer();
        this.submitted.emit(res);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        this.errorMessage.set(
          extractApiError(
            err,
            this.variant === 'stage'
              ? 'Could not submit quiz. Please try again.'
              : 'Could not submit assessment. Please try again.',
          ),
        );
      },
    });
  }

  private resetState(): void {
    this.stopTimer();
    this.quizStarted.set(false);
    this.result.set(null);
    this.errorMessage.set('');
    this.currentQuestionIndex.set(0);
    this.answersMap.set({});
    this.remainingSeconds.set(0);
  }

  private startTimer(minutes: number): void {
    this.stopTimer();
    this.remainingSeconds.set(Math.max(1, minutes) * 60);
    this.timerHandle = setInterval(() => {
      this.remainingSeconds.update((secs) => {
        if (secs <= 1) {
          this.stopTimer();
          this.handleTimerExpired();
          return 0;
        }
        return secs - 1;
      });
    }, 1000);
  }

  private handleTimerExpired(): void {
    if (!this.detail || this.result() || this.submitting()) return;
    if (this.autoStart) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Time Expired',
        detail: 'The quiz timer reached 00:00. Your answers are being submitted automatically.',
        life: 4500,
      });
    }
    this.submit(this.detail.assessment.id);
  }

  private stopTimer(): void {
    if (this.timerHandle !== null) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }
}
