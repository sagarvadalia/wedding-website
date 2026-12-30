import { Router } from 'express';
import { getPublicSchedule } from '../controllers/scheduleController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();

// Public read-only guest/family view (guestVisible events only).
router.get('/', asyncHandler(getPublicSchedule));

export default router;
