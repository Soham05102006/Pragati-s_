import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import multer from "multer";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.resolve(currentDir, "../../uploads/course-thumbnails");
fs.mkdirSync(uploadDir, { recursive: true });

const allowedTypes = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadDir),
    filename: (_req, file, callback) => {
      const extension = allowedTypes.get(file.mimetype);
      callback(null, `${randomUUID()}${extension}`);
    },
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname || "").toLowerCase();
    if (
      !allowedTypes.has(file.mimetype) ||
      extension !== allowedTypes.get(file.mimetype)
    ) {
      const error = new Error("Thumbnail must be a JPEG, PNG, or WebP image");
      error.statusCode = 400;
      callback(error);
      return;
    }

    callback(null, true);
  },
}).single("thumbnail");

const uploadCourseThumbnail = (req, res, next) => {
  upload(req, res, (error) => {
    if (error?.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        success: false,
        message: "Thumbnail must be 2 MB or smaller",
      });
    }

    if (error?.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    if (error) return next(error);
    next();
  });
};

export default uploadCourseThumbnail;
