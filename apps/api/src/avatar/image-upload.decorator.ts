import { applyDecorators, BadRequestException, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { diskStorage } from "multer";
import { extname } from "path";
import { randomUUID } from "crypto";

export const ALLOWED_AVATAR_MIME_TYPES: Record<string, readonly string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "image/gif": [".gif"],
};

export const ALLOWED_AVATAR_EXTENSIONS = new Set(
  Object.values(ALLOWED_AVATAR_MIME_TYPES).flat(),
);

export const imageMulterOptions = {
  storage: diskStorage({
    destination: "./uploads",
    filename: (_req, file, callback) => {
      const ext = extname(file.originalname).toLowerCase();
      const allowedExts = ALLOWED_AVATAR_MIME_TYPES[file.mimetype];
      const safeExt = allowedExts?.includes(ext) ? ext : (allowedExts?.[0] ?? "");
      callback(null, randomUUID() + safeExt);
    },
  }),
  fileFilter: (_req: any, file: Express.Multer.File, callback: any) => {
    const ext = extname(file.originalname).toLowerCase();
    const allowedExts = ALLOWED_AVATAR_MIME_TYPES[file.mimetype];

    if (allowedExts && allowedExts.includes(ext)) {
      callback(null, true);
    } else {
      callback(
        new BadRequestException(
          "Invalid image type or extension. Allowed types: jpg, jpeg, png, webp, gif",
        ),
        false,
      );
    }
  },
  limits: { fileSize: 1024 * 1024 * 4 }, // 4 MB
};

// Reusable decorator: @ImageUpload("image")
export const ImageUpload = (fieldName = "image") =>
  applyDecorators(UseInterceptors(FileInterceptor(fieldName, imageMulterOptions)));