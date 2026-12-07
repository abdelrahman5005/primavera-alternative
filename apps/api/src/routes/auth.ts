import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '../index.js';
import { generateToken, authMiddleware, type AuthenticatedRequest } from '../middleware/auth.js';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(100),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string(),
  newPassword: z.string().min(8).max(128),
});

export async function authRoutes(fastify: FastifyInstance) {
  // Register
  fastify.post('/register', async (request, reply) => {
    const data = registerSchema.parse(request.body);

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      return reply.status(409).send({
        error: 'EMAIL_EXISTS',
        message: 'An account with this email already exists',
      });
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        name: data.name,
      },
      select: { id: true, email: true, name: true },
    });

    const token = generateToken(user);

    return reply.status(201).send({
      user,
      token,
    });
  });

  // Login
  fastify.post('/login', async (request, reply) => {
    const data = loginSchema.parse(request.body);

    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user) {
      return reply.status(401).send({
        error: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    const valid = await bcrypt.compare(data.password, user.passwordHash);
    if (!valid) {
      return reply.status(401).send({
        error: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    if (!user.isActive) {
      return reply.status(403).send({
        error: 'ACCOUNT_DISABLED',
        message: 'This account has been disabled',
      });
    }

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = generateToken({ id: user.id, email: user.email, name: user.name });

    return reply.send({
      user: { id: user.id, email: user.email, name: user.name },
      token,
    });
  });

  // Get current user
  fastify.get('/me', { preHandler: authMiddleware }, async (request: AuthenticatedRequest) => {
    const user = await prisma.user.findUnique({
      where: { id: request.user!.id },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
        timezone: true,
        locale: true,
        createdAt: true,
        lastLoginAt: true,
      },
    });

    return { user };
  });

  // Update profile
  fastify.patch('/me', { preHandler: authMiddleware }, async (request: AuthenticatedRequest) => {
    const schema = z.object({
      name: z.string().min(1).max(100).optional(),
      avatarUrl: z.string().url().optional().nullable(),
      timezone: z.string().optional(),
      locale: z.string().optional(),
    });

    const data = schema.parse(request.body);

    const user = await prisma.user.update({
      where: { id: request.user!.id },
      data,
      select: { id: true, email: true, name: true, avatarUrl: true, timezone: true, locale: true },
    });

    return { user };
  });

  // Change password
  fastify.post('/change-password', { preHandler: authMiddleware }, async (request: AuthenticatedRequest) => {
    const data = changePasswordSchema.parse(request.body);

    const user = await prisma.user.findUnique({ where: { id: request.user!.id } });
    if (!user) {
      return reply.status(404).send({ error: 'NOT_FOUND', message: 'User not found' });
    }

    const valid = await bcrypt.compare(data.currentPassword, user.passwordHash);
    if (!valid) {
      return reply.status(400).send({ error: 'INVALID_PASSWORD', message: 'Current password is incorrect' });
    }

    const passwordHash = await bcrypt.hash(data.newPassword, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    return { success: true };
  });

  // Refresh token (extend expiry)
  fastify.post('/refresh', { preHandler: authMiddleware }, async (request: AuthenticatedRequest) => {
    const token = generateToken(request.user!);
    return { token };
  });
}