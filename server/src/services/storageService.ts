import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { env } from '../config/env.js';
import { randomToken } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = path.resolve(__dirname, '../../../uploads');
// Private directory NEVER served via express.static('/uploads')
export const PRIVATE_PROOF_DIR = path.resolve(__dirname, '../../../private-uploads/payment-proofs');

const ALLOWED_PROOF_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'application/pdf',
]);

const ALLOWED_PROOF_EXTS = new Set(['.png', '.jpg', '.jpeg', '.pdf']);

export const paymentProofUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (ALLOWED_PROOF_MIMES.has(file.mimetype) && ALLOWED_PROOF_EXTS.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPG, JPEG, or PDF payment proofs (max 5 MB) are allowed'));
    }
  },
});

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
  const cloudinaryFolder = `loyora/${folder.replace(/^\/+|\/+$/g, '')}`;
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
    const rawMsg =
      result.error?.message ?? `Cloudinary upload failed with HTTP ${response.status}`;
    if (
      response.status === 401 ||
      response.status === 403 ||
      /missing permissions|actions=\["create"\]|forbidden/i.test(rawMsg)
    ) {
      throw new AppError(
        502,
        'CLOUDINARY_FORBIDDEN',
        'Cloudinary rejected this upload because the API key is missing "create" (Upload) permission. In Cloudinary Console → Settings → API Keys, switch to a full-access key or enable the "create" permission, update CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET, and restart/redeploy the server.',
      );
    }
    throw new AppError(502, 'CLOUDINARY_UPLOAD_FAILED', rawMsg);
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

  async savePrivatePaymentProof(file: Express.Multer.File): Promise<{
    key: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  }> {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_PROOF_EXTS.has(ext) ? ext : '.bin';
    const safeOriginal = path
      .basename(file.originalname || `proof${safeExt}`)
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 120);
    const key = `${Date.now()}-${randomToken(10)}${safeExt}`;

    await fs.mkdir(PRIVATE_PROOF_DIR, { recursive: true });
    await fs.writeFile(path.join(PRIVATE_PROOF_DIR, key), file.buffer);

    return {
      key,
      fileName: safeOriginal,
      mimeType: file.mimetype === 'image/jpg' ? 'image/jpeg' : file.mimetype,
      sizeBytes: file.size,
    };
  },

  resolvePrivateProofPath(key: string): string | null {
    if (!key) return null;
    const base = path.basename(key);
    if (base !== key) return null;
    const full = path.resolve(PRIVATE_PROOF_DIR, base);
    if (!full.startsWith(PRIVATE_PROOF_DIR + path.sep)) return null;
    return full;
  },
};
