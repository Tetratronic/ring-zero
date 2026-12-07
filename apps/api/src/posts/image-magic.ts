const SIGNATURES: Record<string, (bytes: Buffer) => boolean> = {
    'image/png': (bytes) =>
        bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    'image/jpeg': (bytes) =>
        bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
    'image/gif': (bytes) =>
        bytes.subarray(0, 6).toString('latin1') === 'GIF87a' ||
        bytes.subarray(0, 6).toString('latin1') === 'GIF89a',
    'image/webp': (bytes) =>
        bytes.subarray(0, 4).toString('latin1') === 'RIFF' &&
        bytes.subarray(8, 12).toString('latin1') === 'WEBP',
};

export function matchesImageMagicBytes(mimetype: string, bytes: Buffer): boolean {
    const matchesSignature = SIGNATURES[mimetype];
    if (!matchesSignature || bytes.length < 12) return false;
    return matchesSignature(bytes);
}
