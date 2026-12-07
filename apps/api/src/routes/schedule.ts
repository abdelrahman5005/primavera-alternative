import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../index.js';
import { SchedulingService } from '../index.js';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/auth.js';

const projectParamsSchema = z.object({
  projectId: z.string().cuid(),
});

const scheduleOptionsSchema = z.object({
  dataDate: z.string().datetime().optional(),
  recalculateAll: z.boolean().default(true),
});

export async function scheduleRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authMiddleware);

  // Run scheduling for project
  fastify.post('/project/:projectId', async (request: AuthenticatedRequest) => {
    const { projectId } = projectParamsSchema.parse(request.params);
    const options = scheduleOptionsSchema.parse(request.body);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    try {
      // Update data date if provided
      if (options.dataDate) {
        await prisma.project.update({
          where: { id: projectId },
          data: { dataDate: new Date(options.dataDate) },
        });
      }

      const result = await SchedulingService.scheduleProject(projectId);

      return { 
        result: {
          projectId: result.projectId,
          dataDate: result.dataDate,
          calculatedAt: result.calculatedAt,
          projectEarlyStart: result.projectEarlyStart,
          projectEarlyFinish: result.projectEarlyFinish,
          projectLateStart: result.projectLateStart,
          projectLateFinish: result.projectLateFinish,
          projectTotalFloat: result.projectTotalFloat,
          criticalPath: result.criticalPath,
          warnings: result.warnings,
          errors: result.errors,
          activitiesCount: result.activities.size,
        },
        // Include activity schedule data
        activities: Array.from(result.activities.entries()).map(([id, data]) => ({
          activityId: id,
          ...data,
        })),
      };
    } catch (error) {
      request.log.error(error, 'Scheduling failed');
      return fastify.httpErrors.internalServerError('Scheduling failed');
    }
  });

  // Get current schedule data (without recalculating)
  fastify.get('/project/:projectId', async (request: AuthenticatedRequest) => {
    const { projectId } = projectParamsSchema.parse(request.params);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: request.user!.id } },
    });
    if (!membership) {
      return fastify.httpErrors.forbidden('No access to project');
    }

    const activities = await prisma.activity.findMany({
      where: { projectId },
      select: {
        id: true,
        code: true,
        name: true,
        earlyStart: true,
        earlyFinish: true,
        lateStart: true,
        lateFinish: true,
        totalFloat: true,
        freeFloat: true,
        isCritical: true,
        drivingPredecessorId: true,
        status: true,
        percentComplete: true,
        remainingDuration: true,
        actualStart: true,
        actualFinish: true,
      },
      orderBy: { sortOrder: 'asc' },
    });

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { dataDate: true, startDate: true, finishDate: true },
    });

    return { 
      project,
      activities: activities.map(a => ({
        activityId: a.id,
        code: a.code,
        name: a.name,
        earlyStart: a.earlyStart,
        earlyFinish: a.earlyFinish,
        lateStart: a.lateStart,
        lateFinish: a.lateFinish,
        totalFloat: a.totalFloat,
        freeFloat: a.freeFloat,
        isCritical: a.isCritical,
        drivingPredecessorId: a.drivingPredecessorId,
        status: a.status,
        percentComplete: a.percentComplete,
        remainingDuration: a.remainingDuration,
        actualStart: a.actualStart,
        actualFinish: a.actualFinish,
      })),
    };
  });

  // Get critical path
  fastify.get('/project/:projectId/critical-path', async (request: AuthenticatedRequest) => {
    const { projectId } = projectParamsSchema.parse(request.params);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: request.user!.id } },
    });
    if (!membership) {
      return fastify.httpErrors.forbidden('No access to project');
    }

    const activities = await prisma.activity.findMany({
      where: { projectId, isCritical: true },
      select: {
        id: true,
        code: true,
        name: true,
        earlyStart: true,
        earlyFinish: true,
        totalFloat: true,
        drivingPredecessorId: true,
        remainingDuration: true,
        percentComplete: true,
      },
      orderBy: { earlyStart: 'asc' },
    });

    return { criticalPath: activities };
  });

  // Get driving path for an activity
  fastify.get('/activity/:activityId/driving-path', async (request: AuthenticatedRequest) => {
    const { activityId } = z.object({ activityId: z.string().cuid() }).parse(request.params);

    const activity = await prisma.activity.findFirst({
      where: {
        id: activityId,
        project: { members: { some: { userId: request.user!.id } } },
      },
    });

    if (!activity) {
      return fastify.httpErrors.notFound('Activity not found');
    }

    // Build driving path by following drivingPredecessorId
    const path: any[] = [];
    let currentId: string | null = activity.drivingPredecessorId;

    while (currentId) {
      const pred = await prisma.activity.findUnique({
        where: { id: currentId },
        select: { id: true, code: true, name: true, earlyStart: true, earlyFinish: true, drivingPredecessorId: true },
      });
      if (!pred) break;
      path.unshift(pred);
      currentId = pred.drivingPredecessorId;
    }

    // Add the activity itself
    path.push({
      id: activity.id,
      code: activity.code,
      name: activity.name,
      earlyStart: activity.earlyStart,
      earlyFinish: activity.earlyFinish,
      drivingPredecessorId: activity.drivingPredecessorId,
    });

    return { drivingPath: path };
  });

  // Get schedule log/history
  fastify.get('/project/:projectId/history', async (request: AuthenticatedRequest) => {
    const { projectId } = projectParamsSchema.parse(request.params);
    const { limit = '20' } = request.query as { limit?: string };

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: request.user!.id } },
    });
    if (!membership) {
      return fastify.httpErrors.forbidden('No access to project');
    }

    // This would require a schedule_log table - returning placeholder
    return { 
      history: [],
      message: 'Schedule history tracking not yet implemented. Add a schedule_log table for audit trail.',
    };
  });

  // Validate schedule (check for issues without running full schedule)
  fastify.post('/project/:projectId/validate', async (request: AuthenticatedRequest) => {
    const { projectId } = projectParamsSchema.parse(request.params);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: request.user!.id } },
    });
    if (!membership) {
      return fastify.httpErrors.forbidden('No access to project');
    }

    const warnings: any[] = [];
    const errors: any[] = [];

    // Check for activities without calendar
    const noCalendar = await prisma.activity.count({
      where: { projectId, calendarId: { not: { in: (await prisma.calendar.findMany({ where: { projectId } })).map(c => c.id) } } },
    });
    if (noCalendar > 0) {
      errors.push({ code: 'NO_CALENDAR', message: `${noCalendar} activities have invalid calendar`, count: noCalendar });
    }

    // Check for circular dependencies (would need graph traversal)
    // Check for missing predecessors/successors
    const deps = await prisma.activityDependency.findMany({ where: { projectId } });
    const activityIds = new Set((await prisma.activity.findMany({ where: { projectId }, select: { id: true } })).map(a => a.id));
    
    for (const dep of deps) {
      if (!activityIds.has(dep.predecessorId)) {
        errors.push({ code: 'MISSING_PREDECESSOR', message: `Dependency references missing predecessor ${dep.predecessorId}`, dependencyId: dep.id });
      }
      if (!activityIds.has(dep.successorId)) {
        errors.push({ code: 'MISSING_SUCCESSOR', message: `Dependency references missing successor ${dep.successorId}`, dependencyId: dep.id });
      }
    }

    // Check for activities with constraints but no constraint date
    const constrainedNoDate = await prisma.activity.count({
      where: { 
        projectId, 
        constraintType: { in: ['MUST_START_ON', 'MUST_FINISH_ON', 'START_ON_OR_AFTER', 'START_ON_OR_BEFORE', 'FINISH_ON_OR_AFTER', 'FINISH_ON_OR_BEFORE'] },
        constraintDate: null,
      },
    });
    if (constrainedNoDate > 0) {
      warnings.push({ code: 'CONSTRAINT_NO_DATE', message: `${constrainedNoDate} activities have constraints but no constraint date`, count: constrainedNoDate });
    }

    // Check for activities with zero duration (non-milestones)
    const zeroDuration = await prisma.activity.count({
      where: { projectId, originalDuration: 0, type: { notIn: ['MILESTONE', 'START_MILESTONE', 'FINISH_MILESTONE'] } },
    });
    if (zeroDuration > 0) {
      warnings.push({ code: 'ZERO_DURATION', message: `${zeroDuration} non-milestone activities have zero duration`, count: zeroDuration });
    }

    return { valid: errors.length === 0, warnings, errors };
  });
}