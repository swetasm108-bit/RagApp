
import multer from "multer";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";
import { Request } from "express";
import { AuthRequest } from "../middleware/authMiddleware";

const storage = multer.diskStorage({
  destination: (req: Request, file, cb) => {
    const authReq = req as AuthRequest;
    const userId = authReq.user?.userId;

    if (!userId) {
      return cb(new Error("User authentication required"), "");
    }

    const userFolder = path.join(
      process.cwd(),
      "uploads",
      String(userId)
    );

    fs.mkdirSync(userFolder, { recursive: true });

    cb(null, userFolder);
  },

  filename: (_req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const uniqueName = `${randomUUID()}${extension}`;

    cb(null, uniqueName);
  },
});

const allowedExtensions = [".pdf", ".docx", ".txt", ".md"];

const allowedMimeTypes = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
  "application/octet-stream",
];

function fileFilter(
  _req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) {
  const extension = path.extname(file.originalname).toLowerCase();

  if (
    allowedExtensions.includes(extension) &&
    allowedMimeTypes.includes(file.mimetype)
  ) {
    cb(null, true);
  } else {
    cb(new Error("Only PDF, DOCX, TXT and MD files are allowed."));
  }
}

export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});
