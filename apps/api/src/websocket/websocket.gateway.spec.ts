import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import type { PrismaService } from '../prisma/prisma.service';
import { SocketGateway, type AuthenticatedSocket } from './websocket.gateway';

describe('SocketGateway.disconnectUser', () => {
  it('closes all tracked sockets and user room sockets', async () => {
    const gateway = new SocketGateway(
      {} as JwtService,
      {} as ConfigService,
      { friendship: { findMany: jest.fn().mockResolvedValue([]) } } as unknown as PrismaService,
    );
    const firstSocket = {
      id: 'socket-1',
      data: { userId: 'user-1' },
      join: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn(),
    };
    const secondSocket = {
      id: 'socket-2',
      data: { userId: 'user-1' },
      join: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn(),
    };
    const disconnectSockets = jest.fn();
    const server = {
      sockets: {
        sockets: new Map([
          ['socket-1', firstSocket],
          ['socket-2', secondSocket],
        ]),
      },
      in: jest.fn().mockReturnValue({ disconnectSockets }),
      to: jest.fn().mockReturnValue({ emit: jest.fn() }),
    };
    Object.assign(gateway, { server });

    await gateway.handleConnection(firstSocket as unknown as AuthenticatedSocket);
    await gateway.handleConnection(secondSocket as unknown as AuthenticatedSocket);

    gateway.disconnectUser('user-1');

    expect(firstSocket.disconnect).toHaveBeenCalledWith(true);
    expect(secondSocket.disconnect).toHaveBeenCalledWith(true);
    expect(server.in).toHaveBeenCalledWith('user:user-1');
    expect(disconnectSockets).toHaveBeenCalledWith(true);
  });
});
