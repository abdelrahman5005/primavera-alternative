import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../index.js';
import { SchedulingService } from '../index.js';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/auth.js';

const createProjectSchema = z.object({
  code: z.string().min(1).max(20).regex(/^[A-Z0-9-_]+$/),
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  startDate: z.string().datetime(),
  finishDate: z.string().datetime(),
  currency: z.string().length(3).default('USD'),
});

const updateProjectSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().optional().nullable(),
  startDate: z.string().datetime().optional(),
  finishDate: z.string().datetime().optional(),
  currency: z.string().length(3).optional(),
  status: z.enum(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED']).optional(),
  dataDate: z.string().datetime().optional(),
});

const projectParamsSchema = z.object({
  id: z.string().cuid(),
});

export async function projectRoutes(fastify: FastifyInstance) {
  // All routes require auth
  fastify.addHook('preHandler', authMiddleware);

  // List projects (with member access)
  fastify.get('/', async (request: AuthenticatedRequest) => {
    const { page = '1', limit = '20', status, search } = request.query as {
      page?: string;
      limit?: string;
      status?: string;
      search?: string;
    };

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const where: any = {
      members: { some: { userId: request.user!.id } },
    };

    if (status) where.status = status;
    if (search) {
      where.OR = [
        { code: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { updatedAt: 'desc' },
        include: {
          owner: { select: { id: true, name: true, email: true } },
          _count: { select: { activities: true, wbsNodes: true, members: true } },
        },
      }),
      prisma.project.count({ where }),
    ]);

    return {
      projects,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    };
  });

  // Get project with full details
  fastify.get('/:id', async (request: AuthenticatedRequest) => {
    const { id } = projectParamsSchema.parse(request.params);

    const project = await prisma.project.findFirst({
      where: {
        id,
        members: { some: { userId: request.user!.id } },
      },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        members: {
          include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
        },
        defaultCalendar: true,
        _count: {
          select: { activities: true, wbsNodes: true, resources: true, baselines: true },
        },
      },
    });

    if (!project) {
      return fastify.httpErrors.notFound('Project not found');
    }

    return { project };
  });

  // Create project
  fastify.post('/', async (request: AuthenticatedRequest) => {
    const data = createProjectSchema.parse(request.body);

    // Check code uniqueness
    const existing = await prisma.project.findUnique({ where: { code: data.code } });
    if (existing) {
      return fastify.httpErrors.conflict('Project code already exists');
    }

    // Create default calendar first
    const defaultCalendar = await prisma.calendar.create({
      data: {
        projectId: '', // Will be updated after project creation
        name: 'Standard',
        isDefault: true,
        workWeek: [
          { dayOfWeek: 1, workingHours: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }], isNonWorking: false },
          { dayOfWeek: 2, workingHours: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }], isNonWorking: false },
          { dayOfWeek: 3, workingHours: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }], isNonWorking: false },
          { dayOfWeek: 4, workingHours: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }], isNonWorking: false },
          { dayOfWeek: 5, workingHours: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '17:00' }], isNonWorking: false },
          { dayOfWeek: 6, workingHours: [], isNonWorking: true },
          { dayOfWeek: 0, workingHours: [], isNonWorking: true },
        ],
        exceptions: [],
      },
    });

    const project = await prisma.project.create({
      data: {
        code: data.code,
        name: data.name,
        description: data.description,
        startDate: new Date(data.startDate),
        finishDate: new Date(data.finishDate),
        currency: data.currency,
        ownerId: request.user!.id,
        defaultCalendarId: defaultCalendar.id,
        dataDate: new Date(data.startDate),
        createdBy: request.user!.id,
        updatedBy: request.user!.id,
      },
    });

    // Update calendar with project ID
    await prisma.calendar.update({
      where: { id: defaultCalendar.id },
      data: { projectId: project.id },
    });

    // Add owner as member
    await prisma.projectMember.create({
      data: {
        projectId: project.id,
        userId: request.user!.id,
        role: 'OWNER',
      },
    });

    // Create root WBS node
    await prisma.wBSNode.create({
      data: {
        projectId: project.id,
        code: '1',
        name: project.name,
        level: 1,
        sortOrder: 0,
        isSummary: true,
        createdBy: request.user!.id,
        updatedBy: request.user!.id,
      },
    });

    return { project };
  });

  // Update project
  fastify.patch('/:id', async (request: AuthenticatedRequest) => {
    const { id } = projectParamsSchema.parse(request.params);
    const data = updateProjectSchema.parse(request.body);

    // Check permissions (only OWNER/ADMIN can update)
    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: id, userId: request.user!.id } },
    });

    if (!membership || !['OWNER', 'ADMIN'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    const updateData: any = { ...data, updatedBy: request.user!.id };
    if (data.startDate) updateData.startDate = new Date(data.startDate);
    if (data.finishDate) updateData.finishDate = new Date(data.finishDate);
    if (data.dataDate) updateData.dataDate = new Date(data.dataDate);

    const project = await prisma.project.update({
      where: { id },
      data: updateData,
    });

    return { project };
  });

  // Delete project
  fastify.delete('/:id', async (request: AuthenticatedRequest) => {
    const { id } = projectParamsSchema.parse(request.params);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: id, userId: request.user!.id } },
    });

    if (!membership || membership.role !== 'OWNER') {
      return fastify.httpErrors.forbidden('Only project owner can delete');
    }

    await prisma.project.delete({ where: { id } });

    return { success: true };
  });

  // Schedule project
  fastify.post('/:id/schedule', async (request: AuthenticatedRequest) => {
    const { id } = projectParamsSchema.parse(request.params);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: id, userId: request.user!.id } },
    });

    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    try {
      const result = await SchedulingService.scheduleProject(id);
      return { result };
    } catch (error) {
      request.log.error(error, 'Scheduling failed');
      return fastify.httpErrors.internalServerError('Scheduling failed');
    }
  });

  // Get project members
  fastify.get('/:id/members', async (request: AuthenticatedRequest) => {
    const { id } = projectParamsSchema.parse(request.params);

    const members = await prisma.projectMember.findMany({
      where: { projectId: id },
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
      orderBy: { joinedAt: 'asc' },
    });

    return { members };
  });

  // Add member
  fastify.post('/:id/members', async (request: AuthenticatedRequest) => {
    const { id } = projectParamsSchema.parse(request.params);
    const schema = z.object({
      email: z.string().email(),
      role: z.enum(['ADMIN', 'EDITOR', 'VIEWER']).default('VIEWER'),
    });
    const data = schema.parse(request.body);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: id, userId: request.user!.id } },
    });

    if (!membership || !['OWNER', 'ADMIN'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user) {
      return fastify.httpErrors.notFound('User not found');
    }

    const existing = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: id, userId: user.id } },
    });

    if (existing) {
      return fastify.httpErrors.conflict('User is already a member');
    }

    const member = await prisma.projectMember.create({
      data: { projectId: id, userId: user.id, role: data.role },
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    });

    return { member };
  });

  // Update member role
  fastify.patch('/:id/members/:userId', async (request: AuthenticatedRequest) => {
    const { id, userId } = z.object({
      id: z.string().cuid(),
      userId: z.string().cuid(),
    }).parse(request.params);
    const schema = z.object({ role: z.enum(['ADMIN', 'EDITOR', 'VIEWER']) });
    const data = schema.parse(request.body);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: id, userId: request.user!.id } },
    });

    if (!membership || !['OWNER', 'ADMIN'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    // Can't change owner role
    const targetMembership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: id, userId } },
    });

    if (!targetMembership) {
      return fastify.httpErrors.notFound('Member not found');
    }

    if (targetMembership.role === 'OWNER') {
      return fastify.httpErrors.badRequest('Cannot change owner role');
    }

    const member = await prisma.projectMember.update({
      where: { projectId_userId: { projectId: id, userId } },
      data: { role: data.role },
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
    });

    return { member };
  });

  // Remove member
  fastify.delete('/:id/members/:userId', async (request: AuthenticatedRequest) => {
    const { id, userId } = z.object({
      id: z.string().cuid(),
      userId: z.string().cuid(),
    }).parse(request.params);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: id, userId: request.user!.id } },
    });

    if (!membership || !['OWNER', 'ADMIN'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    const targetMembership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: id, userId } },
    });

    if (!targetMembership) {
      return fastify.httpErrors.notFound('Member not found');
    }

    if (targetMembership.role === 'OWNER') {
      return fastify.httpErrors.badRequest('Cannot remove owner');
    }

    await prisma.projectMember.delete({
      where: { projectId_userId: { projectId: id, userId } },
    });

    return { success: true };
  });
}