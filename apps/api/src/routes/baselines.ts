import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../index.js';
import { SchedulingService } from '../index.js';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/auth.js';

const baselineParamsSchema = z.object({
  id: z.string().cuid(),
});

const createBaselineSchema = z.object({
  projectId: z.string().cuid(),
  code: z.string().min(1).max(20).regex(/^[A-Z0-9-_]+$/),
  name: z.string().min(1).max(100),
  description: z.string().optional(),
});

const updateBaselineSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional().nullable(),
  isCurrent: z.boolean().optional(),
});

export async function baselineRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authMiddleware);

  // List baselines for project
  fastify.get('/project/:projectId', async (request: AuthenticatedRequest) => {
    const { projectId } = z.object({ projectId: z.string().cuid() }).parse(request.params);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: request.user!.id } },
    });
    if (!membership) {
      return fastify.httpErrors.forbidden('No access to project');
    }

    const baselines = await prisma.baseline.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
      include: {
        createdByUser: { select: { id: true, name: true, email: true } },
        _count: { select: { activities: true } },
      },
    });

    return { baselines };
  });

  // Get single baseline with activity data
  fastify.get('/:id', async (request: AuthenticatedRequest) => {
    const { id } = baselineParamsSchema.parse(request.params);

    const baseline = await prisma.baseline.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
      include: {
        createdByUser: { select: { id: true, name: true, email: true } },
        activities: {
          include: {
            activity: { select: { id: true, code: true, name: true } },
          },
        },
      },
    });

    if (!baseline) {
      return fastify.httpErrors.notFound('Baseline not found');
    }

    return { baseline };
  });

  // Create baseline (capture current schedule)
  fastify.post('/', async (request: AuthenticatedRequest) => {
    const data = createBaselineSchema.parse(request.body);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: data.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    // Check code uniqueness
    const existing = await prisma.baseline.findFirst({
      where: { projectId: data.projectId, code: data.code },
    });
    if (existing) {
      return fastify.httpErrors.conflict('Baseline code already exists');
    }

    // Get current schedule data
    const activities = await prisma.activity.findMany({
      where: { projectId: data.projectId },
      select: {
        id: true,
        earlyStart: true,
        earlyFinish: true,
        lateStart: true,
        lateFinish: true,
        plannedStart: true,
        plannedFinish: true,
        originalDuration: true,
        totalFloat: true,
        isCritical: true,
      },
    });

    // Calculate planned cost and units from assignments
    const activityIds = activities.map(a => a.id);
    const assignments = await prisma.activityResource.findMany({
      where: { activityId: { in: activityIds } },
      select: { activityId: true, plannedCost: true, plannedUnits: true },
    });

    const costMap = new Map(assignments.map(a => [a.activityId, a.plannedCost]));
    const unitMap = new Map(assignments.map(a => [a.activityId, a.plannedUnits]));

    // Create baseline with activity data
    const baseline = await prisma.baseline.create({
      data: {
        projectId: data.projectId,
        code: data.code,
        name: data.name,
        description: data.description,
        isCurrent: data.isCurrent ?? false,
        createdBy: request.user!.id,
        activities: {
          create: activities.map(a => ({
            activityId: a.id,
            earlyStart: a.earlyStart!,
            earlyFinish: a.earlyFinish!,
            lateStart: a.lateStart!,
            lateFinish: a.lateFinish!,
            plannedStart: a.plannedStart!,
            plannedFinish: a.plannedFinish!,
            originalDuration: a.originalDuration,
            totalFloat: a.totalFloat,
            isCritical: a.isCritical,
            plannedCost: costMap.get(a.id) ?? 0,
            plannedUnits: unitMap.get(a.id) ?? 0,
          })),
        },
      },
      include: { activities: true },
    });

    // If this is set as current, unset others
    if (baseline.isCurrent) {
      await prisma.baseline.updateMany({
        where: { projectId: data.projectId, isCurrent: true, NOT: { id: baseline.id } },
        data: { isCurrent: false },
      });
    }

    return { baseline };
  });

  // Update baseline
  fastify.patch('/:id', async (request: AuthenticatedRequest) => {
    const { id } = baselineParamsSchema.parse(request.params);
    const data = updateBaselineSchema.parse(request.body);

    const baseline = await prisma.baseline.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
    });

    if (!baseline) {
      return fastify.httpErrors.notFound('Baseline not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: baseline.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    // If setting as current, unset others
    if (data.isCurrent) {
      await prisma.baseline.updateMany({
        where: { projectId: baseline.projectId, isCurrent: true, NOT: { id } },
        data: { isCurrent: false },
      });
    }

    const updated = await prisma.baseline.update({
      where: { id },
      data,
    });

    return { baseline: updated };
  });

  // Delete baseline
  fastify.delete('/:id', async (request: AuthenticatedRequest) => {
    const { id } = baselineParamsSchema.parse(request.params);

    const baseline = await prisma.baseline.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
    });

    if (!baseline) {
      return fastify.httpErrors.notFound('Baseline not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: baseline.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    await prisma.baseline.delete({ where: { id } });

    return { success: true };
  });

  // Compare baseline with current schedule
  fastify.get('/:id/compare', async (request: AuthenticatedRequest) => {
    const { id } = baselineParamsSchema.parse(request.params);

    const baseline = await prisma.baseline.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
      include: {
        activities: {
          include: { activity: { select: { id: true, code: true, name: true } } },
        },
      },
    });

    if (!baseline) {
      return fastify.httpErrors.notFound('Baseline not found');
    }

    // Get current activity data
    const currentActivities = await prisma.activity.findMany({
      where: { projectId: baseline.projectId },
      select: {
        id: true,
        code: true,
        name: true,
        earlyStart: true,
        earlyFinish: true,
        lateStart: true,
        lateFinish: true,
        totalFloat: true,
        isCritical: true,
        originalDuration: true,
        remainingDuration: true,
        percentComplete: true,
      },
    });

    const currentMap = new Map(currentActivities.map(a => [a.id, a]));

    const comparison = baseline.activities.map(ba => {
      const current = currentMap.get(ba.activityId);
      if (!current) return null;

      return {
        activityId: ba.activityId,
        code: ba.activity.code,
        name: ba.activity.name,
        baseline: {
          earlyStart: ba.earlyStart,
          earlyFinish: ba.earlyFinish,
          totalFloat: ba.totalFloat,
          isCritical: ba.isCritical,
          originalDuration: ba.originalDuration,
        },
        current: {
          earlyStart: current.earlyStart,
          earlyFinish: current.earlyFinish,
          totalFloat: current.totalFloat,
          isCritical: current.isCritical,
          originalDuration: current.originalDuration,
          remainingDuration: current.remainingDuration,
          percentComplete: current.percentComplete,
        },
        variance: {
          earlyStart: current.earlyStart && ba.earlyStart 
            ? (current.earlyStart.getTime() - ba.earlyStart.getTime()) / (1000 * 60 * 60) 
            : null,
          earlyFinish: current.earlyFinish && ba.earlyFinish
            ? (current.earlyFinish.getTime() - ba.earlyFinish.getTime()) / (1000 * 60 * 60)
            : null,
          totalFloat: current.totalFloat - ba.totalFloat,
          duration: current.originalDuration - ba.originalDuration,
        },
      };
    }).filter(Boolean);

    return { comparison };
  });
}