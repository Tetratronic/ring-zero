import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { SocketGateway } from './websocket.gateway';

@Module({
  imports: [ConfigModule, JwtModule.register({})],
  providers: [SocketGateway],
  exports: [SocketGateway],
})
export class WebsocketModule {}
