import bcrypt from 'bcrypt';
import { expect } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { getDb } from '../src/db/connect.js';
import Role from '../src/models/schemas/roles.js';
import User from '../src/models/schemas/users.js';

let userCounter = 0;
const password = 'test-password';

export const samplePassenger = {
  firstName: 'Aiko',
  lastName: 'Tanaka',
  email: 'aiko@example.com',
  phone: '555-0100',
  age: 30,
  type: 'adult'
};

export const createAuthenticatedUser = async (roleName = 'customer') => {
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

export const insertBooking = async ({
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
