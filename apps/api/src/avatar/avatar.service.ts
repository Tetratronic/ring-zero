import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Response } from 'express';
import { access, open, unlink } from 'fs/promises';
import { join, basename, extname } from 'path';
import { GlobalRole, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ALLOWED_AVATAR_EXTENSIONS } from './image-upload.decorator';

const UPLOAD_DIR = join(process.cwd(), '/uploads');

@Injectable()
export class AvatarService {
  private readonly logger = new Logger(AvatarService.name);

  constructor(private readonly prisma: PrismaService) {}

  private async canManageAnyTeam(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    return user?.role === GlobalRole.ADMIN || user?.role === GlobalRole.MODERATOR;
  }

  private isLocalAvatarFilename(name: string): boolean {
    if (!name || name === '.' || name === '..') return false;
    if (name.includes('/') || name.includes('\\')) return false;
    const safeName = basename(name);
    if (safeName !== name) return false;
    return ALLOWED_AVATAR_EXTENSIONS.has(extname(safeName).toLowerCase());
  }

  // returns true if the file existed and was deleted, false if it was missing or skipped
  private async removeFile(name: string): Promise<boolean> {
    if (!this.isLocalAvatarFilename(name)) {
      this.logger.warn(`Refused to delete non-local avatar path: ${name}`);
      return false;
    }

    const filePath = join(UPLOAD_DIR, name);

    try {
      await access(filePath);          // throws if the file doesn't exist
    } catch {
      return false;                    // not found, nothing to delete
    }

    try {
      await unlink(filePath);
      return true;
    } catch (err: any) {
      if (err.code === 'ENOENT') return false; // deleted by someone else in between
      this.logger.error('Could not delete image', err);
      throw err;
    }
  }

  async removeUnreferencedAvatar(name: string | null | undefined): Promise<boolean> {
    if (!name || !this.isLocalAvatarFilename(name)) return false;

    const [profileRefs, teamRefs] = await Promise.all([
      this.prisma.userProfile.count({ where: { imageUrl: name } }),
      this.prisma.teams.count({ where: { imageUrl: name } }),
    ]);

    if (profileRefs > 0 || teamRefs > 0) {
      return false;
    }

    return this.removeFile(name);
  }

  private async assertValidImageFile(file: Express.Multer.File) {
    const buf = Buffer.alloc(12);
    const fh = await open(join(UPLOAD_DIR, file.filename), 'r');
    let bytesRead = 0;
    try {
      ({ bytesRead } = await fh.read(buf, 0, 12, 0));
    } finally {
      await fh.close();
    }

    const valid =
      bytesRead >= 12 &&
      ((file.mimetype === 'image/jpeg' && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) ||
        (file.mimetype === 'image/png' &&
          buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) ||
        (file.mimetype === 'image/gif' &&
          (buf.subarray(0, 6).toString('ascii') === 'GIF87a' ||
            buf.subarray(0, 6).toString('ascii') === 'GIF89a')) ||
        (file.mimetype === 'image/webp' &&
          buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
          buf.subarray(8, 12).toString('ascii') === 'WEBP'));

    if (!valid) {
      await this.removeFile(file.filename);
      throw new BadRequestException('File content is not a valid image');
    }
  }

  async teamAvatarUpload(
    file: Express.Multer.File,
    teamId: string,
    actorId: string,
  ) {
    if (!file) throw new BadRequestException('No file submitted');
    await this.assertValidImageFile(file);

    const current = await this.prisma.teams.findFirst({
      where: { OR: [{ id: teamId }, { slug: teamId }] },
      select: { id: true, imageUrl: true },
    });

    if (!current) {
      await this.removeFile(file.filename); // team doesn't exist, drop the upload
      throw new NotFoundException('team not found');
    }

    if (!(await this.canManageAnyTeam(actorId))) {
      const actor = await this.prisma.teamMember.findFirst({
        where: {
          team_id: current.id,
          User_id: actorId,
          role: { in: [Role.OWNER, Role.ADMIN] },
        },
      });

      if (!actor) {
        await this.removeFile(file.filename); // unauthorized, drop the upload
        throw new ForbiddenException('Only team admins can do this');
      }
    }

    try {
      await this.prisma.teams.update({
        where: { id: current.id },
        data: { imageUrl: file.filename },
      });
    } catch (err) {
      await this.removeFile(file.filename);
      throw err;
    }

    // delete the old team image after the DB update succeeded
    if (current.imageUrl && current.imageUrl !== file.filename) {
      await this.removeUnreferencedAvatar(current.imageUrl);
    }

    return { imageUrl: file.filename };
  }

  async create(file: Express.Multer.File, userId: string) {
    if (!file) throw new BadRequestException('No file submitted');
    await this.assertValidImageFile(file);

    const current = await this.prisma.userProfile.findUnique({
      where: { id_user: userId },
      select: { imageUrl: true },
    });

    try {
      await this.prisma.userProfile.update({
        where: { id_user: userId },
        data: { imageUrl: file.filename },
      });
    } catch (err) {
      await this.removeFile(file.filename);
      throw err;
    }

    if (current?.imageUrl && current.imageUrl !== file.filename) {
      await this.removeUnreferencedAvatar(current.imageUrl);
    }

    return { imageUrl: file.filename };
  }

  findOne(image: string, res: Response) {
    const safeName = basename(image);
    const ext = extname(safeName).toLowerCase();

    if (!ALLOWED_AVATAR_EXTENSIONS.has(ext)) {
      throw new BadRequestException(
        'Invalid image extension. Allowed extensions: jpg, jpeg, png, webp, gif',
      );
    }

    return res.sendFile(
      safeName,
      { root: UPLOAD_DIR },
      (err?: NodeJS.ErrnoException & { status?: number; statusCode?: number }) => {
        if (!err || res.headersSent) return;

        if (err.code === 'ENOENT' || err.status === 404 || err.statusCode === 404) {
          res.status(404).json({ statusCode: 404, message: 'Avatar not found' });
          return;
        }

        res.status(500).json({ statusCode: 500, message: 'Failed to load avatar' });
      },
    );
  }

  async deleteMyAvatar(userId: string) {
    const current = await this.prisma.userProfile.findUnique({
      where: { id_user: userId },
      select: { imageUrl: true },
    });
    if (!current) throw new NotFoundException('Profile not found');

    await this.prisma.userProfile.update({
      where: { id_user: userId },
      data: { imageUrl: null },
    });

    if (current.imageUrl) {
      await this.removeUnreferencedAvatar(current.imageUrl);
    }

    return { imageUrl: null };
  }

  async deleteTeamAvatar(teamId: string, actorId: string) {
    const current = await this.prisma.teams.findFirst({
      where: { OR: [{ id: teamId }, { slug: teamId }] },
      select: { id: true, imageUrl: true },
    });
    if (!current) throw new NotFoundException('Team not found');

    if (!(await this.canManageAnyTeam(actorId))) {
      const actor = await this.prisma.teamMember.findFirst({
        where: {
          team_id: current.id,
          User_id: actorId,
          role: { in: [Role.OWNER, Role.ADMIN] },
        },
      });
      if (!actor) throw new ForbiddenException('Only team admins can do this');
    }

    await this.prisma.teams.update({
      where: { id: current.id },
      data: { imageUrl: null },
    });

    if (current.imageUrl) {
      await this.removeUnreferencedAvatar(current.imageUrl);
    }

    return { imageUrl: null };
  }
}