import { Logger } from '@nestjs/common';
import {promises as fs} from 'fs'
import {join, normalize, sep} from 'path'
import {POST_UPLOAD_DIR, POST_UPLOAD_URL_PREFIX} from './posts.constants'

const logger = new Logger('PostImageFiles');

export function resolvePostUploadPath(imageUrl: string, userId: string): string | null {
  const prefix = `${POST_UPLOAD_URL_PREFIX}${userId}/`;
  if (!imageUrl.startsWith(prefix))
    return null;
  const filename = imageUrl.slice(prefix.length);
  if (!filename || filename.includes('/') || filename.includes('\\'))
    return null;
  const fullPath = normalize(join(POST_UPLOAD_DIR, userId, filename));
  if (!fullPath.startsWith(POST_UPLOAD_DIR + sep))
    return null;
  return fullPath;
}

export async function deleteImageFile(imageUrl?: string | null, userId?: string): Promise<void> {
    if (!imageUrl || !userId)
        return

    const filePath = resolvePostUploadPath(imageUrl, userId);
    if (!filePath) {
        logger.warn(`UPLOADS refused to delete outside user folder: ${imageUrl}`)
        return
    }

    try {
        await fs.unlink(filePath);
    } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code
        if (code === 'ENOENT')
            return
        logger.error(`UPLOADS could not delete ${filePath}`, err)
    }
}
