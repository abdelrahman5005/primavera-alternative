import type { FastifyInstance, FastifyWebsocketHandler } from 'fastify';
import { WebSocketServer } from 'ws';
import { verifyToken } from '../middleware/auth.js';
import { prisma } from '../index.js';

interface ConnectedClient {
  ws: any;
  userId: string;
  projectId: string | null;
  subscriptions: Set<string>;
}

const clients = new Map<string, ConnectedClient>();

// Message types
type WSMessageType = 
  | 'auth'
  | 'subscribe'
  | 'unsubscribe'
  | 'activity_update'
  | 'activity_create'
  | 'activity_delete'
  | 'dependency_update'
  | 'wbs_update'
  | 'schedule_update'
  | 'selection_change'
  | 'cursor_position'
  | 'error'
  | 'ack';

interface WSMessage {
  type: WSMessageType;
  payload: any;
  requestId?: string;
}

export function registerWebSocketHandlers(fastify: FastifyInstance) {
  fastify.get('/ws', { websocket: true }, async (connection, request) => {
    const ws = connection.socket;
    let clientId: string | null = null;

    // Send welcome message
    ws.send(JSON.stringify({ type: 'welcome', payload: { message: 'Connected to Primavera Alternative WebSocket' } }));

    ws.on('message', async (data: Buffer) => {
      try {
        const message: WSMessage = JSON.parse(data.toString());
        await handleMessage(ws, message);
      } catch (error) {
        ws.send(JSON.stringify({ type: 'error', payload: { message: 'Invalid message format' } }));
      }
    });

    ws.on('close', () => {
      if (clientId) {
        clients.delete(clientId);
        broadcastPresence(clientId, false);
      }
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });

    async function handleMessage(ws: any, message: WSMessage) {
      switch (message.type) {
        case 'auth':
          await handleAuth(ws, message);
          break;
        case 'subscribe':
          await handleSubscribe(ws, message);
          break;
        case 'unsubscribe':
          await handleUnsubscribe(ws, message);
          break;
        case 'activity_update':
        case 'activity_create':
        case 'activity_delete':
        case 'dependency_update':
        case 'wbs_update':
          await handleProjectEvent(ws, message);
          break;
        case 'selection_change':
        case 'cursor_position':
          handlePresenceEvent(ws, message);
          break;
        default:
          ws.send(JSON.stringify({ type: 'error', payload: { message: `Unknown message type: ${message.type}` } }));
      }

      // Send acknowledgment if requestId provided
      if (message.requestId) {
        ws.send(JSON.stringify({ type: 'ack', payload: { requestId: message.requestId, success: true } }));
      }
    }

    async function handleAuth(ws: any, message: WSMessage) {
      const { token } = message.payload;
      if (!token) {
        ws.send(JSON.stringify({ type: 'error', payload: { message: 'Token required' } }));
        return;
      }

      const decoded = verifyToken(token);
      if (!decoded) {
        ws.send(JSON.stringify({ type: 'error', payload: { message: 'Invalid token' } }));
        return;
      }

      clientId = `${decoded.userId}-${Date.now()}`;
      clients.set(clientId, {
        ws,
        userId: decoded.userId,
        projectId: null,
        subscriptions: new Set(),
      });

      ws.send(JSON.stringify({ 
        type: 'auth_success', 
        payload: { userId: decoded.userId, clientId } 
      }));
    }

    async function handleSubscribe(ws: any, message: WSMessage) {
      if (!clientId) {
        ws.send(JSON.stringify({ type: 'error', payload: { message: 'Not authenticated' } }));
        return;
      }

      const { projectId, channels } = message.payload;
      const client = clients.get(clientId)!;

      // Verify project access
      const membership = await prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId: client.userId } },
      });

      if (!membership) {
        ws.send(JSON.stringify({ type: 'error', payload: { message: 'No access to project' } }));
        return;
      }

      client.projectId = projectId;
      
      if (channels) {
        for (const channel of channels) {
          client.subscriptions.add(`${projectId}:${channel}`);
        }
      } else {
        // Subscribe to all default channels
        const defaultChannels = ['activities', 'dependencies', 'wbs', 'schedule', 'presence'];
        for (const channel of defaultChannels) {
          client.subscriptions.add(`${projectId}:${channel}`);
        }
      }

      ws.send(JSON.stringify({ 
        type: 'subscribed', 
        payload: { projectId, channels: Array.from(client.subscriptions) } 
      }));

      // Notify others of presence
      broadcastPresence(clientId, true, projectId);
    }

    async function handleUnsubscribe(ws: any, message: WSMessage) {
      if (!clientId) return;
      
      const { projectId, channels } = message.payload;
      const client = clients.get(clientId)!;

      if (channels) {
        for (const channel of channels) {
          client.subscriptions.delete(`${projectId}:${channel}`);
        }
      } else {
        // Unsubscribe from all channels for this project
        for (const sub of client.subscriptions) {
          if (sub.startsWith(`${projectId}:`)) {
            client.subscriptions.delete(sub);
          }
        }
      }

      if (client.projectId === projectId && client.subscriptions.size === 0) {
        client.projectId = null;
      }

      ws.send(JSON.stringify({ type: 'unsubscribed', payload: { projectId } }));
      broadcastPresence(clientId, false, projectId);
    }

    async function handleProjectEvent(ws: any, message: WSMessage) {
      if (!clientId) return;
      
      const client = clients.get(clientId)!;
      if (!client.projectId) return;

      // Broadcast to other clients subscribed to this project/channel
      const channel = message.type.replace('_update', '').replace('_create', '').replace('_delete', '');
      broadcastToProject(client.projectId, `${client.projectId}:${channel}`, {
        type: message.type,
        payload: message.payload,
        userId: client.userId,
        timestamp: new Date().toISOString(),
      }, clientId);
    }

    function handlePresenceEvent(ws: any, message: WSMessage) {
      if (!clientId) return;
      
      const client = clients.get(clientId)!;
      if (!client.projectId) return;

      broadcastToProject(client.projectId, `${client.projectId}:presence`, {
        type: message.type,
        payload: message.payload,
        userId: client.userId,
        userName: 'User', // Would fetch from DB
        timestamp: new Date().toISOString(),
      }, clientId);
    }
  });
}

function broadcastToProject(projectId: string, channel: string, message: any, excludeClientId?: string) {
  for (const [id, client] of clients) {
    if (id === excludeClientId) continue;
    if (client.projectId === projectId && client.subscriptions.has(channel)) {
      if (client.ws.readyState === 1) { // WebSocket.OPEN
        client.ws.send(JSON.stringify(message));
      }
    }
  }
}

function broadcastPresence(clientId: string, joined: boolean, projectId?: string) {
  const client = clients.get(clientId);
  if (!client) return;

  const targetProjectId = projectId || client.projectId;
  if (!targetProjectId) return;

  broadcastToProject(targetProjectId, `${targetProjectId}:presence`, {
    type: 'presence_change',
    payload: {
      userId: client.userId,
      joined,
      timestamp: new Date().toISOString(),
    },
  }, clientId);
}

// Utility functions for other parts of the app to broadcast events
export const wsBroadcast = {
  activityUpdated: (projectId: string, activity: any, userId: string) => {
    broadcastToProject(projectId, `${projectId}:activities`, {
      type: 'activity_update',
      payload: activity,
      userId,
      timestamp: new Date().toISOString(),
    });
  },

  activityCreated: (projectId: string, activity: any, userId: string) => {
    broadcastToProject(projectId, `${projectId}:activities`, {
      type: 'activity_create',
      payload: activity,
      userId,
      timestamp: new Date().toISOString(),
    });
  },

  activityDeleted: (projectId: string, activityId: string, userId: string) => {
    broadcastToProject(projectId, `${projectId}:activities`, {
      type: 'activity_delete',
      payload: { activityId },
      userId,
      timestamp: new Date().toISOString(),
    });
  },

  dependencyUpdated: (projectId: string, dependency: any, userId: string) => {
    broadcastToProject(projectId, `${projectId}:dependencies`, {
      type: 'dependency_update',
      payload: dependency,
      userId,
      timestamp: new Date().toISOString(),
    });
  },

  scheduleUpdated: (projectId: string, scheduleData: any, userId: string) => {
    broadcastToProject(projectId, `${projectId}:schedule`, {
      type: 'schedule_update',
      payload: scheduleData,
      userId,
      timestamp: new Date().toISOString(),
    });
  },

  wbsUpdated: (projectId: string, wbsData: any, userId: string) => {
    broadcastToProject(projectId, `${projectId}:wbs`, {
      type: 'wbs_update',
      payload: wbsData,
      userId,
      timestamp: new Date().toISOString(),
    });
  },
};