import { describe, test, expect } from 'vitest';
import request from 'supertest';

import app from '../app.js';

import User from '../src/models/schemas/users.js';
import Role from '../src/models/schemas/roles.js';

import {
  createUser
} from '../src/models/users.js';

const createCustomerAndLogin = async () => {
  const userId = await createUser({
    displayName: 'Test Customer',
    username: 'testcustomer',
    email: 'customer@test.com',
    password: 'Password123'
  });

  const agent = request.agent(app);

  await agent
    .post('/login')
    .type('form')
    .send({
      email: 'customer@test.com',
      password: 'Password123'
    });

  return {
    agent,
    userId
  };
};

const createAdminAndLogin = async () => {
  const userId = await createUser({
    displayName: 'Admin User',
    username: 'adminuser',
    email: 'admin@test.com',
    password: 'Password123'
  });

  const adminRole = await Role.findOne({
    name: 'admin'
  });

  await User.findByIdAndUpdate(userId, {
    role: adminRole._id
  });

  const agent = request.agent(app);

  await agent
    .post('/login')
    .type('form')
    .send({
      email: 'admin@test.com',
      password: 'Password123'
    });

  return {
    agent,
    userId
  };
};

describe('GET /api/users', () => {

  test('returns 401 when user is not authenticated', async () => {

    const response = await request(app)
      .get('/api/users');

    expect(response.status).toBe(401);

    expect(response.body.error)
      .toBe('Authentication required');

  });

  test('returns only the current user for a standard customer', async () => {

    const { agent } =
      await createCustomerAndLogin();

    const response =
      await agent.get('/api/users');

    expect(response.status).toBe(200);

    expect(response.body)
      .toHaveLength(1);

    expect(
      response.body[0].email
    ).toBe('customer@test.com');

  });

  test('returns paginated users for an admin user', async () => {

    const { agent } =
      await createAdminAndLogin();

    await createUser({
      displayName: 'Second User',
      username: 'seconduser',
      email: 'second@test.com',
      password: 'Password123'
    });

    const response =
      await agent.get('/api/users');

    expect(response.status).toBe(200);

    expect(response.body)
      .toHaveProperty('users');

    expect(response.body)
      .toHaveProperty('currentPage');

    expect(response.body)
      .toHaveProperty('totalPages');

  });

  test('supports pagination metadata', async () => {

    const { agent } =
      await createAdminAndLogin();

    const response =
      await agent.get('/api/users?page=1&limit=1');

    expect(response.status).toBe(200);

    expect(response.body.currentPage)
      .toBe(1);

    expect(response.body.totalPages)
      .toBeGreaterThan(0);

  });

  test('does not expose password hashes in responses', async () => {

    const { agent } =
      await createAdminAndLogin();

    const response =
      await agent.get('/api/users');

    expect(response.status).toBe(200);

    response.body.users.forEach((user) => {
      expect(user)
        .not.toHaveProperty('passwordHash');
    });

  });

});

describe('GET /api/users/:id', () => {

  test('returns one user by id', async () => {

    const { agent, userId } =
      await createAdminAndLogin();

    const response =
      await agent.get(`/api/users/${userId}`);

    expect(response.status).toBe(200);

    expect(response.body._id)
      .toBe(userId);

    expect(response.body.email)
      .toBe('admin@test.com');

  });

  test('returns 404 when user does not exist', async () => {

    const { agent } =
      await createAdminAndLogin();

    const fakeId =
      '507f191e810c19729de860ea';

    const response =
      await agent.get(`/api/users/${fakeId}`);

    expect(response.status).toBe(404);

    expect(response.body.error)
      .toBe('User not found');

  });

  test('does not expose password hash when returning one user', async () => {

    const { agent, userId } =
      await createAdminAndLogin();

    const response =
      await agent.get(`/api/users/${userId}`);

    expect(response.status).toBe(200);

    expect(response.body)
      .not.toHaveProperty('passwordHash');

  });

});