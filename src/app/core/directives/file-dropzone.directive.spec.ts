import { describe, expect, it } from 'vitest';
import { FileDropzoneDirective } from './file-dropzone.directive';

describe('FileDropzoneDirective', () => {
  it('accepts files matching allowedExtensions and within maxFileSizeMb', () => {
    const dir = new FileDropzoneDirective();
    dir.allowedExtensions = 'pdf, zip, docx';
    dir.maxFileSizeMb = 5;

    const validFile = new File(['hello world'], 'deliverable.PDF', { type: 'application/pdf' });
    expect(dir.validateFile(validFile)).toBeNull();
  });

  it('rejects disallowed file extensions', () => {
    const dir = new FileDropzoneDirective();
    dir.allowedExtensions = 'pdf,zip';

    const exeFile = new File(['binary'], 'malware.exe', { type: 'application/octet-stream' });
    const err = dir.validateFile(exeFile);
    expect(err).toContain('not allowed');
    expect(err).toContain('PDF, ZIP');
  });

  it('rejects files exceeding maxFileSizeMb', () => {
    const dir = new FileDropzoneDirective();
    dir.maxFileSizeMb = 1;

    const bigFile = new File([new Uint8Array(2 * 1024 * 1024)], 'huge.pdf');
    const err = dir.validateFile(bigFile);
    expect(err).toContain('exceeds the 1 MB limit');
  });
});
