import crypto from 'node:crypto';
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

async function uploadToCloudinary(
  file: Express.Multer.File,
  folder: string,
): Promise<UploadedAsset> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are missing');
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const cloudinaryFolder = `fourthvisit/${folder.replace(/^\/+|\/+$/g, '')}`;
  const signaturePayload = `folder=${cloudinaryFolder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(signaturePayload).digest('hex');

  const form = new FormData();
  form.append('file', `data:${file.mimetype};base64,${file.buffer.toString('base64')}`);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', cloudinaryFolder);
  form.append('signature', signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    {
      method: 'POST',
      body: form,
    },
  );

  const result = (await response.json()) as {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  };

  if (!response.ok || !result.secure_url) {
    throw new Error(
      result.error?.message ?? `Cloudinary upload failed with HTTP ${response.status}`,
    );
  }

  return {
    url: result.secure_url,
    driver: 'cloudinary',
    key: result.public_id ?? `${cloudinaryFolder}/${Date.now()}`,
  };
}

export const storageService = {
  async saveImage(file: Express.Multer.File, folder = 'assets'): Promise<UploadedAsset> {
    if (
      env.storageDriver === 'cloudinary' &&
      process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
    ) {
      return uploadToCloudinary(file, folder);
    }

    const ext = path.extname(file.originalname) || '.png';
    const filename = `${Date.now()}-${randomToken(6)}${ext}`;
    const key = `${folder}/${filename}`;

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
