import axios from 'axios';
import api from '@/lib/api';
import type { ScheduleApi } from './store';
import type { DeletedItem, EventFields, Person, PujaItem, PujaList, TaskFields, ScheduleData, ScheduleEvent, ScheduleTask } from './types';

const base = '/admin/schedule';
const TIMEOUT = { timeout: 20000 };

async function send<T>(method: 'get' | 'post' | 'put' | 'delete', path: string, data?: unknown): Promise<T> {
  const res = await api.request<T>({ ...TIMEOUT, method, url: base + path, data });
  return res.data;
}

export interface EventChange { event: ScheduleEvent; tasks: ScheduleTask[] }

export const scheduleApi: ScheduleApi = {
  move: (moves) => send<{ events: ScheduleEvent[]; tasks: ScheduleTask[] }>('post', '/move', moves),
  assign: (taskIds, personId) => send<{ tasks: ScheduleTask[] }>('post', '/tasks/assign', { taskIds, personId }),
  assignPuja: (list, ownerId) => send<{ items: PujaItem[] }>('put', '/puja-items/owner', { list, ownerId }),
  loadDeleted: () => send<{ items: DeletedItem[] }>('get', '/deleted'),
  bagPuja: (list, bag) => send<{ items: PujaItem[] }>('put', '/puja-items/bag', { list, bag }),
  load: () => send<ScheduleData>('get', ''),
  createEvent: (id: string, f: EventFields) => send<ScheduleEvent>('post', '/events', { id, ...f }),
  updateEvent: (id: string, revision: number, f: EventFields) => send<EventChange>('put', `/events/${id}`, { revision, ...f }),
  deleteEvent: (id: string) => send<{ tasks: ScheduleTask[] }>('delete', `/events/${id}`),
  restoreEvent: (id: string) => send<EventChange>('post', `/events/${id}/restore`),
  createTask: (id: string, f: TaskFields) => send<ScheduleTask>('post', '/tasks', { id, ...f }),
  updateTask: (id: string, revision: number, f: TaskFields) => send<ScheduleTask>('put', `/tasks/${id}`, { revision, ...f }),
  setDone: (id: string, done: boolean) => send<ScheduleTask>('put', `/tasks/${id}/done`, { done }),
  deleteTask: (id: string) => send<unknown>('delete', `/tasks/${id}`),
  restoreTask: (id: string) => send<ScheduleTask>('post', `/tasks/${id}/restore`),
  createPerson: (name: string) => send<Person>('post', '/people', { name }),
  updatePerson: (id, details) => send<Person>('put', `/people/${id}`, details),
  deletePerson: (id: string) => send<unknown>('delete', `/people/${id}`),
  issueLink: (id: string) => send<Person>('post', `/people/${id}/link`),
  revokeLink: (id: string) => send<Person>('delete', `/people/${id}/link`),
  createPuja: (list: PujaList, item: string, extra) => send<PujaItem>('post', '/puja-items', { list, item, ...extra }),
  updatePuja: (id, change) => send<PujaItem>('put', `/puja-items/${id}`, change),
  deletePuja: (id: string) => send<unknown>('delete', `/puja-items/${id}`),
};

export function errorStatus(err: unknown): number | null {
  return axios.isAxiosError(err) ? err.response?.status ?? null : null;
}

export function errorMessage(err: unknown, fallback: string): string {
  if (!axios.isAxiosError<{ message?: unknown; error?: unknown }>(err)) return fallback;
  const status = err.response?.status;
  if (status === undefined) return `${fallback} Check your connection and try again.`;
  if (status === 401) return 'Your admin session expired. Log out and sign in again.';
  const message = err.response?.data?.message;
  return status < 500 && typeof message === 'string' && message ? message : fallback;
}
