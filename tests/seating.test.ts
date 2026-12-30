import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Guest } from '../client/src/lib/api';
import { byTable, seatable, seatingCsv, seatsFor } from '../client/src/pages/admin/seating';

const guest = (firstName: string, f: Partial<Guest> = {}): Guest => ({
  _id: firstName, firstName, lastName: 'Shah', groupId: 'g', groupName: 'Shahs', events: [], dietaryRestrictions: '', plusOne: null,
  songRequest: '', mailingAddress: null, rsvpStatus: 'confirmed', rsvpDate: null, allowedPlusOne: false, hasBooked: false, createdAt: '', updatedAt: '', ...f,
});

test('seating sorts tables naturally and exports plus-ones', () => {
  const list = [guest('A', { table: '10' }), guest('B'), guest('C', { table: '2', plusOne: { name: 'D Rao', dietaryRestrictions: 'Jain' } }), guest('E', { rsvpStatus: 'pending' }), guest('F', { rsvpStatus: 'declined' })];
  const pool = seatable(list, false);
  assert.equal(seatsFor(pool), 4);
  assert.equal(seatable(list, true).length, 4);
  assert.deepEqual(byTable(pool).map((t) => t.table), ['2', '10', '']);
  assert.ok(seatingCsv(pool).includes('"2","D Rao","Jain"'));
});
