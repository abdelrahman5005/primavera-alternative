/**
 * Primavera Alternative - API Server
 * Fastify-based REST API with WebSocket support for real-time collaboration
 */

import Fastify from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import { PrismaClient } from '@prisma/client';
import { scheduleProject } from '@primavera/scheduling';
import type {
  Project,
  Activity,
  Calendar,
  ActivityDependency,
  ProjectId,
  ScheduleResult,
} from '@primavera/shared';
import { ProjectSchema, ActivitySchema, DependencySchema } from '@primavera/shared';

import { projectRoutes } from './routes/projects.js';
import { activityRoutes } from './routes/activities.js';
import { wbsRoutes } from './routes/wbs.js';
import { calendarRoutes } from './routes/calendars.js';
import { resourceRoutes } from './routes/resources.js';
import { baselineRoutes } from './routes/baselines.js';
import { scheduleRoutes } from './routes/schedule.js';
import { importExportRoutes } from './routes/import-export.js';
import { authRoutes } from './routes/auth.js';
import { registerWebSocketHandlers } from './websockets/index.js';
import { errorHandler } from './middleware/error-handler.js';
import { authMiddleware } from './middleware/auth.js';

export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});

const app = Fastify({
  logger: {
    level: process.env.NODE_ENV === 'development' ? 'debug' : 'info',
    transport: process.env.NODE_ENV === 'development' ? {
      target: 'pino-pretty',
      options: { colorize: true },
    } : undefined,
  },
  ajv: {
    customOptions: {
      coerceTypes: 'array',
      removeAdditional: 'all',
    },
  },
});

// Register plugins
await app.register(cors, {
  origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:5173', 'http://localhost:1420'],
  credentials: true,
});

await app.register(websocket);

// Global error handler
app.setErrorHandler(errorHandler);

// Health check
app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));

// API version prefix
await app.register(async function (fastify) {
  // Auth routes (public)
  fastify.register(authRoutes, { prefix: '/auth' });

  // Protected routes
  fastify.addHook('preHandler', authMiddleware);
  
  fastify.register(projectRoutes, { prefix: '/projects' });
  fastify.register(activityRoutes, { prefix: '/activities' });
  fastify.register(wbsRoutes, { prefix: '/wbs' });
  fastify.register(calendarRoutes, { prefix: '/calendars' });
  fastify.register(resourceRoutes, { prefix: '/resources' });
  fastify.register(baselineRoutes, { prefix: '/baselines' });
  fastify.register(scheduleRoutes, { prefix: '/schedule' });
  fastify.register(importExportRoutes, { prefix: '/import-export' });
});

// WebSocket for real-time updates
app.register(async function (fastify) {
  fastify.register(registerWebSocketHandlers);
});

// Scheduling service
export class SchedulingService {
  static async scheduleProject(projectId: string): Promise<ScheduleResult> {
    // Fetch all data needed for scheduling
    const [project, activities, calendars, dependencies] = await Promise.all([
      prisma.project.findUniqueOrThrow({ where: { id: projectId } }),
      prisma.activity.findMany({ where: { projectId } }),
      prisma.calendar.findMany({ where: { projectId } }),
      prisma.activityDependency.findMany({ where: { projectId } }),
    ]);

    // Convert Prisma objects to domain types
    const domainActivities = activities.map(a => this.mapActivity(a));
    const domainCalendars = calendars.map(c => this.mapCalendar(c));
    const domainDependencies = dependencies.map(d => this.mapDependency(d));

    // Run CPM scheduling
    const result = scheduleProject(
      project.id as ProjectId,
      project.dataDate,
      domainActivities,
      domainCalendars,
      domainDependencies
    );

    // Persist calculated dates
    await this.persistScheduleResult(projectId, result);

    return result;
  }

  private static mapActivity(a: any): Activity {
    return {
      id: a.id as any,
      projectId: a.projectId as any,
      wbsId: a.wbsId as any,
      code: a.code,
      name: a.name,
      description: a.description ?? undefined,
      type: a.type,
      status: a.status,
      earlyStart: a.earlyStart ?? undefined,
      earlyFinish: a.earlyFinish ?? undefined,
      lateStart: a.lateStart ?? undefined,
      lateFinish: a.lateFinish ?? undefined,
      actualStart: a.actualStart ?? undefined,
      actualFinish: a.actualFinish ?? undefined,
      remainingStart: a.remainingStart ?? undefined,
      remainingFinish: a.remainingFinish ?? undefined,
      plannedStart: a.plannedStart ?? undefined,
      plannedFinish: a.plannedFinish ?? undefined,
      targetStart: a.targetStart ?? undefined,
      targetFinish: a.targetFinish ?? undefined,
      originalDuration: a.originalDuration,
      remainingDuration: a.remainingDuration,
      atCompleteDuration: a.atCompleteDuration,
      percentComplete: a.percentComplete,
      calendarId: a.calendarId as any,
      constraintType: a.constraintType,
      constraintDate: a.constraintDate ?? undefined,
      predecessors: [],
      successors: [],
      resources: [],
      expenses: [],
      totalFloat: a.totalFloat,
      freeFloat: a.freeFloat,
      isCritical: a.isCritical,
      drivingPredecessorId: a.drivingPredecessorId as any,
      sortOrder: a.sortOrder,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
      createdBy: a.createdBy,
      updatedBy: a.updatedBy,
    };
  }

  private static mapCalendar(c: any): Calendar {
    return {
      id: c.id as any,
      projectId: c.projectId as any,
      name: c.name,
      description: c.description ?? undefined,
      workWeek: c.workWeek as any,
      exceptions: c.exceptions as any,
      isDefault: c.isDefault,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    };
  }

  private static mapDependency(d: any): ActivityDependency {
    return {
      id: d.id as any,
      projectId: d.projectId as any,
      predecessorId: d.predecessorId as any,
      successorId: d.successorId as any,
      type: d.type,
      lag: d.lag,
      lagCalendarId: d.lagCalendarId as any,
      isDriving: d.isDriving,
      createdAt: d.createdAt,
    };
  }

  private static async persistScheduleResult(projectId: string, result: ScheduleResult): Promise<void> {
    const updates = Array.from(result.activities.entries()).map(([activityId, data]) => 
      prisma.activity.update({
        where: { id: activityId },
        data: {
          earlyStart: data.earlyStart,
          earlyFinish: data.earlyFinish,
          lateStart: data.lateStart,
          lateFinish: data.lateFinish,
          totalFloat: data.totalFloat,
          freeFloat: data.freeFloat,
          isCritical: data.isCritical,
          drivingPredecessorId: data.drivingPredecessorId,
          updatedAt: new Date(),
        },
      })
    );

    await prisma.$transaction(updates);
  }
}

// Graceful shutdown
const shutdown = async () => {
  app.log.info('Shutting down...');
  await prisma.$disconnect();
  await app.close();
  process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// Start server
const start = async () => {
  try {
    const port = parseInt(process.env.PORT || '3001', 10);
    const host = process.env.HOST || '0.0.0.0';
    await app.listen({ port, host });
    app.log.info(`🚀 API server running on http://${host}:${port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();