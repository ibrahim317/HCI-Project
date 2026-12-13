import { Directive, EventEmitter, HostBinding, HostListener, Input, Output } from '@angular/core';

@Directive({
  selector: '[appFileDropzone]',
  standalone: true,
})
export class FileDropzoneDirective {
  /** Comma-separated allowed file extensions (e.g. "pdf,zip,docx"). Empty allows any. */
  @Input() allowedExtensions = '';

  /** Maximum allowed file size in megabytes (default: 25 MB). */
  @Input() maxFileSizeMb = 25;

  @Output() fileDropped = new EventEmitter<File>();
  @Output() fileRejected = new EventEmitter<string>();

  @HostBinding('class.is-dragging') isDragging = false;

  @HostListener('dragover', ['$event'])
  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = true;
  }

  @HostListener('dragleave', ['$event'])
  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;
  }

  @HostListener('drop', ['$event'])
  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;

    const file = event.dataTransfer?.files?.[0] ?? null;
    if (!file) return;
    this.validateAndEmit(file);
  }

  validateFile(file: File): string | null {
    const maxBytes = this.maxFileSizeMb * 1024 * 1024;
    if (this.maxFileSizeMb > 0 && file.size > maxBytes) {
      return `File "${file.name}" exceeds the ${this.maxFileSizeMb} MB limit.`;
    }

    const allowed = this.allowedExtensions
      .split(',')
      .map((ext) => ext.trim().toLowerCase().replace(/^\./, ''))
      .filter(Boolean);

    if (allowed.length > 0) {
      const ext = file.name.includes('.')
        ? file.name.split('.').pop()?.trim().toLowerCase() ?? ''
        : '';
      if (!ext || !allowed.includes(ext)) {
        return `File type ".${ext || 'unknown'}" is not allowed. Accepted types: ${allowed.map((e) => e.toUpperCase()).join(', ')}.`;
      }
    }

    return null;
  }

  private validateAndEmit(file: File): void {
    const error = this.validateFile(file);
    if (error) {
      this.fileRejected.emit(error);
      return;
    }
    this.fileDropped.emit(file);
  }
}
