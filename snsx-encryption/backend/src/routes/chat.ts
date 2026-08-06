import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import {
  createRoom,
  verifyRoomPassword,
  getRoomByLinkToken,
  getRoomById,
  getParticipants,
  getMessages,
  sendMessage,
  decryptMessage,
  reportScreenshot,
  getRoomActivity,
  getUserRooms,
  getAvailableRooms,
  deactivateRoom,
  getParticipantCount,
  isAdminOfRoom,
  removeParticipant,
  blockParticipant,
  isUserBlocked,
  addParticipant,
  getSnsxProfile,
  isRoomExpired,
  setRoomExpiry,
  getLanIP,
} from '../services/chat-room';

function buildPublicUrl(req: Request, linkToken: string): string {
  const host = req.headers.host || 'localhost:3000';
  const protocol = req.headers['x-forwarded-proto'] || (host.includes('localhost') ? 'http' : 'https');
  const backendPort = process.env.BACKEND_PORT || '8444';
  const frontendPort = process.env.FRONTEND_PORT || '3000';
  const cleanHost = host.endsWith(`:${backendPort}`) ? host.replace(`:${backendPort}`, `:${frontendPort}`) : host;
  return `${protocol}://${cleanHost}/chat/${linkToken}`;
}

function buildPublicUrls(req: Request, linkToken: string): { localUrl: string; lanUrl: string } {
  const base = buildPublicUrl(req, linkToken);
  const host = req.headers.host || 'localhost:3000';
  const protocol = req.headers['x-forwarded-proto'] || (host.includes('localhost') ? 'http' : 'https');
  const backendPort = process.env.BACKEND_PORT || '8444';
  const frontendPort = process.env.FRONTEND_PORT || '3000';
  const cleanHost = host.endsWith(`:${backendPort}`) ? host.replace(`:${backendPort}`, `:${frontendPort}`) : host;
  const port = cleanHost.includes(':') ? cleanHost.split(':')[1] : frontendPort;
  const lanIp = getLanIP();
  const lanUrl = lanIp !== '127.0.0.1' ? `${protocol}://${lanIp}:${port}/chat/${linkToken}` : base;
  return { localUrl: base, lanUrl };
}

export default function chatRoutes(): Router {
  const router = Router();

  router.post('/create', authenticate, (req: Request, res: Response) => {
    try {
      const { name, password, maxParticipants, expiresAt } = req.body;
      if (!name || !password) {
        return res.status(400).json({ error: 'name and password required' });
      }
      const max = parseInt(maxParticipants) || 50;
      const expiry = expiresAt ? parseInt(expiresAt) || undefined : undefined;
      const result = createRoom(name, password, req.user!.id, max, expiry);
      const { localUrl, lanUrl } = buildPublicUrls(req, result.linkToken);
      res.json({
        roomId: result.room.id,
        name: result.room.name,
        linkToken: result.linkToken,
        password,
        localUrl,
        lanUrl,
        maxParticipants: result.room.maxParticipants,
        expiresAt: result.room.expiresAt || null,
        createdAt: result.room.createdAt,
        adminInstructions: {
          shareLink: lanUrl !== localUrl ? `🌐 LAN: ${lanUrl}\n📍 Local: ${localUrl}` : localUrl,
          roomToken: result.linkToken,
          roomPassword: password,
          roomName: name,
          maxParticipants: max,
          expiresAt: expiry ? new Date(expiry).toISOString() : 'Never',
        },
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/join', (req: Request, res: Response) => {
    try {
      const { linkToken, password, userId } = req.body;
      if (!linkToken) {
        return res.status(400).json({ error: 'linkToken is required' });
      }
      const room = getRoomByLinkToken(linkToken);
      if (!room) {
        return res.status(404).json({ error: 'Room not found or expired' });
      }
      const participants = getParticipants(room.id);
      const isExistingParticipant = userId && userId !== 'verify_only'
        ? participants.find(p => p.userId === userId)
        : null;

      if (!isExistingParticipant) {
        if (!password) {
          return res.status(400).json({ error: 'Password required to join this room' });
        }
        const result = verifyRoomPassword(linkToken, password);
        if (!result.valid) {
          return res.status(403).json({ error: 'Invalid password' });
        }
      }

      const participantCount = getParticipantCount(room.id);
      if (!isExistingParticipant && participantCount >= room.maxParticipants) {
        return res.status(403).json({ error: 'Room is full' });
      }

      if (userId && userId !== 'verify_only') {
        try {
          addParticipant(room.id, userId, userId === room.adminUserId, req);
        } catch {}
      }

      const updatedCount = getParticipantCount(room.id);
      res.json({
        roomId: room.id,
        name: room.name,
        linkToken: room.linkToken,
        adminUserId: room.adminUserId,
        maxParticipants: room.maxParticipants,
        participantCount: updatedCount,
        expiresAt: room.expiresAt || null,
        wsEndpoint: `/ws/chat?token=${room.linkToken}`,
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/room/:roomId', authenticate, (req: Request, res: Response) => {
    try {
      const room = getRoomById(req.params.roomId);
      if (!room) return res.status(404).json({ error: 'Room not found' });
      const participants = getParticipants(room.id);
      res.json({
        id: room.id,
        name: room.name,
        adminUserId: room.adminUserId,
        linkToken: room.linkToken,
        maxParticipants: room.maxParticipants,
        participantCount: participants.length,
        expiresAt: room.expiresAt || null,
        participants: participants.map(p => ({
          userId: p.userId, snsxId: p.snsxId, username: p.username,
          isAdmin: p.isAdmin, joinedAt: p.joinedAt, deviceInfo: p.deviceInfo
        })),
        createdAt: room.createdAt,
        active: room.active,
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/link/:linkToken', (req: Request, res: Response) => {
    try {
      const room = getRoomByLinkToken(req.params.linkToken);
      if (!room) return res.status(404).json({ error: 'Room not found or inactive' });
      const participantCount = getParticipantCount(room.id);
      res.json({
        id: room.id,
        name: room.name,
        maxParticipants: room.maxParticipants,
        participantCount,
        hasPassword: true,
        active: room.active,
        expiresAt: room.expiresAt || null,
        createdAt: room.createdAt,
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/room/:roomId/expiry', authenticate, (req: Request, res: Response) => {
    try {
      const { expiresAt } = req.body;
      const ok = setRoomExpiry(req.params.roomId, req.user!.id, expiresAt ? parseInt(expiresAt) : null);
      if (!ok) return res.status(403).json({ error: 'Not authorized or room not found' });
      res.json({ expiresAt: expiresAt ? parseInt(expiresAt) : null });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/room/:roomId/message', authenticate, (req: Request, res: Response) => {
    try {
      const { content, mentions } = req.body;
      if (!content) return res.status(400).json({ error: 'content required' });
      if (isUserBlocked(req.params.roomId, req.user!.id)) {
        return res.status(403).json({ error: 'You are blocked from this room' });
      }
      const msg = sendMessage(req.params.roomId, req.user!.id, content, mentions || []);
      if (!msg) return res.status(404).json({ error: 'Room not found or not a participant' });
      res.json({
        id: msg.id,
        snsxId: msg.snsxId,
        username: msg.username,
        text: decryptMessage(msg),
        type: msg.type,
        timestamp: msg.timestamp,
        mentions: msg.mentions,
        fileRef: msg.fileRef,
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/room/:roomId/messages', authenticate, (req: Request, res: Response) => {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const result = getMessages(req.params.roomId, limit);
      res.json({
        messages: result.decrypted.map(m => ({
          id: m.msg.id,
          userId: m.msg.userId,
          snsxId: m.msg.snsxId,
          username: m.msg.username,
          text: m.text,
          type: m.msg.type,
          timestamp: m.msg.timestamp,
          mentions: m.msg.mentions,
          fileRef: m.msg.fileRef,
        })),
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/room/:roomId/screenshot', authenticate, (req: Request, res: Response) => {
    try {
      const { deviceInfo } = req.body;
      const alert = reportScreenshot(req.params.roomId, req.user!.id, deviceInfo || 'unknown');
      if (!alert) return res.status(404).json({ error: 'Room not found or not a participant' });
      res.json({ reported: true, messageId: alert.id });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/room/:roomId/activity', authenticate, (req: Request, res: Response) => {
    try {
      const room = getRoomById(req.params.roomId);
      if (!room) return res.status(404).json({ error: 'Room not found' });
      if (room.adminUserId !== req.user!.id) {
        return res.status(403).json({ error: 'Admin only' });
      }
      const limit = parseInt(req.query.limit as string) || 100;
      const activities = getRoomActivity(req.params.roomId, limit);
      res.json({ activities });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/room/:roomId/remove-user', authenticate, (req: Request, res: Response) => {
    try {
      const { targetUserId } = req.body;
      if (!targetUserId) return res.status(400).json({ error: 'targetUserId required' });
      if (!isAdminOfRoom(req.params.roomId, req.user!.id)) {
        return res.status(403).json({ error: 'Admin only' });
      }
      const ok = removeParticipant(req.params.roomId, targetUserId, req.user!.id);
      if (!ok) return res.status(404).json({ error: 'User not found' });
      res.json({ removed: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/room/:roomId/block-user', authenticate, (req: Request, res: Response) => {
    try {
      const { targetUserId } = req.body;
      if (!targetUserId) return res.status(400).json({ error: 'targetUserId required' });
      if (!isAdminOfRoom(req.params.roomId, req.user!.id)) {
        return res.status(403).json({ error: 'Admin only' });
      }
      const ok = blockParticipant(req.params.roomId, targetUserId, req.user!.id);
      if (!ok) return res.status(404).json({ error: 'User not found' });
      res.json({ blocked: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/my-rooms', authenticate, (req: Request, res: Response) => {
    try {
      const rooms = getUserRooms(req.user!.id);
      res.json({ rooms });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/available', (req: Request, res: Response) => {
    try {
      const rooms = getAvailableRooms();
      res.json({ rooms });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/room/:roomId/deactivate', authenticate, (req: Request, res: Response) => {
    try {
      const ok = deactivateRoom(req.params.roomId, req.user!.id);
      if (!ok) return res.status(403).json({ error: 'Not authorized or room not found' });
      res.json({ deactivated: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/snsx-profile/:identifier', authenticate, (req: Request, res: Response) => {
    try {
      const profile = getSnsxProfile(req.params.identifier);
      if (!profile) return res.status(404).json({ error: 'Profile not found' });
      res.json(profile);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  return router;
}
