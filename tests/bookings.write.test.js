import { describe, expect, test } from 'vitest';
import request from 'supertest';
import { ObjectId } from 'mongodb';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';
import {
  createAuthenticatedUser,
  insertBooking,
  samplePassenger
} from './booking-test-helpers.js';

describe('/api/bookings writes', () => {
  test('creates a booking using seeded trip, schedule, and ticket-class data', async () => {
    const { agent, userId } = await createAuthenticatedUser();
    const anonymousResponse = await request(app).post('/api/bookings').send({
      tripId: 'alpine-panorama',
      scheduleId: 1,
      ticketClassId: 'standard',
      passengers: [samplePassenger]
    });
    const response = await agent.post('/api/bookings').send({
      tripId: 'alpine-panorama',
      scheduleId: 1,
      ticketClassId: 'standard',
      passengers: [samplePassenger, { ...samplePassenger, email: 'second@example.com' }],
      selectedDay: 'monday'
    });

    expect(anonymousResponse.status).toBe(401);
    expect(response.status).toBe(201);
    expect(response.body).toEqual(expect.objectContaining({
      tripId: 'alpine-panorama',
      scheduleId: 1,
      ticketClassId: 'standard',
      totalPrice: 28800,
      userId
    }));

    const storedBooking = await getDb().collection('bookings').findOne({
      _id: new ObjectId(response.body._id)
    });
    expect(storedBooking).toEqual(expect.objectContaining({
      tripId: 'alpine-panorama',
      scheduleId: 1,
      ticketClassId: 'standard',
      totalPrice: 28800,
      userId
    }));
  });

  test('updates and deletes an owned booking while denying other users', async () => {
    const owner = await createAuthenticatedUser();
    const otherUser = await createAuthenticatedUser();
    const bookingId = await insertBooking({
      userId: owner.userId,
      bookingDate: '2026-01-02'
    });

    const forbiddenUpdate = await otherUser.agent
      .put(`/api/bookings/${bookingId}`)
      .send({ status: 'cancelled' });
    const updateResponse = await owner.agent
      .put(`/api/bookings/${bookingId}`)
      .send({ status: 'cancelled', selectedDay: 'tuesday' });
    const updatedBooking = await getDb().collection('bookings').findOne({
      _id: new ObjectId(bookingId)
    });
    const forbiddenDelete = await otherUser.agent.delete(`/api/bookings/${bookingId}`);
    const deleteResponse = await owner.agent.delete(`/api/bookings/${bookingId}`);
    const deletedBooking = await getDb().collection('bookings').findOne({
      _id: new ObjectId(bookingId)
    });

    expect(forbiddenUpdate.status).toBe(403);
    expect(updateResponse.status).toBe(200);
    expect(updateResponse.body).toEqual(expect.objectContaining({
      status: 'cancelled',
      selectedDay: 'tuesday'
    }));
    expect(updatedBooking).toEqual(expect.objectContaining({
      status: 'cancelled',
      selectedDay: 'tuesday'
    }));
    expect(forbiddenDelete.status).toBe(403);
    expect(deleteResponse.status).toBe(200);
    expect(deleteResponse.body).toEqual({ success: true });
    expect(deletedBooking).toBeNull();
  });
});
