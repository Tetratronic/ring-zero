import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const safeUserSelect = {
  id: true,
  email: true,
  username: true,
  role: true,
  twoFactorEnabled: true,
  createdAt: true,
  profile: { select: { id: true, name: true, lastName: true, imageUrl: true } },
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findSafeById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: safeUserSelect,
    });
  }
}
