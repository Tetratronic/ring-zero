import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AdminUsersService } from './admin-users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly adminUsersService: AdminUsersService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  findAll(
    @Req() req: any,
    @Query('q') q = '',
    @Query('page') page = '1',
    @Query('limit') limit = '10',
  ) {
    const rawPage = Math.floor(Number(page));
    const pageNum =
      Number.isFinite(rawPage) && rawPage >= 1
        ? Math.min(rawPage, 1_000_000)
        : 1;

    const rawLimit = Math.floor(Number(limit));
    const limitNum = Number.isFinite(rawLimit)
      ? Math.min(50, Math.max(1, rawLimit))
      : 10;

    return this.adminUsersService.list(
      req.user?.sub,
      q.trim(),
      pageNum,
      limitNum,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  findById(@Req() req: any, @Param('id') id: string) {
    return this.adminUsersService.findById(req.user?.sub, id);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Req() req: any, @Body() dto: CreateUserDto) {
    return this.adminUsersService.create(req.user?.sub, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.adminUsersService.update(req.user?.sub, id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Req() req: any, @Param('id') id: string) {
    return this.adminUsersService.remove(req.user?.sub, id);
  }
}
