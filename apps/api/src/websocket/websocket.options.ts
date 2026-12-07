import type { ServerOptions } from 'socket.io';

const webOrigin = process.env.WEB_ORIGIN ?? 'http://localhost:3000';

// All feature gateways share the default Socket.IO server.
export const websocketOptions = {
  cors: {
    origin: webOrigin,
    credentials: true,
  },
  allowRequest(request, callback) {
    const { origin } = request.headers;
    const allowed = origin === undefined || origin === webOrigin;
    callback(allowed ? null : 'Origin is not allowed', allowed);
  },
} satisfies Partial<ServerOptions>;
