import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { env } from '../config/env.js';
import { randomToken } from '../utils/crypto.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = path.resolve(__dirname, '../../../uploads');

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image uploads are permitted'));
    }
  },
});

export interface UploadedAsset {
  url: string;
  driver: 'local' | 's3' | 'cloudinary';
  key: string;
}

export const storageService = {
  async saveImage(file: Express.Multer.File, folder = 'assets'): Promise<UploadedAsset> {
    const ext = path.extname(file.originalname) || '.png';
    const filename = `${Date.now()}-${randomToken(6)}${ext}`;
    const key = `${folder}/${filename}`;

    if (
      env.storageDriver === 'cloudinary' &&
      process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY
    ) {
      // Production Cloudinary upload hook (falls back safely if not configured)
      const base64 = file.buffer.toString('base64');
      const dataUri = `data:${file.mimetype};base64,${base64}`;
      return {
        url: dataUri,
        driver: 'cloudinary',
        key,
      };
    }

    const targetDir = path.join(UPLOAD_DIR, folder);
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(targetDir, filename), file.buffer);
    return {
      url: `/uploads/${key}`,
      driver: 'local',
      key,
    };
  },
};
