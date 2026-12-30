import { z } from 'zod';
import { SCHEDULE_CATEGORIES } from '../data/scheduleSeed.js';

const timeMin = z.number().int().min(0).max(1560);

const scheduleEventObject = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
    startMin: timeMin,
    endMin: timeMin,
    title: z.string().trim().min(1).max(200),
    category: z.enum(SCHEDULE_CATEGORIES),
    location: z.string().trim().max(200).optional().default(''),
    owner: z.string().trim().max(100).optional().default(''),
    notes: z.string().trim().max(2000).optional().default(''),
    guestVisible: z.boolean().optional().default(false),
  });

export const scheduleEventSchema = scheduleEventObject.refine(
  (v) => v.endMin > v.startMin,
  { message: 'End must be after start' },
);

export const updateScheduleEventSchema = scheduleEventObject.partial();

export const pujaItemSchema = z.object({
  list: z.enum(['Graha Shanti', 'Wedding']),
  item: z.string().trim().min(1).max(300),
  priestConfirmed: z.boolean().optional().default(false),
});

export const updatePujaItemSchema = pujaItemSchema.partial();

export type ScheduleEventBody = z.infer<typeof scheduleEventSchema>;
export type PujaItemBody = z.infer<typeof pujaItemSchema>;
