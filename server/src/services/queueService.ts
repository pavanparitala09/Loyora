import { Queue, Worker } from 'bullmq';
import type { Types } from 'mongoose';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { campaignService } from './campaignService.js';

interface CampaignJobPayload {
  campaignId: string;
  businessId: string;
}

let campaignQueue: Queue<CampaignJobPayload> | null = null;
let campaignWorker: Worker<CampaignJobPayload> | null = null;

export const queueService = {
  isRedisConfigured(): boolean {
    return Boolean(env.redisUrl) && !env.isTest;
  },

  initWorkers() {
    if (!this.isRedisConfigured() || campaignQueue) return;

    try {
      const connection = { url: env.redisUrl };
      campaignQueue = new Queue<CampaignJobPayload>('fourthvisit-campaigns', { connection });
      campaignWorker = new Worker<CampaignJobPayload>(
        'fourthvisit-campaigns',
        async (job) => {
          await campaignService.dispatchCampaign(
            new mongoose.Types.ObjectId(job.data.campaignId),
            new mongoose.Types.ObjectId(job.data.businessId),
          );
        },
        { connection },
      );
      campaignWorker.on('failed', (job, err) => {
        logger.error('BullMQ campaign job failed', { jobId: job?.id, error: err.message });
      });
      logger.info('BullMQ campaign worker initialized');
    } catch (err) {
      logger.warn('Redis/BullMQ unavailable, using in-process campaign dispatch', {
        error: err instanceof Error ? err.message : String(err),
      });
      campaignQueue = null;
    }
  },

  async enqueueCampaign(campaignId: Types.ObjectId, businessId: Types.ObjectId, delayMs = 0) {
    if (campaignQueue) {
      await campaignQueue.add(
        'dispatch-campaign',
        { campaignId: campaignId.toString(), businessId: businessId.toString() },
        { delay: Math.max(0, delayMs), removeOnComplete: true },
      );
      return { driver: 'bullmq' as const };
    }

    if (delayMs <= 0) {
      await campaignService.dispatchCampaign(campaignId, businessId);
    } else {
      setTimeout(() => {
        void campaignService.dispatchCampaign(campaignId, businessId);
      }, Math.min(delayMs, 2147483647));
    }
    return { driver: 'in-process' as const };
  },
};
