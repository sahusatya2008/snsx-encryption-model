import { WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import {
  getRoomByLinkToken, getRoomById, getParticipants, addParticipant,
  sendMessage, decryptMessage, reportScreenshot, isUserBlocked,
  removeParticipant, blockParticipant, isAdminOfRoom, getSnsxProfile, 
  getParticipantCount, isRoomExpired, ChatMessage, ChatParticipant
} from './chat-room';

interface ChatSocketState {
  ws: WebSocket;
  userId: string;
  roomId: string;
  snsxId: string;
  username: string;
  isAdmin: boolean;
}

const roomClients = new Map<string, Map<string, ChatSocketState>>();
const clientRooms = new Map<WebSocket, string>();

function broadcastToRoom(roomId: string, message: any, excludeWs?: WebSocket): void {
  const clients = roomClients.get(roomId);
  if (!clients) return;
  const data = JSON.stringify(message);
  for (const [_, state] of clients) {
    if (state.ws.readyState === WebSocket.OPEN && state.ws !== excludeWs) {
      state.ws.send(data);
    }
  }
}

function sendTo(ws: WebSocket, message: any): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(message));
  }
}

function disconnectAllRoomClients(roomId: string, reason: string, code: number): void {
  const clients = roomClients.get(roomId);
  if (!clients) return;
  for (const [_, state] of clients) {
    if (state.ws.readyState === WebSocket.OPEN) {
      sendTo(state.ws, { type: 'room_expired', message: reason });
      state.ws.close(code, reason);
    }
  }
  roomClients.delete(roomId);
}

export { disconnectAllRoomClients };

export function handleChatWebSocket(ws: WebSocket, req: IncomingMessage): void {
  const url = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`);
  const linkToken = url.searchParams.get('token');
  const userId = url.searchParams.get('userId');

  if (!linkToken || !userId) {
    ws.close(4001, 'token and userId required');
    return;
  }

  const room = getRoomByLinkToken(linkToken);
  if (!room) {
    ws.close(4004, 'Room not found or inactive or expired');
    return;
  }

  if (isRoomExpired(room)) {
    ws.close(4008, 'Room has expired');
    return;
  }

  let participant: ChatParticipant | null = null;
  try {
    const result = addParticipant(room.id, userId, false, req);
    participant = result.participant;
  } catch {
    ws.close(4005, 'Could not join room');
    return;
  }

  if (participant.isBlocked || isUserBlocked(room.id, userId)) {
    ws.close(4003, 'You are blocked from this room');
    return;
  }

  const isAdmin = userId === room.adminUserId;
  const snsxId = participant.snsxId;
  const username = participant.username;

  const state: ChatSocketState = { ws, userId, roomId: room.id, snsxId, username, isAdmin };

  if (!roomClients.has(room.id)) {
    roomClients.set(room.id, new Map());
  }
  roomClients.get(room.id)!.set(userId, state);
  clientRooms.set(ws, room.id);

  const currentParticipants = getParticipants(room.id);
  sendTo(ws, {
    type: 'joined',
    roomId: room.id,
    roomName: room.name,
    userId,
    snsxId,
    username,
    isAdmin,
    maxParticipants: room.maxParticipants,
    expiresAt: room.expiresAt || null,
    participantCount: currentParticipants.length,
    participants: currentParticipants.map(p => ({
      userId: p.userId, snsxId: p.snsxId, username: p.username,
      isAdmin: p.isAdmin, joinedAt: p.joinedAt, deviceInfo: p.deviceInfo
    })),
  });

  const participants = getParticipants(room.id);
  broadcastToRoom(room.id, {
    type: 'participant_joined',
    userId,
    snsxId,
    username,
    participants: participants.map(p => ({
      userId: p.userId, snsxId: p.snsxId, username: p.username,
      isAdmin: p.isAdmin, joinedAt: p.joinedAt, deviceInfo: p.deviceInfo
    })),
  }, ws);

  const expiryCheck = setInterval(() => {
    const currentRoom = getRoomById(room.id);
    if (!currentRoom || isRoomExpired(currentRoom)) {
      clearInterval(expiryCheck);
      sendTo(ws, { type: 'room_expired', message: 'Room has expired and all data has been purged.' });
      ws.close(4009, 'Room expired');
      roomClients.get(room.id)?.delete(userId);
      clientRooms.delete(ws);
    }
  }, 15000);

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());
      const currentRoom = getRoomById(room.id);
      if (!currentRoom || isRoomExpired(currentRoom)) {
        sendTo(ws, { type: 'error', message: 'Room has expired' });
        ws.close(4009, 'Room expired');
        return;
      }
      handleChatMessage(ws, state, msg);
    } catch {
      sendTo(ws, { type: 'error', message: 'Invalid message format' });
    }
  });

  ws.on('close', () => {
    clearInterval(expiryCheck);
    roomClients.get(room.id)?.delete(userId);
    clientRooms.delete(ws);
    broadcastToRoom(room.id, {
      type: 'participant_left',
      userId,
      snsxId,
      username,
      participants: getParticipants(room.id).map(p => ({
        userId: p.userId, snsxId: p.snsxId, username: p.username,
        isAdmin: p.isAdmin, joinedAt: p.joinedAt, deviceInfo: p.deviceInfo
      })),
    });
  });

  ws.on('error', () => {
    clearInterval(expiryCheck);
    roomClients.get(room.id)?.delete(userId);
    clientRooms.delete(ws);
  });
}

function handleChatMessage(ws: WebSocket, state: ChatSocketState, msg: any): void {
  const { roomId, userId, snsxId, username, isAdmin } = state;

  switch (msg.type) {
    case 'send_message': {
      if (!msg.content || typeof msg.content !== 'string') {
        sendTo(ws, { type: 'error', message: 'Content required' });
        return;
      }
      const result = sendMessage(roomId, userId, msg.content, msg.mentions || [], msg.fileRef);
      if (!result) {
        sendTo(ws, { type: 'error', message: 'Could not send message' });
        return;
      }
      const text = decryptMessage(result);
      broadcastToRoom(roomId, {
        type: 'new_message',
        message: {
          id: result.id,
          userId: result.userId,
          snsxId: result.snsxId,
          username: result.username,
          text,
          type: result.type,
          timestamp: result.timestamp,
          mentions: result.mentions,
          fileRef: result.fileRef,
        },
      });
      break;
    }

    case 'report_screenshot': {
      const deviceInfo = msg.deviceInfo || 'unknown';
      const alert = reportScreenshot(roomId, userId, deviceInfo);
      if (alert) {
        const text = decryptMessage(alert);
        broadcastToRoom(roomId, {
          type: 'screenshot_alert',
          message: {
            id: alert.id,
            userId: alert.userId,
            snsxId: alert.snsxId,
            username: alert.username,
            text,
            timestamp: alert.timestamp,
          },
        });
      }
      break;
    }

    case 'remove_user': {
      if (!isAdmin) {
        sendTo(ws, { type: 'error', message: 'Admin only' });
        return;
      }
      if (removeParticipant(roomId, msg.targetUserId, userId)) {
        const targetWs = roomClients.get(roomId)?.get(msg.targetUserId)?.ws;
        if (targetWs && targetWs.readyState === WebSocket.OPEN) {
          sendTo(targetWs, { type: 'removed', message: 'You were removed from the room' });
          targetWs.close(4006, 'Removed by admin');
        }
        broadcastToRoom(roomId, {
          type: 'user_removed',
          targetUserId: msg.targetUserId,
          participants: getParticipants(roomId).map(p => ({
            userId: p.userId, snsxId: p.snsxId, username: p.username,
            isAdmin: p.isAdmin, joinedAt: p.joinedAt, deviceInfo: p.deviceInfo
          })),
        });
      }
      break;
    }

    case 'block_user': {
      if (!isAdmin) {
        sendTo(ws, { type: 'error', message: 'Admin only' });
        return;
      }
      if (blockParticipant(roomId, msg.targetUserId, userId)) {
        const targetWs = roomClients.get(roomId)?.get(msg.targetUserId)?.ws;
        if (targetWs && targetWs.readyState === WebSocket.OPEN) {
          sendTo(targetWs, { type: 'blocked', message: 'You were blocked from the room' });
          targetWs.close(4007, 'Blocked by admin');
        }
        broadcastToRoom(roomId, {
          type: 'user_blocked',
          targetUserId: msg.targetUserId,
          participants: getParticipants(roomId).map(p => ({
            userId: p.userId, snsxId: p.snsxId, username: p.username,
            isAdmin: p.isAdmin, joinedAt: p.joinedAt, deviceInfo: p.deviceInfo
          })),
        });
      }
      break;
    }

    case 'typing': {
      broadcastToRoom(roomId, {
        type: 'typing',
        userId,
        snsxId,
        username,
        isTyping: msg.isTyping || false,
      }, ws);
      break;
    }

    case 'get_participants': {
      sendTo(ws, {
        type: 'participants_list',
        participants: getParticipants(roomId).map(p => ({
          userId: p.userId, snsxId: p.snsxId, username: p.username,
          isAdmin: p.isAdmin, joinedAt: p.joinedAt, deviceInfo: p.deviceInfo
        })),
      });
      break;
    }

    default:
      sendTo(ws, { type: 'error', message: `Unknown message type: ${msg.type}` });
  }
}
