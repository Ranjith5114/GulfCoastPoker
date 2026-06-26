const { WebSocketServer } = require('ws');
const jwt = require('jsonwebtoken');
const env = require('../config/environment');
const logger = require('../utils/logger');

const clients = new Map(); // clientId → { ws, eventIds, userId }

const setupWebSocket = (server) => {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const clientId = Math.random().toString(36).slice(2);
    let userId = null;

    clients.set(clientId, { ws, eventIds: new Set(), userId: null });
    logger.debug('WS client connected', { clientId, total: clients.size });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());

        if (msg.type === 'auth' && msg.token) {
          const payload = jwt.verify(msg.token, env.jwt.secret);
          userId = payload.id;
          const client = clients.get(clientId);
          if (client) { client.userId = userId; clients.set(clientId, client); }
          ws.send(JSON.stringify({ type: 'auth_ok', userId }));
        }

        if (msg.type === 'subscribe' && msg.eventId) {
          const client = clients.get(clientId);
          if (client) { client.eventIds.add(msg.eventId); clients.set(clientId, client); }
          ws.send(JSON.stringify({ type: 'subscribed', eventId: msg.eventId }));
          logger.debug('WS subscribed to event', { clientId, eventId: msg.eventId });
        }

        if (msg.type === 'unsubscribe' && msg.eventId) {
          const client = clients.get(clientId);
          if (client) { client.eventIds.delete(msg.eventId); clients.set(clientId, client); }
        }

        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
      } catch (err) {
        ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
      }
    });

    ws.on('close', () => {
      clients.delete(clientId);
      logger.debug('WS client disconnected', { clientId, remaining: clients.size });
    });

    ws.on('error', (err) => logger.warn('WS client error', { clientId, error: err.message }));

    // Send connection acknowledgement
    ws.send(JSON.stringify({ type: 'connected', clientId, ts: Date.now() }));
  });

  logger.info('WebSocket server ready on /ws');
  return wss;
};

// Broadcast a new update to all subscribers of that event
const broadcastUpdate = (eventId, update) => {
  const payload = JSON.stringify({ type: 'new_update', eventId, update });
  let sent = 0;
  for (const [, client] of clients) {
    if (client.eventIds.has(eventId) && client.ws.readyState === 1 /* OPEN */) {
      client.ws.send(payload);
      sent++;
    }
  }
  logger.debug('WS broadcast', { eventId, recipients: sent });
};

const broadcastEventStatus = (eventId, status) => {
  const payload = JSON.stringify({ type: 'event_status', eventId, status });
  for (const [, client] of clients) {
    if (client.eventIds.has(eventId) && client.ws.readyState === 1) {
      client.ws.send(payload);
    }
  }
};

module.exports = { setupWebSocket, broadcastUpdate, broadcastEventStatus };
