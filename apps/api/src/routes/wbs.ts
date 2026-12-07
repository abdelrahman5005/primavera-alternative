import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../index.js';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/auth.js';

const wbsParamsSchema = z.object({
  id: z.string().cuid(),
});

const createWBSSchema = z.object({
  projectId: z.string().cuid(),
  parentId: z.string().cuid().optional(),
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  earnedValueMethod: z.enum(['PERCENT_COMPLETE', 'WEIGHTED_STEPS', 'MILESTONE', 'UNITS_PERCENT']).optional(),
});

const updateWBSSchema = z.object({
  parentId: z.string().cuid().optional().nullable(),
  name: z.string().min(1).max(200).optional(),
  description: z.string().optional().nullable(),
  earnedValueMethod: z.enum(['PERCENT_COMPLETE', 'WEIGHTED_STEPS', 'MILESTONE', 'UNITS_PERCENT']).optional(),
  sortOrder: z.number().optional(),
});

export async function wbsRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authMiddleware);

  // Get WBS tree for project
  fastify.get('/project/:projectId', async (request: AuthenticatedRequest) => {
    const { projectId } = z.object({ projectId: z.string().cuid() }).parse(request.params);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: request.user!.id } },
    });
    if (!membership) {
      return fastify.httpErrors.forbidden('No access to project');
    }

    const nodes = await prisma.wBSNode.findMany({
      where: { projectId },
      orderBy: [{ level: 'asc' }, { sortOrder: 'asc' }, { code: 'asc' }],
      include: {
        children: { select: { id: true } },
        _count: { select: { activities: true } },
      },
    });

    // Build tree structure
    const nodeMap = new Map(nodes.map(n => [n.id, { ...n, children: [] as any[] }]));
    const roots: any[] = [];

    for (const node of nodes) {
      const mapped = nodeMap.get(node.id)!;
      if (node.parentId) {
        const parent = nodeMap.get(node.parentId);
        if (parent) parent.children.push(mapped);
      } else {
        roots.push(mapped);
      }
    }

    return { wbs: roots };
  });

  // Get flat list (for tables)
  fastify.get('/project/:projectId/flat', async (request: AuthenticatedRequest) => {
    const { projectId } = z.object({ projectId: z.string().cuid() }).parse(request.params);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: request.user!.id } },
    });
    if (!membership) {
      return fastify.httpErrors.forbidden('No access to project');
    }

    const nodes = await prisma.wBSNode.findMany({
      where: { projectId },
      orderBy: [{ level: 'asc' }, { sortOrder: 'asc' }, { code: 'asc' }],
      include: {
        _count: { select: { activities: true, children: true } },
      },
    });

    return { wbs: nodes };
  });

  // Get single WBS node
  fastify.get('/:id', async (request: AuthenticatedRequest) => {
    const { id } = wbsParamsSchema.parse(request.params);

    const node = await prisma.wBSNode.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
      include: {
        parent: { select: { id: true, code: true, name: true } },
        children: { orderBy: { sortOrder: 'asc' } },
        activities: { select: { id: true, code: true, name: true, status: true } },
      },
    });

    if (!node) {
      return fastify.httpErrors.notFound('WBS node not found');
    }

    return { wbs: node };
  });

  // Create WBS node
  fastify.post('/', async (request: AuthenticatedRequest) => {
    const data = createWBSSchema.parse(request.body);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: data.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    // Determine level and code
    let level = 1;
    let codePrefix = '';
    let siblingCount = 0;

    if (data.parentId) {
      const parent = await prisma.wBSNode.findUnique({ where: { id: data.parentId } });
      if (!parent || parent.projectId !== data.projectId) {
        return fastify.httpErrors.badRequest('Invalid parent WBS node');
      }
      level = parent.level + 1;
      codePrefix = parent.code + '.';
      siblingCount = await prisma.wBSNode.count({ where: { parentId: data.parentId } });
    } else {
      siblingCount = await prisma.wBSNode.count({ where: { projectId: data.projectId, parentId: null } });
    }

    const code = codePrefix + (siblingCount + 1);

    const node = await prisma.wBSNode.create({
      data: {
        projectId: data.projectId,
        parentId: data.parentId,
        code,
        name: data.name,
        description: data.description,
        level,
        sortOrder: siblingCount,
        earnedValueMethod: data.earnedValueMethod,
        createdBy: request.user!.id,
        updatedBy: request.user!.id,
      },
    });

    // Update parent isSummary if needed
    if (data.parentId) {
      await prisma.wBSNode.update({
        where: { id: data.parentId },
        data: { isSummary: true },
      });
    }

    return { wbs: node };
  });

  // Update WBS node
  fastify.patch('/:id', async (request: AuthenticatedRequest) => {
    const { id } = wbsParamsSchema.parse(request.params);
    const data = updateWBSSchema.parse(request.body);

    const node = await prisma.wBSNode.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
    });

    if (!node) {
      return fastify.httpErrors.notFound('WBS node not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: node.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    // Handle parent change
    if (data.parentId !== undefined) {
      if (data.parentId === id) {
        return fastify.httpErrors.badRequest('Cannot set parent to self');
      }
      if (data.parentId) {
        const newParent = await prisma.wBSNode.findUnique({ where: { id: data.parentId } });
        if (!newParent || newParent.projectId !== node.projectId) {
          return fastify.httpErrors.badRequest('Invalid parent WBS node');
        }
        // Check for circular reference
        let current: any = newParent;
        while (current.parentId) {
          if (current.parentId === id) {
            return fastify.httpErrors.badRequest('Circular reference detected');
          }
          current = await prisma.wBSNode.findUnique({ where: { id: current.parentId } });
        }
      }

      // Update old parent isSummary
      if (node.parentId) {
        const oldParentChildren = await prisma.wBSNode.count({ where: { parentId: node.parentId } });
        if (oldParentChildren <= 1) {
          await prisma.wBSNode.update({
            where: { id: node.parentId },
            data: { isSummary: false },
          });
        }
      }

      // Update new parent isSummary
      if (data.parentId) {
        await prisma.wBSNode.update({
          where: { id: data.parentId },
          data: { isSummary: true },
        });
      }
    }

    const updated = await prisma.wBSNode.update({
      where: { id },
      data: { ...data, updatedBy: request.user!.id },
    });

    return { wbs: updated };
  });

  // Delete WBS node
  fastify.delete('/:id', async (request: AuthenticatedRequest) => {
    const { id } = wbsParamsSchema.parse(request.params);

    const node = await prisma.wBSNode.findFirst({
      where: {
        id,
        project: { members: { some: { userId: request.user!.id } } },
      },
      include: { children: true, activities: true },
    });

    if (!node) {
      return fastify.httpErrors.notFound('WBS node not found');
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: node.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    if (node.children.length > 0) {
      return fastify.httpErrors.badRequest('Cannot delete WBS node with children. Delete children first.');
    }
    if (node.activities.length > 0) {
      return fastify.httpErrors.badRequest('Cannot delete WBS node with activities. Move or delete activities first.');
    }

    const parentId = node.parentId;
    await prisma.wBSNode.delete({ where: { id } });

    // Update parent isSummary
    if (parentId) {
      const remainingChildren = await prisma.wBSNode.count({ where: { parentId } });
      if (remainingChildren === 0) {
        await prisma.wBSNode.update({
          where: { id: parentId },
          data: { isSummary: false },
        });
      }
    }

    return { success: true };
  });

  // Reorder WBS nodes
  fastify.post('/reorder', async (request: AuthenticatedRequest) => {
    const schema = z.object({
      projectId: z.string().cuid(),
      nodes: z.array(z.object({
        id: z.string().cuid(),
        parentId: z.string().cuid().nullable(),
        sortOrder: z.number(),
      })).min(1),
    });
    const data = schema.parse(request.body);

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: data.projectId, userId: request.user!.id } },
    });
    if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
      return fastify.httpErrors.forbidden('Insufficient permissions');
    }

    // Update each node
    await prisma.$transaction(
      data.nodes.map(({ id, parentId, sortOrder }) =>
        prisma.wBSNode.update({
          where: { id, projectId: data.projectId },
          data: { parentId, sortOrder, updatedBy: request.user!.id },
        })
      )
    );

    return { success: true };
  });
}