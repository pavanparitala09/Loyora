import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailProviderStatus {
  driver: 'console' | 'smtp';
  configured: boolean;
}

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (env.emailDriver !== 'smtp') return null;
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: Number(process.env.SMTP_PORT ?? 587) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

export const emailService = {
  getStatus(): EmailProviderStatus {
    return {
      driver: env.emailDriver,
      configured: env.emailDriver === 'smtp' && Boolean(process.env.SMTP_HOST),
    };
  },

  async send(msg: EmailMessage): Promise<{ delivered: boolean; mode: string }> {
    const smtp = getTransporter();
    if (smtp) {
      await smtp.sendMail({
        from: env.emailFrom,
        to: msg.to,
        subject: msg.subject,
        text: msg.text,
        html: msg.html,
      });
      return { delivered: true, mode: 'smtp' };
    }

    logger.info('Transactional email (console/dev mode)', {
      to: msg.to,
      subject: msg.subject,
      preview: msg.text.slice(0, 140),
    });
    return { delivered: true, mode: 'console' };
  },
};
