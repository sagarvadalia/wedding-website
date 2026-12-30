import { Router, type Request, type Response } from 'express';
import type { z } from 'zod';
import { asyncHandler } from '../middleware/asyncHandler.js';
import * as schemas from '../schemas/schedule.js';
import * as service from '../schedule/service.js';
import { HttpError } from '../utils/errors.js';
import { enrichWideEvent } from '../utils/logger.js';

function parse<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Invalid request');
  return result.data;
}

const idOf = (req: Request) => parse(schemas.idSchema, req.params.id);

function handle(operation: string, run: (req: Request, res: Response) => Promise<unknown>, status = 200) {
  return asyncHandler(async (req, res) => {
    enrichWideEvent(res, { business: { operation: `schedule.${operation}`, item_id: req.params.id } });
    res.setHeader('Cache-Control', 'no-store');
    const body = await run(req, res);
    res.status(status).json(body ?? { success: true });
  });
}

/** Mounted behind admin auth. */
export const adminScheduleRouter = Router();
const admin = adminScheduleRouter;

admin.get('/', asyncHandler(async (_req, res) => {
  enrichWideEvent(res, { business: { operation: 'schedule.load' } });
  res.setHeader('Cache-Control', 'no-store');
  const { schedule, seed } = await service.loadSchedule();
  enrichWideEvent(res, { business: seed.skipped
    ? { seed_skipped: true, seed_marker: seed.marker }
    : {
      seed_skipped: false,
      seed_marker: seed.marker,
      seed_legacy_events: seed.legacyEvents,
      seed_people: seed.people,
      seed_events: seed.events,
      seed_tasks: seed.tasks,
      seed_packing: seed.packing,
      seed_unresolved_people: seed.unresolvedPeople,
      seed_unresolved_tasks: seed.unresolvedTasks,
    } });
  res.json(schedule);
}));

admin.get('/deleted', handle('deleted', () => service.loadDeleted()));

admin.post('/move', handle('move', (req) => service.moveItems(parse(schemas.moveSchemaBody, req.body))));
admin.post('/tasks/assign', handle('task.assign', (req) => {
  const { taskIds, personId } = parse(schemas.assignSchema, req.body);
  return service.assignTasks(taskIds, personId);
}));

admin.post('/events', handle('event.create', (req) => service.createEvent(parse(schemas.createEventSchema, req.body)), 201));
admin.put('/events/:id', handle('event.update', (req) => service.updateEvent(idOf(req), parse(schemas.updateEventSchema, req.body))));
admin.delete('/events/:id', handle('event.delete', (req) => service.deleteEvent(idOf(req))));
admin.post('/events/:id/restore', handle('event.restore', (req) => service.restoreEvent(idOf(req))));

admin.post('/tasks', handle('task.create', (req) => service.createTask(parse(schemas.createTaskSchema, req.body)), 201));
admin.put('/tasks/:id', handle('task.update', (req) => service.updateTask(idOf(req), parse(schemas.updateTaskSchema, req.body))));
admin.put('/tasks/:id/done', handle('task.done', (req) => service.setTaskDone(idOf(req), parse(schemas.taskDoneSchema, req.body).done)));
admin.delete('/tasks/:id', handle('task.delete', (req) => service.deleteTask(idOf(req))));
admin.post('/tasks/:id/restore', handle('task.restore', (req) => service.restoreTask(idOf(req))));

admin.post('/people', handle('person.create', (req) => service.createPerson(parse(schemas.personSchema, req.body).name), 201));
admin.put('/people/:id', handle('person.rename', (req) => service.updatePerson(idOf(req), parse(schemas.updatePersonSchema, req.body))));
admin.delete('/people/:id', handle('person.delete', (req) => service.deletePerson(idOf(req))));
admin.post('/people/:id/link', handle('person.link.issue', (req) => service.issueShareLink(idOf(req))));
admin.delete('/people/:id/link', handle('person.link.revoke', (req) => service.revokeShareLink(idOf(req))));

admin.post('/puja-items', handle('puja.create', (req) => service.createPujaItem(parse(schemas.createPujaSchema, req.body)), 201));
admin.put('/puja-items/owner', handle('puja.owner', (req) => {
  const { list, ownerId } = parse(schemas.pujaOwnerSchema, req.body);
  return service.assignPujaList(list, ownerId);
}));
admin.put('/puja-items/bag', handle('puja.bag', (req) => {
  const { list, bag } = parse(schemas.pujaBagSchema, req.body);
  return service.bagPujaList(list, bag);
}));
admin.put('/puja-items/:id', handle('puja.update', (req) => service.updatePujaItem(idOf(req), parse(schemas.updatePujaSchema, req.body))));
admin.delete('/puja-items/:id', handle('puja.delete', (req) => service.deletePujaItem(idOf(req))));

/** Personal access. The token travels in the Authorization header to stay out of URLs and logs. */
export const personalScheduleRouter = Router();

function tokenOf(req: Request): string {
  const header = req.headers.authorization ?? '';
  return header.startsWith('Bearer ') ? header.slice(7) : '';
}

personalScheduleRouter.get('/', handle('personal.load', async (req, res) => {
  const { personId, ...schedule } = await service.loadPersonalSchedule(tokenOf(req));
  enrichWideEvent(res, { business: { person_id: personId, task_count: schedule.tasks.length } });
  return schedule;
}));

personalScheduleRouter.put('/puja-items/:id/packed', handle('personal.packed', async (req, res) => {
  const { packed } = parse(schemas.pujaPackedSchema, req.body);
  const { personId, ...result } = await service.setPersonalPujaPacked(tokenOf(req), idOf(req), packed);
  enrichWideEvent(res, { business: { person_id: personId } });
  return result;
}));

personalScheduleRouter.put('/tasks/:id/done', handle('personal.done', async (req, res) => {
  const { done } = parse(schemas.taskDoneSchema, req.body);
  const { personId, ...result } = await service.setPersonalTaskDone(tokenOf(req), idOf(req), done);
  enrichWideEvent(res, { business: { person_id: personId } });
  return result;
}));
