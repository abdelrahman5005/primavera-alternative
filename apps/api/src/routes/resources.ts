import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../index.js';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/auth.js';

const resourceParamsSchema = z.object({
  id: z.string().cuid(),
});

const createResourceSchema = z.object({
  projectId: z.string().cuid(),
  code: z.string().min(1).max(20).regex(/^[A-Z0-9-_]+$/),
  name: z.string().min(1).max(200),
  type: z.enum(['LABOR', 'EQUIPMENT', 'MATERIAL', 'NONLABOR']).default('LABOR'),
  roleId: z.string().cuid().optional(),
  unitOfMeasure: z.string().max(20).default('hrs'),
  maxUnitsPerTime: z.number().positive().default(1),
  standardRate: z.number().nonnegative().default(0),
  overtimeRate: z.number().nonnegative().optional(),
  calendars: z.array(z.string().cuid()).default([]),
});

const updateResourceSchema = z.object({
  code: z.string().min(1).max(20).regex(/^[A-Z0-9-_]+$/).optional(),
  name: z.string().min(1).max(200).optional(),
  type: z.enum(['LABOR', 'EQUIPMENT', 'MATERIAL', 'NONLABOR']).optional(),
  roleId: z.string().cuid().optional().nullable(),
  unitOfMeasure: z.string().max(20).optional(),
  maxUnitsPerTime: z.number().positive().optional(),
  standardRate: z.number().nonnegative().optional(),
  overtimeRate: z.number().nonnegative().optional().nullable(),
  calendars: z.array(z.string().cuid()).optional(),
  isActive: z.boolean().optional(),
});

const createRoleSchema = z.object({
  projectId: z.string().cuid(),
  code: z.string().min(1).max(20).regex(/^[A-Z0-9-_]+$/),
  name: z.string().min(1).max(100),
  standardRate: z.number().nonnegative().default(0),
  overtimeRate: z.number().nonnegative().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});

const assignResourceSchema = z.object({
  activityId: z.string().cuid(),
  resourceId: z.string().cuid(),
  roleId: z.string().cuid().optional(),
  plannedUnits: z.number().nonnegative().default(0),
  plannedUnitsPerTime: z.number().nonnegative().default(0),
  costPerUnit: z.number().nonnegative().default(0),
  startDate: z.string().datetime().optional(),
  finishDate: z.string().datetime().optional(),
  isPrimary: z.boolean().default(false),
});

export async function resourceRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authMiddleware);

  // List resources for project
  fastify.get('/project/:projectId', async (request: AuthenticatedRequest) => {
    const { projectId } = z.object({ projectId: z.string().cuid() }).parse(request.params);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: request.user!.id } },
    });
    if (!membership) {
      return fastify.httpErrors.forbidden('No access to project');
    }

    const resources = await prisma.resource.findMany({
      where: { projectId, isActive: true },
      orderBy: { code: 'asc' },
      include: {
        role: true,
        _count: { select: { assignments: true } },
      },
    });

    const roles = await prisma.role.findMany({
      where: { projectId },
      orderBy: { code: 'asc' },
    });

    return { resources, roles };
  });

  // Get single resource
  fastify.get('/:id', async (request: AuthenticatedRequest) => {
    const { id } = resourceParamsSchema.parse(request.params);

    const resource = await prisma.resource.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
      include: {
        role: true,
        assignments: {
          include: { activity: { select: { id: true, code: true, name: true } }, role: true },
        },
      },
    });

    if (!resource) {
      return fastify.httpErrors.notFound('Resource not found');
    }

    return { resource };
  });

  // Create resource
  fastify.post('/', async (request: AuthenticatedRequest) => {
    const data = createResourceSchema.parse(request.body);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: data.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    // Check code uniqueness
    const existing = await prisma.resource.findFirst({
      where: { projectId: data.projectId, code: data.code },
    });
    if (existing) {
      return fastify.httpErrors.conflict('Resource code already exists');
    }

    // Verify role if provided
    if (data.roleId) {
      const role = await prisma.role.findFirst({
        where: { id: data.roleId, projectId: data.projectId },
      });
      if (!role) {
        return fastify.httpErrors.badRequest('Invalid role');
      }
    }

    // Verify calendars
    if (data.calendars.length > 0) {
      const calendars = await prisma.calendar.findMany({
        where: { id: { in: data.calendars }, projectId: data.projectId },
      });
      if (calendars.length !== data.calendars.length) {
        return fastify.httpErrors.badRequest('One or more calendars not found');
      }
    }

    const resource = await prisma.resource.create({
      data: {
        projectId: data.projectId,
        code: data.code,
        name: data.name,
        type: data.type,
        roleId: data.roleId,
        unitOfMeasure: data.unitOfMeasure,
        maxUnitsPerTime: data.maxUnitsPerTime,
        standardRate: data.standardRate,
        overtimeRate: data.overtimeRate,
        calendars: data.calendars,
      },
      include: { role: true },
    });

    return { resource };
  });

  // Update resource
  fastify.patch('/:id', async (request: AuthenticatedRequest) => {
    const { id } = resourceParamsSchema.parse(request.params);
    const data = updateResourceSchema.parse(request.body);

    const resource = await prisma.resource.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
    });

    if (!resource) {
      return fastify.httpErrors.notFound('Resource not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: resource.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    // Check code uniqueness
    if (data.code && data.code !== resource.code) {
      const existing = await prisma.resource.findFirst({
        where: { projectId: resource.projectId, code: data.code, NOT: { id } },
      });
      if (existing) {
        return fastify.httpErrors.conflict('Resource code already exists');
      }
    }

    // Verify role
    if (data.roleId) {
      const role = await prisma.role.findFirst({
        where: { id: data.roleId, projectId: resource.projectId },
      });
      if (!role) {
        return fastify.httpErrors.badRequest('Invalid role');
      }
    }

    // Verify calendars
    if (data.calendars) {
      const calendars = await prisma.calendar.findMany({
        where: { id: { in: data.calendars }, projectId: resource.projectId },
      });
      if (calendars.length !== data.calendars.length) {
        return fastify.httpErrors.badRequest('One or more calendars not found');
      }
    }

    const updated = await prisma.resource.update({
      where: { id },
      data,
      include: { role: true },
    });

    return { resource: updated };
  });

  // Delete resource
  fastify.delete('/:id', async (request: AuthenticatedRequest) => {
    const { id } = resourceParamsSchema.parse(request.params);

    const resource = await prisma.resource.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
      include: { _count: { select: { assignments: true } } },
    });

    if (!resource) {
      return fastify.httpErrors.notFound('Resource not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: resource.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    if (resource._count.assignments > 0) {
      return fastify.httpErrors.badRequest('Cannot delete resource with assignments. Remove assignments first.');
    }

    await prisma.resource.delete({ where: { id } });

    return { success: true };
  });

  // Roles
  fastify.get('/project/:projectId/roles', async (request: AuthenticatedRequest) => {
    const { projectId } = z.object({ projectId: z.string().cuid() }).parse(request.params);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: request.user!.id } },
    });
    if (!membership) {
      return fastify.httpErrors.forbidden('No access to project');
    }

    const roles = await prisma.role.findMany({
      where: { projectId },
      orderBy: { code: 'asc' },
    });

    return { roles };
  });

  fastify.post('/project/:projectId/roles', async (request: AuthenticatedRequest) => {
    const { projectId } = z.object({ projectId: z.string().cuid() }).parse(request.params);
    const data = createRoleSchema.parse(request.body);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    const existing = await prisma.role.findFirst({
      where: { projectId, code: data.code },
    });
    if (existing) {
      return fastify.httpErrors.conflict('Role code already exists');
    }

    const role = await prisma.role.create({
      data: { projectId, ...data },
    });

    return { role };
  });

  fastify.patch('/roles/:roleId', async (request: AuthenticatedRequest) => {
    const { roleId } = z.object({ roleId: z.string().cuid() }).parse(request.params);
    const schema = z.object({
      name: z.string().min(1).max(100).optional(),
      standardRate: z.number().nonnegative().optional(),
      overtimeRate: z.number().nonnegative().optional().nullable(),
      color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().nullable(),
    });
    const data = schema.parse(request.body);

    const role = await prisma.role.findFirst({
      where: {
        id: roleId,
        project: { members: { some: { userId: request.user!.id } } },
      },
    });

    if (!role) {
      return fastify.httpErrors.notFound('Role not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: role.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    const updated = await prisma.role.update({
      where: { id: roleId },
      data,
    });

    return { role: updated };
  });

  fastify.delete('/roles/:roleId', async (request: AuthenticatedRequest) => {
    const { roleId } = z.object({ roleId: z.string().cuid() }).parse(request.params);

    const role = await prisma.role.findFirst({
      where: {
        id: roleId,
        project: { members: { some: { userId: request.user!.id } } },
      },
      include: { _count: { select: { resources: true } } },
    });

    if (!role) {
      return fastify.httpErrors.notFound('Role not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: role.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    if (role._count.resources > 0) {
      return fastify.httpErrors.badRequest('Cannot delete role with assigned resources. Reassign resources first.');
    }

    await prisma.role.delete({ where: { id: roleId } });

    return { success: true };
  });

  // Resource Assignments
  fastify.get('/activity/:activityId/assignments', async (request: AuthenticatedRequest) => {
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

    const assignments = await prisma.activityResource.findMany({
      where: { activityId },
      include: { resource: true, role: true },
    });

    return { assignments };
  });

  fastify.post('/assignments', async (request: AuthenticatedRequest) => {
    const data = assignResourceSchema.parse(request.body);

    const activity = await prisma.activity.findFirst({
      where: {
        id: data.activityId,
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

    const resource = await prisma.resource.findFirst({
      where: { id: data.resourceId, projectId: activity.projectId },
    });
    if (!resource) {
      return fastify.httpErrors.notFound('Resource not found');
    }

    if (data.roleId) {
      const role = await prisma.role.findFirst({
        where: { id: data.roleId, projectId: activity.projectId },
      });
      if (!role) {
        return fastify.httpErrors.badRequest('Invalid role');
      }
    }

    // Check if assignment already exists
    const existing = await prisma.activityResource.findUnique({
      where: { activityId_resourceId: { activityId: data.activityId, resourceId: data.resourceId } },
    });

    if (existing) {
      return fastify.httpErrors.conflict('Resource already assigned to this activity');
    }

    const assignment = await prisma.activityResource.create({
      data: {
        activityId: data.activityId,
        resourceId: data.resourceId,
        roleId: data.roleId,
        plannedUnits: data.plannedUnits,
        plannedUnitsPerTime: data.plannedUnitsPerTime,
        costPerUnit: data.costPerUnit,
        plannedCost: data.plannedUnits * data.costPerUnit,
        startDate: data.startDate ? new Date(data.startDate) : null,
        finishDate: data.finishDate ? new Date(data.finishDate) : null,
        isPrimary: data.isPrimary,
        timeDistributedData: [],
      },
      include: { resource: true, role: true },
    });

    return { assignment };
  });

  fastify.patch('/assignments/:assignmentId', async (request: AuthenticatedRequest) => {
    const { assignmentId } = z.object({ assignmentId: z.string().cuid() }).parse(request.params);
    const schema = z.object({
      plannedUnits: z.number().nonnegative().optional(),
      plannedUnitsPerTime: z.number().nonnegative().optional(),
      actualUnits: z.number().nonnegative().optional(),
      remainingUnits: z.number().nonnegative().optional(),
      costPerUnit: z.number().nonnegative().optional(),
      startDate: z.string().datetime().optional().nullable(),
      finishDate: z.string().datetime().optional().nullable(),
      isPrimary: z.boolean().optional(),
      timeDistributedData: z.array(z.object({
        startDate: z.string().datetime(),
        finishDate: z.string().datetime(),
        value: z.number(),
      })).optional(),
    });
    const data = schema.parse(request.body);

    const assignment = await prisma.activityResource.findFirst({
      where: {
        id: assignmentId,
        activity: { project: { members: { some: { userId: request.user!.id } } } },
      },
    });

    if (!assignment) {
      return fastify.httpErrors.notFound('Assignment not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: assignment.activity.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    const updateData: any = { ...data };
    if (data.startDate) updateData.startDate = new Date(data.startDate);
    if (data.finishDate) updateData.finishDate = new Date(data.finishDate);
    if (data.plannedUnits !== undefined || data.costPerUnit !== undefined) {
      const units = data.plannedUnits ?? assignment.plannedUnits;
      const rate = data.costPerUnit ?? assignment.costPerUnit;
      updateData.plannedCost = units * rate;
    }

    const updated = await prisma.activityResource.update({
      where: { id: assignmentId },
      data: updateData,
      include: { resource: true, role: true },
    });

    return { assignment: updated };
  });

  fastify.delete('/assignments/:assignmentId', async (request: AuthenticatedRequest) => {
    const { assignmentId } = z.object({ assignmentId: z.string().cuid() }).parse(request.params);

    const assignment = await prisma.activityResource.findFirst({
      where: {
        id: assignmentId,
        activity: { project: { members: { some: { userId: request.user!.id } } } },
      },
    });

    if (!assignment) {
      return fastify.httpErrors.notFound('Assignment not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: assignment.activity.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    await prisma.activityResource.delete({ where: { id: assignmentId } });

    return { success: true };
  });
}