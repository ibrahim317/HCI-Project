import multer from 'multer';
import { mkdirSync } from 'node:fs';
import { extname, resolve } from 'node:path';

export function getUploadDir(): string {
  const dir = resolve(process.env['UPLOAD_DIR'] ?? 'uploads');
  mkdirSync(dir, { recursive: true });
  return dir;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, getUploadDir());
  },
  filename: (_req, file, cb) => {
    const ext = extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '');
    const base = file.originalname
      .replace(ext, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 50) || 'file';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `${base}-${unique}${ext}`);
  },
});

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB
  },
});
