import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CtfService } from './ctf.service';
import { ListCtfsQueryDto } from './dto/list-ctfs.query';
import type { CtfListResponse } from './ctf.types';

@UseGuards(JwtAuthGuard)
@Controller('ctfs')
export class CtfController {
  constructor(private readonly ctfService: CtfService) {}

  /** GET /ctfs?status=all|live|upcoming&days=30&limit=100 — CTFtime events, cached server-side. */
  @Get()
  list(@Query() query: ListCtfsQueryDto): Promise<CtfListResponse> {
    return this.ctfService.list(query.status, query.days, query.limit);
  }
}
