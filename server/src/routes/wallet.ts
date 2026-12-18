import { Router } from 'express';
import { Business, Location, LoyaltyCard, LoyaltyProgram, Customer } from '../models/index.js';
import { walletService } from '../services/walletService.js';
import { NotFoundError } from '../utils/errors.js';

export const walletRouter = Router();

walletRouter.get('/capabilities', (_req, res) => {
  res.json({ success: true, data: walletService.getCapabilities() });
});

walletRouter.get('/apple/:publicToken', async (req, res, next) => {
  try {
    const card = await LoyaltyCard.findOne({
      publicToken: req.params.publicToken,
      status: { $ne: 'deleted' },
    });
    if (!card) throw new NotFoundError('Card not found');

    const [business, program, customer, location] = await Promise.all([
      Business.findById(card.businessId),
      LoyaltyProgram.findById(card.programId),
      Customer.findById(card.customerId),
      card.locationId
        ? Location.findById(card.locationId)
        : Location.findOne({ businessId: card.businessId, isPrimary: true }),
    ]);

    if (!business || !program || !customer) throw new NotFoundError('Card context incomplete');

    const pass = walletService.buildApplePassPayload({
      business,
      program,
      card,
      customer,
      location,
    });
    res.json({ success: true, data: pass });
  } catch (err) {
    next(err);
  }
});

walletRouter.get('/google/:publicToken', async (req, res, next) => {
  try {
    const card = await LoyaltyCard.findOne({
      publicToken: req.params.publicToken,
      status: { $ne: 'deleted' },
    });
    if (!card) throw new NotFoundError('Card not found');

    const [business, program, customer, location] = await Promise.all([
      Business.findById(card.businessId),
      LoyaltyProgram.findById(card.programId),
      Customer.findById(card.customerId),
      card.locationId
        ? Location.findById(card.locationId)
        : Location.findOne({ businessId: card.businessId, isPrimary: true }),
    ]);

    if (!business || !program || !customer) throw new NotFoundError('Card context incomplete');

    const link = walletService.buildGoogleWalletSaveLink({
      business,
      program,
      card,
      customer,
      location,
      requestOrigin: req.headers.origin,
    });
    res.json({ success: true, data: link });
  } catch (err) {
    next(err);
  }
});

// Apple Wallet PassKit Web Service registration & update protocol endpoints
walletRouter.post(
  '/apple/v1/devices/:deviceLibraryIdentifier/registrations/:passTypeIdentifier/:serialNumber',
  async (req, res, next) => {
    try {
      const { deviceLibraryIdentifier, serialNumber } = req.params;
      const pushToken = (req.body?.pushToken as string) || 'sandbox-push-token';
      const card = await LoyaltyCard.findOne({ serialNumber });
      if (!card) throw new NotFoundError('Pass serial number not found');

      const already = card.appleWalletRegisteredDevices.some(
        (d) => d.deviceLibraryIdentifier === deviceLibraryIdentifier,
      );
      if (!already) {
        card.appleWalletRegisteredDevices.push({
          deviceLibraryIdentifier,
          pushToken,
          registeredAt: new Date(),
        });
        await card.save();
        res.status(201).json({ success: true, registered: true });
        return;
      }
      res.status(200).json({ success: true, registered: true });
    } catch (err) {
      next(err);
    }
  },
);

walletRouter.delete(
  '/apple/v1/devices/:deviceLibraryIdentifier/registrations/:passTypeIdentifier/:serialNumber',
  async (req, res, next) => {
    try {
      await LoyaltyCard.updateOne(
        { serialNumber: req.params.serialNumber },
        {
          $pull: {
            appleWalletRegisteredDevices: {
              deviceLibraryIdentifier: req.params.deviceLibraryIdentifier,
            },
          },
        },
      );
      res.status(200).json({ success: true, unregistered: true });
    } catch (err) {
      next(err);
    }
  },
);
