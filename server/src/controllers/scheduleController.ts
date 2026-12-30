import { Request, Response } from 'express';
import ScheduleEvent from '../models/ScheduleEvent.js';
import PujaItem from '../models/PujaItem.js';
import { SCHEDULE_SEED, PUJA_SEED } from '../data/scheduleSeed.js';

/** Insert seed rows once, when a collection is empty. */
async function ensureSeeded(): Promise<void> {
  const [eventCount, pujaCount] = await Promise.all([
    ScheduleEvent.estimatedDocumentCount(),
    PujaItem.estimatedDocumentCount(),
  ]);
  if (eventCount === 0) await ScheduleEvent.insertMany(SCHEDULE_SEED);
  if (pujaCount === 0) {
    await PujaItem.insertMany(PUJA_SEED.map((p, i) => ({ ...p, sortOrder: i })));
  }
}

export async function getSchedule(_req: Request, res: Response): Promise<void> {
  await ensureSeeded();
  const [events, pujaItems] = await Promise.all([
    ScheduleEvent.find().sort({ date: 1, startMin: 1 }).lean(),
    PujaItem.find().sort({ sortOrder: 1 }).lean(),
  ]);
  res.json({ events, pujaItems });
}

/** Public, read-only: only guest-visible events, no puja/internal notes. */
export async function getPublicSchedule(_req: Request, res: Response): Promise<void> {
  await ensureSeeded();
  const events = await ScheduleEvent.find({ guestVisible: true })
    .sort({ date: 1, startMin: 1 })
    .select('date startMin endMin title category location')
    .lean();
  res.json({ events });
}

export async function createScheduleEvent(req: Request, res: Response): Promise<void> {
  const event = await ScheduleEvent.create(req.body);
  res.status(201).json({ success: true, event });
}

export async function updateScheduleEvent(req: Request, res: Response): Promise<void> {
  const event = await ScheduleEvent.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!event) {
    res.status(404).json({ error: 'Event not found' });
    return;
  }
  res.json({ success: true, event });
}

export async function deleteScheduleEvent(req: Request, res: Response): Promise<void> {
  const event = await ScheduleEvent.findByIdAndDelete(req.params.id);
  if (!event) {
    res.status(404).json({ error: 'Event not found' });
    return;
  }
  res.json({ success: true });
}

export async function createPujaItem(req: Request, res: Response): Promise<void> {
  const count = await PujaItem.estimatedDocumentCount();
  const item = await PujaItem.create({ ...req.body, sortOrder: count });
  res.status(201).json({ success: true, item });
}

export async function updatePujaItem(req: Request, res: Response): Promise<void> {
  const item = await PujaItem.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!item) {
    res.status(404).json({ error: 'Puja item not found' });
    return;
  }
  res.json({ success: true, item });
}

export async function deletePujaItem(req: Request, res: Response): Promise<void> {
  const item = await PujaItem.findByIdAndDelete(req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Puja item not found' });
    return;
  }
  res.json({ success: true });
}
