import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerLimitDetail } from '@nestjs/throttler';
import { WsException } from '@nestjs/websockets';
import type { Socket } from 'socket.io';

@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected override getRequestResponse(context: ExecutionContext) {
    if (context.getType() === 'ws') {
      const client = context.switchToWs().getClient<Socket>();
      return {
        req: client as unknown as Record<string, unknown>,
        res: {} as Record<string, unknown>,
      };
    }

    return super.getRequestResponse(context);
  }

  protected override async getTracker(req: Record<string, unknown>): Promise<string> {
    if ('handshake' in req && 'data' in req) {
      const client = req as unknown as Socket;
      const userId = client.data?.userId;
      if (typeof userId === 'string' && userId.length > 0) {
        return `ws:${userId}`;
      }
      return `ws:${client.handshake?.address ?? 'unknown'}`;
    }

    return super.getTracker(req);
  }

  protected override async throwThrottlingException(
    context: ExecutionContext,
    throttlerLimitDetail: ThrottlerLimitDetail,
  ): Promise<void> {
    if (context.getType() === 'ws') {
      throw new WsException({ statusCode: 429, message: 'Too many requests.' });
    }

    return super.throwThrottlingException(context, throttlerLimitDetail);
  }
}
