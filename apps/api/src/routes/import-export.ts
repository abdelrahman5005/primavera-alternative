import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../index.js';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/auth.js';

const projectParamsSchema = z.object({
  projectId: z.string().cuid(),
});

const exportOptionsSchema = z.object({
  format: z.enum(['json', 'xer', 'xml', 'csv']).default('json'),
  includeBaselines: z.boolean().default(false),
  includeResources: z.boolean().default(true),
  includeCalendars: z.boolean().default(true),
  includeWBS: z.boolean().default(true),
  activityFilter: z.object({
    wbsIds: z.array(z.string().cuid()).optional(),
    statuses: z.array(z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'SUSPENDED'])).optional(),
    dateRange: z.object({
      start: z.string().datetime(),
      end: z.string().datetime(),
    }).optional(),
  }).optional(),
});

const importOptionsSchema = z.object({
  format: z.enum(['json', 'xer', 'xml', 'csv']),
  projectId: z.string().cuid().optional(), // If not provided, create new project
  mergeStrategy: z.enum(['replace', 'merge', 'append']).default('replace'),
  updateExisting: z.boolean().default(false),
});

export async function importExportRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authMiddleware);

  // Export project
  fastify.post('/project/:projectId/export', async (request: AuthenticatedRequest) => {
    const { projectId } = projectParamsSchema.parse(request.params);
    const options = exportOptionsSchema.parse(request.body);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: request.user!.id } },
    });
    if (!membership) {
      return fastify.httpErrors.forbidden('No access to project');
    }

    // Fetch all project data
    const [
      project,
      calendars,
      wbsNodes,
      activities,
      dependencies,
      resources,
      roles,
      assignments,
      expenses,
      baselines,
    ] = await Promise.all([
      prisma.project.findUnique({ where: { id: projectId } }),
      prisma.calendar.findMany({ where: { projectId }, include: { exceptions: true } }),
      prisma.wBSNode.findMany({ where: { projectId }, orderBy: [{ level: 'asc' }, { sortOrder: 'asc' }] }),
      prisma.activity.findMany({ where: { projectId } }),
      prisma.activityDependency.findMany({ where: { projectId } }),
      options.includeResources ? prisma.resource.findMany({ where: { projectId } }) : Promise.resolve([]),
      options.includeResources ? prisma.role.findMany({ where: { projectId } }) : Promise.resolve([]),
      options.includeResources ? prisma.activityResource.findMany({ where: { activity: { projectId } } }) : Promise.resolve([]),
      options.includeResources ? prisma.activityExpense.findMany({ where: { projectId } }) : Promise.resolve([]),
      options.includeBaselines ? prisma.baseline.findMany({ 
        where: { projectId }, 
        include: { activities: true } 
      }) : Promise.resolve([]),
    ]);

    if (!project) {
      return fastify.httpErrors.notFound('Project not found');
    }

    const exportData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      exportedBy: request.user!.id,
      project: {
        ...project,
        startDate: project.startDate.toISOString(),
        finishDate: project.finishDate.toISOString(),
        actualStartDate: project.actualStartDate?.toISOString() ?? null,
        actualFinishDate: project.actualFinishDate?.toISOString() ?? null,
        dataDate: project.dataDate.toISOString(),
        createdAt: project.createdAt.toISOString(),
        updatedAt: project.updatedAt.toISOString(),
      },
      calendars: calendars.map(c => ({
        ...c,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
        exceptions: c.exceptions.map(e => ({
          ...e,
          startDate: e.startDate.toISOString(),
          endDate: e.endDate.toISOString(),
        })),
      })),
      wbs: wbsNodes.map(w => ({
        ...w,
        createdAt: w.createdAt.toISOString(),
        updatedAt: w.updatedAt.toISOString(),
      })),
      activities: activities.map(a => ({
        ...a,
        earlyStart: a.earlyStart?.toISOString() ?? null,
        earlyFinish: a.earlyFinish?.toISOString() ?? null,
        lateStart: a.lateStart?.toISOString() ?? null,
        lateFinish: a.lateFinish?.toISOString() ?? null,
        actualStart: a.actualStart?.toISOString() ?? null,
        actualFinish: a.actualFinish?.toISOString() ?? null,
        remainingStart: a.remainingStart?.toISOString() ?? null,
        remainingFinish: a.remainingFinish?.toISOString() ?? null,
        plannedStart: a.plannedStart?.toISOString() ?? null,
        plannedFinish: a.plannedFinish?.toISOString() ?? null,
        targetStart: a.targetStart?.toISOString() ?? null,
        targetFinish: a.targetFinish?.toISOString() ?? null,
        constraintDate: a.constraintDate?.toISOString() ?? null,
        createdAt: a.createdAt.toISOString(),
        updatedAt: a.updatedAt.toISOString(),
      })),
      dependencies: dependencies.map(d => ({
        ...d,
        createdAt: d.createdAt.toISOString(),
      })),
      resources: resources.map(r => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
      roles: roles.map(r => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
      assignments: assignments.map(a => ({
        ...a,
        startDate: a.startDate?.toISOString() ?? null,
        finishDate: a.finishDate?.toISOString() ?? null,
      })),
      expenses: expenses.map(e => ({
        ...e,
        plannedDate: e.plannedDate?.toISOString() ?? null,
        actualDate: e.actualDate?.toISOString() ?? null,
        createdAt: e.createdAt.toISOString(),
        updatedAt: e.updatedAt.toISOString(),
      })),
      baselines: baselines.map(b => ({
        ...b,
        createdAt: b.createdAt.toISOString(),
        activities: b.activities.map(ba => ({
          ...ba,
          earlyStart: ba.earlyStart.toISOString(),
          earlyFinish: ba.earlyFinish.toISOString(),
          lateStart: ba.lateStart.toISOString(),
          lateFinish: ba.lateFinish.toISOString(),
          plannedStart: ba.plannedStart.toISOString(),
          plannedFinish: ba.plannedFinish.toISOString(),
          createdAt: ba.createdAt.toISOString(),
        })),
      })),
    };

    if (options.format === 'json') {
      return reply
        .header('Content-Type', 'application/json')
        .header('Content-Disposition', `attachment; filename="${project.code}_export.json"`)
        .send(exportData);
    }

    // For other formats, return JSON for now with note
    return { 
      message: `Export format ${options.format} not fully implemented yet. Returning JSON.`,
      data: exportData,
    };
  });

  // Import project
  fastify.post('/import', async (request: AuthenticatedRequest) => {
    const options = importOptionsSchema.parse(request.body);
    
    // In a real implementation, this would parse the uploaded file
    // For now, accept JSON in request body
    const importData = request.body as any;
    
    if (!importData || !importData.project) {
      return fastify.httpErrors.badRequest('Invalid import data');
    }

    // Check permissions for target project
    let targetProjectId = options.projectId;
    
    if (targetProjectId) {
      const membership = await prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId: targetProjectId, userId: request.user!.id } },
      });
      if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
        return fastify.httpErrors.forbidden('Insufficient permissions for target project');
      }
    } else {
      // Create new project
      const newProject = await prisma.project.create({
        data: {
          code: importData.project.code + '_imported',
          name: importData.project.name + ' (Imported)',
          description: importData.project.description,
          startDate: new Date(importData.project.startDate),
          finishDate: new Date(importData.project.finishDate),
          currency: importData.project.currency,
          ownerId: request.user!.id,
          defaultCalendarId: '', // Will be set after calendar creation
          dataDate: new Date(importData.project.dataDate),
          createdBy: request.user!.id,
          updatedBy: request.user!.id,
        },
      });
      targetProjectId = newProject.id;
    }

    // Import calendars first
    const calendarIdMap = new Map<string, string>();
    for (const cal of importData.calendars || []) {
      const newCal = await prisma.calendar.create({
        data: {
          projectId: targetProjectId,
          name: cal.name,
          description: cal.description,
          isDefault: cal.isDefault,
          workWeek: cal.workWeek,
          exceptions: cal.exceptions.map((e: any) => ({
            ...e,
            startDate: new Date(e.startDate),
            endDate: new Date(e.endDate),
          })),
        },
      });
      calendarIdMap.set(cal.id, newCal.id);
      
      // If this was the default calendar, update project
      if (cal.isDefault) {
        await prisma.project.update({
          where: { id: targetProjectId },
          data: { defaultCalendarId: newCal.id },
        });
      }
    }

    // Import WBS
    const wbsIdMap = new Map<string, string>();
    for (const wbs of importData.wbs || []) {
      const newWbs = await prisma.wBSNode.create({
        data: {
          projectId: targetProjectId,
          parentId: wbs.parentId ? wbsIdMap.get(wbs.parentId) : null,
          code: wbs.code,
          name: wbs.name,
          description: wbs.description,
          level: wbs.level,
          sortOrder: wbs.sortOrder,
          isSummary: wbs.isSummary,
          earnedValueMethod: wbs.earnedValueMethod,
          createdBy: request.user!.id,
          updatedBy: request.user!.id,
        },
      });
      wbsIdMap.set(wbs.id, newWbs.id);
    }

    // Import activities
    const activityIdMap = new Map<string, string>();
    for (const act of importData.activities || []) {
      const newAct = await prisma.activity.create({
        data: {
          projectId: targetProjectId,
          wbsId: wbsIdMap.get(act.wbsId)!,
          code: act.code,
          name: act.name,
          description: act.description,
          type: act.type,
          status: act.status,
          originalDuration: act.originalDuration,
          remainingDuration: act.remainingDuration,
          atCompleteDuration: act.atCompleteDuration,
          percentComplete: act.percentComplete,
          calendarId: calendarIdMap.get(act.calendarId)!,
          constraintType: act.constraintType,
          constraintDate: act.constraintDate ? new Date(act.constraintDate) : null,
          plannedStart: act.plannedStart ? new Date(act.plannedStart) : null,
          plannedFinish: act.plannedFinish ? new Date(act.plannedFinish) : null,
          targetStart: act.targetStart ? new Date(act.targetStart) : null,
          targetFinish: act.targetFinish ? new Date(act.targetFinish) : null,
          actualStart: act.actualStart ? new Date(act.actualStart) : null,
          actualFinish: act.actualFinish ? new Date(act.actualFinish) : null,
          sortOrder: act.sortOrder,
          createdBy: request.user!.id,
          updatedBy: request.user!.id,
        },
      });
      activityIdMap.set(act.id, newAct.id);
    }

    // Import dependencies
    for (const dep of importData.dependencies || []) {
      const predId = activityIdMap.get(dep.predecessorId);
      const succId = activityIdMap.get(dep.successorId);
      const lagCalId = dep.lagCalendarId ? calendarIdMap.get(dep.lagCalendarId) : null;
      
      if (predId && succId) {
        await prisma.activityDependency.create({
          data: {
            projectId: targetProjectId,
            predecessorId: predId,
            successorId: succId,
            type: dep.type,
            lag: dep.lag,
            lagCalendarId: lagCalId,
            isDriving: dep.isDriving,
          },
        });
      }
    }

    // Import resources and roles if included
    if (options.includeResources) {
      const roleIdMap = new Map<string, string>();
      for (const role of importData.roles || []) {
        const newRole = await prisma.role.create({
          data: {
            projectId: targetProjectId,
            code: role.code,
            name: role.name,
            standardRate: role.standardRate,
            overtimeRate: role.overtimeRate,
            color: role.color,
          },
        });
        roleIdMap.set(role.id, newRole.id);
      }

      const resourceIdMap = new Map<string, string>();
      for (const res of importData.resources || []) {
        const newRes = await prisma.resource.create({
          data: {
            projectId: targetProjectId,
            code: res.code,
            name: res.name,
            type: res.type,
            roleId: res.roleId ? roleIdMap.get(res.roleId) : null,
            unitOfMeasure: res.unitOfMeasure,
            maxUnitsPerTime: res.maxUnitsPerTime,
            standardRate: res.standardRate,
            overtimeRate: res.overtimeRate,
            calendars: res.calendars.map((c: string) => calendarIdMap.get(c)!).filter(Boolean),
            isActive: res.isActive,
          },
        });
        resourceIdMap.set(res.id, newRes.id);
      }

      // Import assignments
      for (const assign of importData.assignments || []) {
        const actId = activityIdMap.get(assign.activityId);
        const resId = resourceIdMap.get(assign.resourceId);
        const roleId = assign.roleId ? roleIdMap.get(assign.roleId) : null;
        
        if (actId && resId) {
          await prisma.activityResource.create({
            data: {
              activityId: actId,
              resourceId: resId,
              roleId,
              plannedUnits: assign.plannedUnits,
              plannedUnitsPerTime: assign.plannedUnitsPerTime,
              actualUnits: assign.actualUnits,
              remainingUnits: assign.remainingUnits,
              atCompleteUnits: assign.atCompleteUnits,
              costPerUnit: assign.costPerUnit,
              plannedCost: assign.plannedCost,
              actualCost: assign.actualCost,
              remainingCost: assign.remainingCost,
              atCompleteCost: assign.atCompleteCost,
              startDate: assign.startDate ? new Date(assign.startDate) : null,
              finishDate: assign.finishDate ? new Date(assign.finishDate) : null,
              isPrimary: assign.isPrimary,
              timeDistributedData: assign.timeDistributedData,
            },
          });
        }
      }
    }

    // Run scheduling on imported project
    const { SchedulingService } = await import('../index.js');
    await SchedulingService.scheduleProject(targetProjectId);

    return { 
      success: true, 
      projectId: targetProjectId,
      message: 'Import completed successfully',
    };
  });

  // Get import/export templates
  fastify.get('/templates', async () => {
    return {
      templates: [
        {
          name: 'Full Project Export',
          format: 'json',
          description: 'Complete project with all data',
        },
        {
          name: 'Activities Only (CSV)',
          format: 'csv',
          description: 'Activity list for spreadsheet editing',
        },
        {
          name: 'Resource Assignments (CSV)',
          format: 'csv',
          description: 'Resource loading data',
        },
      ],
    };
  });
}