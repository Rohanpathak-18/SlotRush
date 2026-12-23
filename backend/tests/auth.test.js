jest.mock('../src/modules/users/models/User', () => {
  const User = jest.fn(function mockUser(attributes) {
    Object.assign(this, attributes);
    this.id = 'user-123';
    this.role = 'user';
    this.save = jest.fn().mockResolvedValue(this);
    this.toJSON = () => ({ id: this.id, name: this.name, email: this.email, role: this.role });
  });

  User.findOne = jest.fn();
  User.findById = jest.fn();
  return User;
});

process.env.JWT_SECRET = 'test-secret-with-sufficient-randomness';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const User = require('../src/modules/users/models/User');
const app = require('../src/app');

describe('authentication', () => {
  beforeEach(() => {
    app.locals.dependencies = { database: 'connected', redis: 'disabled' };
    User.mockClear();
    User.findOne.mockReset();
    User.findById.mockReset();
  });

  test('registers a user with a normalized email and an HTTP-only session cookie', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: '  Rohan Pathak  ',
      email: 'ROHAN@example.com',
      password: 'correct horse battery staple',
      role: 'admin',
    });

    expect(response.status).toBe(201);
    expect(User).toHaveBeenCalledWith({
      name: 'Rohan Pathak',
      email: 'rohan@example.com',
      password: 'correct horse battery staple',
    });
    expect(response.body.data.user.role).toBe('user');
    expect(response.body.data.user.password).toBeUndefined();
    expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
  });

  test('supports secure cross-site cookies for separate HTTPS frontend and API domains', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousSameSite = process.env.AUTH_COOKIE_SAME_SITE;
    process.env.NODE_ENV = 'production';
    process.env.AUTH_COOKIE_SAME_SITE = 'none';

    try {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Rohan Pathak',
        email: 'rohan@example.com',
        password: 'correct horse battery staple',
      });

      expect(response.status).toBe(201);
      expect(response.headers['set-cookie'][0]).toMatch(/SameSite=None/i);
      expect(response.headers['set-cookie'][0]).toMatch(/Secure/i);
    } finally {
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;
      if (previousSameSite === undefined) delete process.env.AUTH_COOKIE_SAME_SITE;
      else process.env.AUTH_COOKIE_SAME_SITE = previousSameSite;
    }
  });

  test('rejects malformed registration data', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'R',
      email: 'not-an-email',
      password: 'short',
    });

    expect(response.status).toBe(400);
    expect(User).not.toHaveBeenCalled();
  });

  test('returns a generic unauthorized response for incorrect login credentials', async () => {
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(null) });

    const response = await request(app).post('/api/auth/login').send({
      email: 'user@example.com',
      password: 'correct horse battery staple',
    });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Email or password is incorrect');
  });

  test('signs in with a correct password', async () => {
    const bcrypt = require('bcryptjs');
    const passwordHash = await bcrypt.hash('correct horse battery staple', 4);
    const user = {
      id: 'user-123',
      name: 'Rohan',
      email: 'rohan@example.com',
      role: 'user',
      password: passwordHash,
      toJSON: () => ({ id: 'user-123', name: 'Rohan', email: 'rohan@example.com', role: 'user' }),
    };
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });

    const response = await request(app).post('/api/auth/login').send({
      email: 'ROHAN@example.com',
      password: 'correct horse battery staple',
    });

    expect(response.status).toBe(200);
    expect(response.body.data.user.email).toBe('rohan@example.com');
    expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
  });

  test('requires authentication to read the current user', async () => {
    const response = await request(app).get('/api/auth/me');

    expect(response.status).toBe(401);
  });

  test('clears the authentication cookie on logout', async () => {
    const response = await request(app).post('/api/auth/logout');

    expect(response.status).toBe(200);
    expect(response.headers['set-cookie'][0]).toMatch(/slotrush_token=;/);
    expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
  });

  test('accepts a valid bearer token for the current user endpoint', async () => {
    const user = { id: 'user-123', name: 'Rohan', email: 'rohan@example.com', role: 'user' };
    User.findById.mockResolvedValue(user);
    const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
      issuer: 'slotrush-api',
      audience: 'slotrush-web',
    });

    const response = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.user).toEqual(user);
  });

  test('rejects expired session tokens', async () => {
    const token = jwt.sign({ sub: 'user-123', role: 'user' }, process.env.JWT_SECRET, {
      expiresIn: -1,
      issuer: 'slotrush-api',
      audience: 'slotrush-web',
    });

    const response = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Authentication is no longer valid');
    expect(User.findById).not.toHaveBeenCalled();
  });

  test('blocks users from roles they do not hold', () => {
    const { authorizeRoles } = require('../src/middleware/auth.middleware');
    const next = jest.fn();

    authorizeRoles('admin')({ user: { role: 'user' } }, {}, next);

    expect(next.mock.calls[0][0].statusCode).toBe(403);
  });

  test('requires an admin session for event management', async () => {
    const response = await request(app).get('/api/events/admin');

    expect(response.status).toBe(401);
  });

  test('converts duplicate email writes to a conflict response', async () => {
    User.mockImplementationOnce(function duplicateUser(attributes) {
      Object.assign(this, attributes);
      this.save = jest.fn().mockRejectedValue({ code: 11000 });
    });

    const response = await request(app).post('/api/auth/register').send({
      name: 'Rohan Pathak',
      email: 'rohan@example.com',
      password: 'correct horse battery staple',
    });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe('An account with this email already exists');
  });
});
