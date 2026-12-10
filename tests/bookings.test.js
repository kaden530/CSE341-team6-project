import bcrypt from 'bcrypt';
import { afterEach, describe, expect, test } from 'vitest';
import request from 'supertest';
import { ObjectId } from 'mongodb';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';
import Role from '../src/models/schemas/roles.js';
import User from '../src/models/schemas/users.js';

let userCounter = 0;
const password = 'test-password';

const createAuthenticatedUser = async (roleName = 'customer') => {
  userCounter += 1;
  const role = await Role.findOne({ name: roleName });
  const email = `booking-${userCounter}@example.com`;
  const user = await User.create({
    displayName: `Booking User ${userCounter}`,
    username: `booking-user-${userCounter}`,
    email,
    passwordHash: await bcrypt.hash(password, 4),
    role: role._id
  });
  const agent = request.agent(app);
  const response = await agent.post('/login').type('form').send({ email, password });

  expect(response.status).toBe(302);
  return { agent, userId: user._id.toString() };
};

const samplePassenger = {
  firstName: 'Aiko',
  lastName: 'Tanaka',
  email: 'aiko@example.com',
  phone: '555-0100',
  age: 30,
  type: 'adult'
};

const insertBooking = async ({
  userId,
  ticketClassId = 'standard',
  bookingDate,
  tripId = 'alpine-panorama'
}) => {
  const result = await getDb().collection('bookings').insertOne({
    tripId,
    scheduleId: 1,
    ticketClassId,
    passengers: [samplePassenger],
    totalPrice: 14400,
    bookingDate: new Date(bookingDate),
    status: 'confirmed',
    userId
  });

  return result.insertedId.toString();
};

afterEach(() => {
  userCounter = 0;
});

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
    expect(secondPage.body.bookings[0]._id).toBe(lastId);
    expect(firstPage.body.bookings[0]._id).toBe(firstId);
    expect(classFilter.status).toBe(200);
    expect(classFilter.body.bookings.map((booking) => booking.ticketClassId))
      .toEqual(['premium', 'premium']);
    expect(classFilter.body.pagination.total).toBe(2);
    expect(dateFilter.status).toBe(200);
    expect(dateFilter.body.bookings).toHaveLength(2);
    expect(dateFilter.body.bookings.every((booking) =>
      booking.bookingDate.startsWith('2026-03-10')
    )).toBe(true);
    expect(dateFilter.body.pagination.total).toBe(2);
    expect(noMatches.status).toBe(200);
    expect(noMatches.body.bookings).toEqual([]);
    expect(noMatches.body.pagination).toEqual(expect.objectContaining({
      page: 1,
      total: 0,
      totalPages: 0
    }));
  });
});
