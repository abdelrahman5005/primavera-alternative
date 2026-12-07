import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../index.js';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/auth.js';

const calendarParamsSchema = z.object({
  id: z.string().cuid(),
});

const createCalendarSchema = z.object({
  projectId: z.string().cuid(),
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  isDefault: z.boolean().default(false),
  workWeek: z.array(z.object({
    dayOfWeek: z.number().int().min(0).max(6),
    workingHours: z.array(z.object({
      start: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
      end: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    })),
    isNonWorking: z.boolean(),
  })).length(7),
  exceptions: z.array(z.object({
    name: z.string().min(1).max(100),
    startDate: z.string().datetime(),
    endDate: z.string().datetime(),
    workingHours: z.array(z.object({
      start: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
      end: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    })).nullable(),
    recurring: z.boolean().default(false),
    recurrenceRule: z.string().optional(),
  })).default([]),
});

const updateCalendarSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional().nullable(),
  isDefault: z.boolean().optional(),
  workWeek: z.array(z.object({
    dayOfWeek: z.number().int().min(0).max(6),
    workingHours: z.array(z.object({
      start: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
      end: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    })),
    isNonWorking: z.boolean(),
  })).length(7).optional(),
  exceptions: z.array(z.object({
    id: z.string().optional(),
    name: z.string().min(1).max(100),
    startDate: z.string().datetime(),
    endDate: z.string().datetime(),
    workingHours: z.array(z.object({
      start: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
      end: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    })).nullable(),
    recurring: z.boolean().default(false),
    recurrenceRule: z.string().optional(),
  })).optional(),
});

export async function calendarRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authMiddleware);

  // List calendars for project
  fastify.get('/project/:projectId', async (request: AuthenticatedRequest) => {
    const { projectId } = z.object({ projectId: z.string().cuid() }).parse(request.params);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: request.user!.id } },
    });
    if (!membership) {
      return fastify.httpErrors.forbidden('No access to project');
    }

    const calendars = await prisma.calendar.findMany({
      where: { projectId },
      orderBy: { isDefault: 'desc' },
      include: {
        _count: { select: { activities: true } },
      },
    });

    return { calendars };
  });

  // Get single calendar
  fastify.get('/:id', async (request: AuthenticatedRequest) => {
    const { id } = calendarParamsSchema.parse(request.params);

    const calendar = await prisma.calendar.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
      include: {
        exceptions: { orderBy: { startDate: 'asc' } },
        _count: { select: { activities: true } },
      },
    });

    if (!calendar) {
      return fastify.httpErrors.notFound('Calendar not found');
    }

    return { calendar };
  });

  // Create calendar
  fastify.post('/', async (request: AuthenticatedRequest) => {
    const data = createCalendarSchema.parse(request.body);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: data.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    // If setting as default, unset other defaults
    if (data.isDefault) {
      await prisma.calendar.updateMany({
        where: { projectId: data.projectId, isDefault: true },
        data: { isDefault: false },
      });
    }

    const calendar = await prisma.calendar.create({
      data: {
        projectId: data.projectId,
        name: data.name,
        description: data.description,
        isDefault: data.isDefault,
        workWeek: data.workWeek,
        exceptions: data.exceptions.map(e => ({
          ...e,
          startDate: new Date(e.startDate),
          endDate: new Date(e.endDate),
        })),
      },
    });

    return { calendar };
  });

  // Update calendar
  fastify.patch('/:id', async (request: AuthenticatedRequest) => {
    const { id } = calendarParamsSchema.parse(request.params);
    const data = updateCalendarSchema.parse(request.body);

    const calendar = await prisma.calendar.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
    });

    if (!calendar) {
      return fastify.httpErrors.notFound('Calendar not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: calendar.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    // If setting as default, unset other defaults
    if (data.isDefault) {
      await prisma.calendar.updateMany({
        where: { projectId: calendar.projectId, isDefault: true, NOT: { id } },
        data: { isDefault: false },
      });
    }

    const updateData: any = { ...data };
    if (data.exceptions) {
      updateData.exceptions = data.exceptions.map(e => ({
        ...e,
        startDate: new Date(e.startDate),
        endDate: new Date(e.endDate),
      }));
    }

    const updated = await prisma.calendar.update({
      where: { id },
      data: updateData,
      include: { exceptions: { orderBy: { startDate: 'asc' } } },
    });

    return { calendar: updated };
  });

  // Delete calendar
  fastify.delete('/:id', async (request: AuthenticatedRequest) => {
    const { id } = calendarParamsSchema.parse(request.params);

    const calendar = await prisma.calendar.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
      include: { _count: { select: { activities: true } } },
    });

    if (!calendar) {
      return fastify.httpErrors.notFound('Calendar not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: calendar.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    if (calendar.isDefault) {
      return fastify.httpErrors.badRequest('Cannot delete default calendar. Set another calendar as default first.');
    }

    if (calendar._count.activities > 0) {
      return fastify.httpErrors.badRequest('Cannot delete calendar with assigned activities. Reassign activities first.');
    }

    await prisma.calendar.delete({ where: { id } });

    return { success: true };
  });

  // Add exception to calendar
  fastify.post('/:id/exceptions', async (request: AuthenticatedRequest) => {
    const { id } = calendarParamsSchema.parse(request.params);
    const schema = z.object({
      name: z.string().min(1).max(100),
      startDate: z.string().datetime(),
      endDate: z.string().datetime(),
      workingHours: z.array(z.object({
        start: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
        end: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
      })).nullable(),
      recurring: z.boolean().default(false),
      recurrenceRule: z.string().optional(),
    });
    const data = schema.parse(request.body);

    const calendar = await prisma.calendar.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
    });

    if (!calendar) {
      return fastify.httpErrors.notFound('Calendar not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: calendar.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    const exception = await prisma.calendarException.create({
      data: {
        calendarId: id,
        name: data.name,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        workingHours: data.workingHours,
        recurring: data.recurring,
        recurrenceRule: data.recurrenceRule,
      },
    });

    return { exception };
  });

  // Delete exception
  fastify.delete('/:id/exceptions/:exceptionId', async (request: AuthenticatedRequest) => {
    const { id, exceptionId } = z.object({
      id: z.string().cuid(),
      exceptionId: z.string().cuid(),
    }).parse(request.params);

    const calendar = await prisma.calendar.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
    });

    if (!calendar) {
      return fastify.httpErrors.notFound('Calendar not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: calendar.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    await prisma.calendarException.delete({
      where: { id: exceptionId, calendarId: id },
    });

    return { success: true };
  });
}