import { describe, test, expect } from 'vitest';
import request from 'supertest';

import app from '../app.js';

import User from '../src/models/schemas/users.js';
import Role from '../src/models/schemas/roles.js';

import {
  createUser
} from '../src/models/users.js';

const createCustomerAndLogin = async (
  email = 'customer@test.com',
  username = 'testcustomer'
) => {

  const userId = await createUser({
    displayName: 'Test Customer',
    username,
    email,
    password: 'Password123'
  });

  const agent = request.agent(app);

  await agent
    .post('/login')
    .type('form')
    .send({
      email,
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

  await User.findByIdAndUpdate(
    userId,
    {
      role: adminRole._id
    }
  );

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

describe('POST /register', () => {

  test('creates a new user account', async () => {

    const response = await request(app)
      .post('/register')
      .type('form')
      .send({
        displayName: 'New User',
        username: 'newuser',
        email: 'newuser@test.com',
        password: 'Password123'
      });

    expect(response.status).toBe(302);

    const createdUser = await User.findOne({
      email: 'newuser@test.com'
    });

    expect(createdUser).not.toBeNull();
    expect(createdUser.username)
      .toBe('newuser');
  });

  test('stores a hashed password', async () => {

    await request(app)
      .post('/register')
      .type('form')
      .send({
        displayName: 'Hash Test',
        username: 'hashtest',
        email: 'hash@test.com',
        password: 'Password123'
      });

    const createdUser = await User.findOne({
      email: 'hash@test.com'
    });

    expect(createdUser.passwordHash)
      .not.toBe('Password123');

    expect(createdUser.passwordHash.length)
      .toBeGreaterThan(20);
  });

});

describe('PUT /api/users/:id', () => {

  test('allows a user to update their own account', async () => {

    const {
      agent,
      userId
    } = await createCustomerAndLogin();

    const response = await agent
      .put(`/api/users/${userId}`)
      .send({
        displayName: 'Updated Customer',
        username: 'updatedcustomer',
        email: 'updated@test.com'
      });

    expect(response.status).toBe(200);

    const updatedUser =
      await User.findById(userId);

    expect(updatedUser.displayName)
      .toBe('Updated Customer');

    expect(updatedUser.email)
      .toBe('updated@test.com');
  });

  test('allows an admin to update another user', async () => {

    const {
      agent
    } = await createAdminAndLogin();

    const targetUserId =
      await createUser({
        displayName: 'Target User',
        username: 'targetuser',
        email: 'target@test.com',
        password: 'Password123'
      });

    const response = await agent
      .put(`/api/users/${targetUserId}`)
      .send({
        displayName: 'Admin Updated'
      });

    expect(response.status).toBe(200);

    const updatedUser =
      await User.findById(targetUserId);

    expect(updatedUser.displayName)
      .toBe('Admin Updated');
  });

  test('prevents a user from updating another account', async () => {

    const {
      agent
    } = await createCustomerAndLogin(
      'customer1@test.com',
      'customer1'
    );

    const targetUserId =
      await createUser({
        displayName: 'Second User',
        username: 'customer2',
        email: 'customer2@test.com',
        password: 'Password123'
      });

    const response = await agent
      .put(`/api/users/${targetUserId}`)
      .send({
        displayName: 'Unauthorized Update'
      });

    expect(response.status).toBe(403);

    expect(response.body.error)
      .toBe('Unauthorized');
  });

});

describe('DELETE /api/users/:id', () => {

  test('allows a user to delete their own account', async () => {

    const {
      agent,
      userId
    } = await createCustomerAndLogin();

    const response = await agent
      .delete(`/api/users/${userId}`);

    expect(response.status).toBe(200);

    expect(response.body.success)
      .toBe(true);

    const deletedUser =
      await User.findById(userId);

    expect(deletedUser)
      .toBeNull();
  });

  test('allows an admin to delete another user', async () => {

    const {
      agent
    } = await createAdminAndLogin();

    const targetUserId =
      await createUser({
        displayName: 'Delete Target',
        username: 'deletetarget',
        email: 'delete@test.com',
        password: 'Password123'
      });

    const response = await agent
      .delete(`/api/users/${targetUserId}`);

    expect(response.status).toBe(200);

    const deletedUser =
      await User.findById(targetUserId);

    expect(deletedUser)
      .toBeNull();
  });

  test('prevents a user from deleting another account', async () => {

    const {
      agent
    } = await createCustomerAndLogin(
      'customer1@test.com',
      'customer1'
    );

    const targetUserId =
      await createUser({
        displayName: 'Customer Two',
        username: 'customer2',
        email: 'customer2@test.com',
        password: 'Password123'
      });

    const response = await agent
      .delete(`/api/users/${targetUserId}`);

    expect(response.status).toBe(403);

    expect(response.body.error)
      .toBe('Unauthorized');
  });

});