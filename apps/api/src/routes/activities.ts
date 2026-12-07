import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../index.js';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/auth.js';

const activityParamsSchema = z.object({
  id: z.string().cuid(),
});

const createActivitySchema = z.object({
  projectId: z.string().cuid(),
  wbsId: z.string().cuid(),
  code: z.string().min(1).max(50).regex(/^[A-Z0-9-_]+$/),
  name: z.string().min(1).max(500),
  description: z.string().optional(),
  type: z.enum(['TASK', 'MILESTONE', 'START_MILESTONE', 'FINISH_MILESTONE', 'WBS_SUMMARY', 'LEVEL_OF_EFFORT']).default('TASK'),
  originalDuration: z.number().nonnegative().default(8),
  remainingDuration: z.number().nonnegative().default(8),
  calendarId: z.string().cuid(),
  constraintType: z.enum(['ASAP', 'ALAP', 'MUST_START_ON', 'MUST_FINISH_ON', 'START_ON_OR_AFTER', 'START_ON_OR_BEFORE', 'FINISH_ON_OR_AFTER', 'FINISH_ON_OR_BEFORE']).default('ASAP'),
  constraintDate: z.string().datetime().optional(),
  plannedStart: z.string().datetime().optional(),
  plannedFinish: z.string().datetime().optional(),
});

const updateActivitySchema = z.object({
  wbsId: z.string().cuid().optional(),
  code: z.string().min(1).max(50).regex(/^[A-Z0-9-_]+$/).optional(),
  name: z.string().min(1).max(500).optional(),
  description: z.string().optional().nullable(),
  type: z.enum(['TASK', 'MILESTONE', 'START_MILESTONE', 'FINISH_MILESTONE', 'WBS_SUMMARY', 'LEVEL_OF_EFFORT']).optional(),
  originalDuration: z.number().nonnegative().optional(),
  remainingDuration: z.number().nonnegative().optional(),
  percentComplete: z.number().min(0).max(100).optional(),
  status: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'SUSPENDED']).optional(),
  calendarId: z.string().cuid().optional(),
  constraintType: z.enum(['ASAP', 'ALAP', 'MUST_START_ON', 'MUST_FINISH_ON', 'START_ON_OR_AFTER', 'START_ON_OR_BEFORE', 'FINISH_ON_OR_AFTER', 'FINISH_ON_OR_BEFORE']).optional(),
  constraintDate: z.string().datetime().optional().nullable(),
  plannedStart: z.string().datetime().optional().nullable(),
  plannedFinish: z.string().datetime().optional().nullable(),
  targetStart: z.string().datetime().optional().nullable(),
  targetFinish: z.string().datetime().optional().nullable(),
  actualStart: z.string().datetime().optional().nullable(),
  actualFinish: z.string().datetime().optional().nullable(),
  sortOrder: z.number().optional(),
});

const bulkUpdateSchema = z.object({
  activityIds: z.array(z.string().cuid()).min(1),
  updates: updateActivitySchema,
});

export async function activityRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authMiddleware);

  // List activities for a project
  fastify.get('/project/:projectId', async (request: AuthenticatedRequest) => {
    const { projectId } = z.object({ projectId: z.string().cuid() }).parse(request.params);
    const { 
      page = '1', 
      limit = '100', 
      wbsId, 
      status, 
      type, 
      criticalOnly,
      search,
      sortBy = 'sortOrder',
      sortOrder = 'asc'
    } = request.query as {
      page?: string;
      limit?: string;
      wbsId?: string;
      status?: string;
      type?: string;
      criticalOnly?: string;
      search?: string;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    };

    // Verify project access
    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: request.user!.id } },
    });
    if (!membership) {
      return fastify.httpErrors.forbidden('No access to project');
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(500, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const where: any = { projectId };
    if (wbsId) where.wbsId = wbsId;
    if (status) where.status = status;
    if (type) where.type = type;
    if (criticalOnly === 'true') where.isCritical = true;
    if (search) {
      where.OR = [
        { code: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
      ];
    }

    const validSortFields = ['code', 'name', 'earlyStart', 'earlyFinish', 'totalFloat', 'percentComplete', 'sortOrder'];
    const orderBy = validSortFields.includes(sortBy) ? { [sortBy]: sortOrder } : { sortOrder: 'asc' };

    const [activities, total] = await Promise.all([
      prisma.activity.findMany({
        where,
        skip,
        take: limitNum,
        orderBy,
        include: {
          wbs: { select: { id: true, code: true, name: true } },
          calendar: { select: { id: true, name: true } },
          predecessors: {
            include: { predecessor: { select: { id: true, code: true, name: true } } },
          },
          successors: {
            include: { successor: { select: { id: true, code: true, name: true } } },
          },
          resources: {
            include: { resource: { select: { id: true, code: true, name: true, type: true } } },
          },
        },
      }),
      prisma.activity.count({ where }),
    ]);

    return {
      activities,
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
    };
  });

  // Get single activity with full details
  fastify.get('/:id', async (request: AuthenticatedRequest) => {
    const { id } = activityParamsSchema.parse(request.params);

    const activity = await prisma.activity.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
      include: {
        wbs: true,
        calendar: true,
        predecessors: {
          include: { predecessor: { select: { id: true, code: true, name: true, earlyStart: true, earlyFinish: true } } },
        },
        successors: {
          include: { successor: { select: { id: true, code: true, name: true, earlyStart: true, earlyFinish: true } } },
        },
        resources: {
          include: { resource: true, role: true },
        },
        expenses: true,
        baselineData: {
          include: { baseline: { select: { id: true, code: true, name: true } } },
        },
      },
    });

    if (!activity) {
      return fastify.httpErrors.notFound('Activity not found');
    }

    return { activity };
  });

  // Create activity
  fastify.post('/', async (request: AuthenticatedRequest) => {
    const data = createActivitySchema.parse(request.body);

    // Check project access and permissions
    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: data.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    // Verify WBS belongs to project
    const wbs = await prisma.wBSNode.findFirst({
      where: { id: data.wbsId, projectId: data.projectId },
    });
    if (!wbs) {
      return fastify.httpErrors.badRequest('Invalid WBS node');
    }

    // Verify calendar belongs to project
    const calendar = await prisma.calendar.findFirst({
      where: { id: data.calendarId, projectId: data.projectId },
    });
    if (!calendar) {
      return fastify.httpErrors.badRequest('Invalid calendar');
    }

    // Check code uniqueness
    const existing = await prisma.activity.findFirst({
      where: { projectId: data.projectId, code: data.code },
    });
    if (existing) {
      return fastify.httpErrors.conflict('Activity code already exists in this project');
    }

    const activity = await prisma.activity.create({
      data: {
        ...data,
        projectId: data.projectId,
        wbsId: data.wbsId,
        calendarId: data.calendarId,
        remainingDuration: data.originalDuration,
        atCompleteDuration: data.originalDuration,
        constraintDate: data.constraintDate ? new Date(data.constraintDate) : null,
        plannedStart: data.plannedStart ? new Date(data.plannedStart) : null,
        plannedFinish: data.plannedFinish ? new Date(data.plannedFinish) : null,
        createdBy: request.user!.id,
        updatedBy: request.user!.id,
      },
      include: { wbs: true, calendar: true },
    });

    return { activity };
  });

  // Update activity
  fastify.patch('/:id', async (request: AuthenticatedRequest) => {
    const { id } = activityParamsSchema.parse(request.params);
    const data = updateActivitySchema.parse(request.body);

    const activity = await prisma.activity.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
    });

    if (!activity) {
      return fastify.httpErrors.notFound('Activity not found');
    }

    // Check permissions
    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: activity.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    // Verify WBS if changing
    if (data.wbsId) {
      const wbs = await prisma.wBSNode.findFirst({
        where: { id: data.wbsId, projectId: activity.projectId },
      });
      if (!wbs) {
        return fastify.httpErrors.badRequest('Invalid WBS node');
      }
    }

    // Verify calendar if changing
    if (data.calendarId) {
      const calendar = await prisma.calendar.findFirst({
        where: { id: data.calendarId, projectId: activity.projectId },
      });
      if (!calendar) {
        return fastify.httpErrors.badRequest('Invalid calendar');
      }
    }

    // Check code uniqueness if changing
    if (data.code && data.code !== activity.code) {
      const existing = await prisma.activity.findFirst({
        where: { projectId: activity.projectId, code: data.code, NOT: { id } },
      });
      if (existing) {
        return fastify.httpErrors.conflict('Activity code already exists in this project');
      }
    }

    const updateData: any = { ...data, updatedBy: request.user!.id };
    
    // Handle date fields
    ['constraintDate', 'plannedStart', 'plannedFinish', 'targetStart', 'targetFinish', 'actualStart', 'actualFinish']
      .forEach(field => {
        if (data[field as keyof typeof data] !== undefined) {
          updateData[field] = data[field as keyof typeof data] ? new Date(data[field as keyof typeof data]!) : null;
        }
      });

    // Auto-update status based on percent complete
    if (data.percentComplete !== undefined) {
      if (data.percentComplete === 0) updateData.status = 'NOT_STARTED';
      else if (data.percentComplete === 100) updateData.status = 'COMPLETED';
      else if (data.percentComplete > 0) updateData.status = 'IN_PROGRESS';
    }

    // If marking complete, set actual finish
    if (data.status === 'COMPLETED' && !activity.actualFinish) {
      updateData.actualFinish = new Date();
    }

    // If starting, set actual start
    if (data.status === 'IN_PROGRESS' && !activity.actualStart) {
      updateData.actualStart = new Date();
    }

    const updated = await prisma.activity.update({
      where: { id },
      data: updateData,
      include: { wbs: true, calendar: true },
    });

    return { activity: updated };
  });

  // Bulk update activities
  fastify.patch('/bulk', async (request: AuthenticatedRequest) => {
    const data = bulkUpdateSchema.parse(request.body);

    // Verify all activities belong to same project and user has access
    const activities = await prisma.activity.findMany({
      where: { id: { in: data.activityIds } },
      select: { id: true, projectId: true },
    });

    if (activities.length !== data.activityIds.length) {
      return fastify.httpErrors.notFound('One or more activities not found');
    }

    const projectId = activities[0].projectId;
    if (!activities.every(a => a.projectId === projectId)) {
      return fastify.httpErrors.badRequest('All activities must belong to the same project');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    const updateData: any = { ...data.updates, updatedBy: request.user!.id };
    ['constraintDate', 'plannedStart', 'plannedFinish', 'targetStart', 'targetFinish', 'actualStart', 'actualFinish']
      .forEach(field => {
        if (updateData[field] !== undefined) {
          updateData[field] = updateData[field] ? new Date(updateData[field]) : null;
        }
      });

    await prisma.activity.updateMany({
      where: { id: { in: data.activityIds } },
      data: updateData,
    });

    return { success: true, updatedCount: data.activityIds.length };
  });

  // Delete activity
  fastify.delete('/:id', async (request: AuthenticatedRequest) => {
    const { id } = activityParamsSchema.parse(request.params);

    const activity = await prisma.activity.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
    });

    if (!activity) {
      return fastify.httpErrors.notFound('Activity not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: activity.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    // Check if activity has dependencies
    const depCount = await prisma.activityDependency.count({
      where: { OR: [{ predecessorId: id }, { successorId: id }] },
    });

    if (depCount > 0) {
      return fastify.httpErrors.badRequest('Cannot delete activity with dependencies. Remove dependencies first.');
    }

    await prisma.activity.delete({ where: { id } });

    return { success: true };
  });

  // Reorder activities (update sortOrder)
  fastify.post('/reorder', async (request: AuthenticatedRequest) => {
    const schema = z.object({
      projectId: z.string().cuid(),
      activityOrders: z.array(z.object({
        id: z.string().cuid(),
        sortOrder: z.number(),
        wbsId: z.string().cuid().optional(),
      })).min(1),
    });
    const data = schema.parse(request.body);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: data.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    await prisma.$transaction(
      data.activityOrders.map(({ id, sortOrder, wbsId }) =>
        prisma.activity.update({
          where: { id, projectId: data.projectId },
          data: { sortOrder, wbsId: wbsId ?? undefined, updatedBy: request.user!.id },
        })
      )
    );

    return { success: true };
  });

  // Update progress (percent complete)
  fastify.post('/:id/progress', async (request: AuthenticatedRequest) => {
    const { id } = activityParamsSchema.parse(request.params);
    const schema = z.object({
      percentComplete: z.number().min(0).max(100),
      actualStart: z.string().datetime().optional(),
      actualFinish: z.string().datetime().optional(),
      remainingDuration: z.number().nonnegative().optional(),
    });
    const data = schema.parse(request.body);

    const activity = await prisma.activity.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
    });

    if (!activity) {
      return fastify.httpErrors.notFound('Activity not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: activity.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    const updateData: any = {
      percentComplete: data.percentComplete,
      updatedBy: request.user!.id,
    };

    if (data.actualStart) updateData.actualStart = new Date(data.actualStart);
    if (data.actualFinish) updateData.actualFinish = new Date(data.actualFinish);
    if (data.remainingDuration !== undefined) updateData.remainingDuration = data.remainingDuration;

    // Auto-update status
    if (data.percentComplete === 0) updateData.status = 'NOT_STARTED';
    else if (data.percentComplete === 100) updateData.status = 'COMPLETED';
    else updateData.status = 'IN_PROGRESS';

    // Set actual dates if not provided
    if (data.percentComplete > 0 && !activity.actualStart) {
      updateData.actualStart = data.actualStart ? new Date(data.actualStart) : new Date();
    }
    if (data.percentComplete === 100 && !activity.actualFinish) {
      updateData.actualFinish = data.actualFinish ? new Date(data.actualFinish) : new Date();
    }

    const updated = await prisma.activity.update({
      where: { id },
      data: updateData,
    });

    return { activity: updated };
  });
}