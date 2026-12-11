import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { createAuthenticatedUser, insertBooking } from './booking-test-helpers.js';

describe('/api/bookings reads and access', () => {
  test('requires authentication and limits standard users to their own bookings', async () => {
    const owner = await createAuthenticatedUser();
    const otherUser = await createAuthenticatedUser();
    const admin = await createAuthenticatedUser('admin');
    const ownBookingId = await insertBooking({
      userId: owner.userId,
      bookingDate: '2026-01-02'
    });
    await insertBooking({ userId: otherUser.userId, bookingDate: '2026-01-03' });

    const anonymousResponse = await request(app).get('/api/bookings');
    const userResponse = await owner.agent.get('/api/bookings');
    const adminResponse = await admin.agent.get('/api/bookings');

    expect(anonymousResponse.status).toBe(401);
    expect(userResponse.status).toBe(200);
    expect(userResponse.body.bookings).toHaveLength(1);
    expect(userResponse.body.bookings[0]._id).toBe(ownBookingId);
    expect(userResponse.body.pagination).toEqual(expect.objectContaining({
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1
    }));
    expect(adminResponse.status).toBe(200);
    expect(adminResponse.body.pagination.total).toBe(2);
  });

  test('allows owners and administrators to read one booking and denies other users', async () => {
    const owner = await createAuthenticatedUser();
    const otherUser = await createAuthenticatedUser();
    const admin = await createAuthenticatedUser('admin');
    const bookingId = await insertBooking({
      userId: owner.userId,
      bookingDate: '2026-01-02'
    });

    const ownerResponse = await owner.agent.get(`/api/bookings/${bookingId}`);
    const otherResponse = await otherUser.agent.get(`/api/bookings/${bookingId}`);
    const adminResponse = await admin.agent.get(`/api/bookings/${bookingId}`);
    const missingResponse = await owner.agent.get('/api/bookings/000000000000000000000000');

    expect(ownerResponse.status).toBe(200);
    expect(ownerResponse.body._id).toBe(bookingId);
    expect(otherResponse.status).toBe(403);
    expect(adminResponse.status).toBe(200);
    expect(missingResponse.status).toBe(404);
  });
});
