import { z } from 'zod';
import {
  MAX_MINUTE, SCHEDULE_CATEGORIES, eventTimingError, isValidDate, taskTimingError,
} from '../schedule/domain.js';

export const idSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ID');
const dateSchema = z.string().refine(isValidDate, 'Enter a valid date');
const minuteSchema = z.number().int().min(0).max(MAX_MINUTE);
const titleSchema = z.string().trim().min(1, 'Add a title').max(200);
const locationSchema = z.string().trim().max(200);
const notesSchema = z.string().trim().max(2000);
const assigneesSchema = z.array(idSchema).max(50).transform((ids) => [...new Set(ids)]);
const revisionSchema = z.number().int().min(0);

const eventFields = {
  date: dateSchema,
  startMin: minuteSchema,
  endMin: minuteSchema,
  title: titleSchema,
  category: z.enum(SCHEDULE_CATEGORIES),
  location: locationSchema,
  notes: notesSchema,
  assigneeIds: assigneesSchema,
  tentative: z.boolean().default(false),
};

function checkEvent(v: { startMin: number; endMin: number }, ctx: z.RefinementCtx) {
  const message = eventTimingError(v.startMin, v.endMin);
  if (message) ctx.addIssue({ code: z.ZodIssueCode.custom, message, path: ['endMin'] });
}

const taskFields = {
  title: titleSchema,
  assigneeIds: assigneesSchema,
  eventId: idSchema.nullable(),
  date: dateSchema.nullable(),
  startMin: minuteSchema.nullable(),
  endMin: minuteSchema.nullable(),
  location: locationSchema,
  notes: notesSchema,
  // Optional so a tab opened before a deploy can't wipe these.
  dueDate: dateSchema.nullable().optional(),
  waitingOn: z.string().trim().max(80).optional(),
  followUpDate: dateSchema.nullable().optional(),
};

function checkTask(v: z.infer<z.ZodObject<typeof taskFields>>, ctx: z.RefinementCtx) {
  const message = taskTimingError(v);
  if (message) ctx.addIssue({ code: z.ZodIssueCode.custom, message, path: ['startMin'] });
}

// `id` is chosen by the client so a retried create cannot add a duplicate.
export const createEventSchema = z.object({ id: idSchema, ...eventFields }).superRefine(checkEvent);
export const updateEventSchema = z.object({ revision: revisionSchema, ...eventFields }).superRefine(checkEvent);
export const createTaskSchema = z.object({ id: idSchema, ...taskFields }).superRefine(checkTask);
export const updateTaskSchema = z.object({ revision: revisionSchema, ...taskFields }).superRefine(checkTask);
export const taskDoneSchema = z.object({ done: z.boolean() });

export const personSchema = z.object({ name: z.string().trim().min(1, 'Add a name').max(80) });
export const updatePersonSchema = personSchema.extend({
  role: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(30).regex(/^[\d\s()+.-]*$/, 'Enter a valid phone number').optional(),
  keyContact: z.boolean().optional(),
  seesFullSchedule: z.boolean().optional(),
});

const moveSchema = z.object({ id: idSchema, revision: revisionSchema, startMin: minuteSchema, endMin: minuteSchema.nullable() });
export const moveSchemaBody = z.object({
  events: z.array(moveSchema.extend({ endMin: minuteSchema })).max(200),
  tasks: z.array(moveSchema).max(500),
});

export const assignSchema = z.object({ taskIds: z.array(idSchema).min(1).max(500), personId: idSchema });

const listSchema = z.string().trim().min(1, 'Name the list').max(80).transform((v) => v.replace(/\s+/g, ' '));
const bagSchema = z.string().trim().max(80);

export const createPujaSchema = z.object({
  list: listSchema,
  ownerId: idSchema.nullable().optional(),
  bag: bagSchema.optional(),
  item: z.string().trim().min(1, 'Add an item').max(300),
});
export const updatePujaSchema = z.object({
  item: z.string().trim().min(1, 'Add an item').max(300).optional(),
  priestConfirmed: z.boolean().optional(),
  packed: z.boolean().optional(),
  ownerId: idSchema.nullable().optional(),
  bag: bagSchema.optional(),
});
export const pujaOwnerSchema = z.object({ list: listSchema, ownerId: idSchema });
export const pujaBagSchema = z.object({ list: listSchema, bag: bagSchema.min(1, 'Name the bag') });
export type CreatePujaBody = z.infer<typeof createPujaSchema>;
export const pujaPackedSchema = z.object({ packed: z.boolean() });

export type UpdatePersonBody = z.infer<typeof updatePersonSchema>;
export type MoveBody = z.infer<typeof moveSchemaBody>;
export type UpdatePujaBody = z.infer<typeof updatePujaSchema>;

export type CreateEventBody = z.infer<typeof createEventSchema>;
export type UpdateEventBody = z.infer<typeof updateEventSchema>;
export type CreateTaskBody = z.infer<typeof createTaskSchema>;
export type UpdateTaskBody = z.infer<typeof updateTaskSchema>;
