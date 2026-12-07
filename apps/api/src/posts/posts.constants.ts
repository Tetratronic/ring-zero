import {join} from 'path'

export const UPLOAD_DIR = join(process.cwd(), 'uploads')
export const POST_UPLOAD_DIR = join(UPLOAD_DIR, 'posts')
export const POST_UPLOAD_URL_PREFIX = '/uploads/posts/'

export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
    'image/png':    '.png',
    'image/jpeg':   '.jpg',
    'image/gif':    '.gif',
    'image/webp':    '.webp',
};