import { describe, expect, test } from 'vitest';
import { createAuthenticatedUser, insertBooking } from './booking-test-helpers.js';

describe('/api/bookings pagination and filters', () => {
  test('paginates and filters by ticket class and booking date', async () => {
    const { agent, userId } = await createAuthenticatedUser('admin');
    const firstId = await insertBooking({
      userId,
      ticketClassId: 'premium',
      bookingDate: '2026-03-10T08:00:00.000Z'
    });
    await insertBooking({
      userId,
      ticketClassId: 'standard',
      bookingDate: '2026-03-10T09:00:00.000Z'
    });
    const lastId = await insertBooking({
      userId,
      ticketClassId: 'premium',
      bookingDate: '2026-03-11T08:00:00.000Z'
    });

    const firstPage = await agent.get('/api/bookings?page=1&limit=2');
    const secondPage = await agent.get('/api/bookings?page=2&limit=2');
    const classFilter = await agent.get('/api/bookings?ticketClassId=premium&page=1&limit=10');
    const dateFilter = await agent.get('/api/bookings?startDate=2026-03-10&endDate=2026-03-10');
    const noMatches = await agent.get('/api/bookings?ticketClassId=nonexistent');

    expect(firstPage.status).toBe(200);
    expect(firstPage.body.bookings).toHaveLength(2);
    expect(firstPage.body.pagination).toEqual(expect.objectContaining({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2
    }));
    expect(secondPage.body.bookings).toHaveLength(1);
    expect(secondPage.body.pagination.page).toBe(2);
    expect(secondPage.body.pagination).toEqual(expect.objectContaining({
      limit: 2,
      total: 3,
      totalPages: 2
    }));
    expect(secondPage.body.bookings[0]._id).toBe(lastId);
    expect(firstPage.body.bookings[0]._id).toBe(firstId);
    expect(classFilter.status).toBe(200);
    expect(classFilter.body.bookings.map((booking) => booking.ticketClassId))
      .toEqual(['premium', 'premium']);
    expect(classFilter.body.pagination).toEqual(expect.objectContaining({
      page: 1,
      limit: 10,
      total: 2,
      totalPages: 1
    }));
    expect(dateFilter.status).toBe(200);
    expect(dateFilter.body.bookings).toHaveLength(2);
    expect(dateFilter.body.bookings.every((booking) =>
      booking.bookingDate.startsWith('2026-03-10')
    )).toBe(true);
    expect(dateFilter.body.pagination).toEqual(expect.objectContaining({
      total: 2,
      totalPages: 1
    }));
    expect(noMatches.status).toBe(200);
    expect(noMatches.body.bookings).toEqual([]);
    expect(noMatches.body.pagination).toEqual(expect.objectContaining({
      page: 1,
      total: 0,
      totalPages: 0
    }));
  });
});
