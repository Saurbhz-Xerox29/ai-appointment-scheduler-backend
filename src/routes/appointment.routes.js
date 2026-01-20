import express from "express";
import fs from "fs";
import path from "path";
import multer from "multer";

import { parseAppointment } from "../controllers/appointment.controller.js";

const router = express.Router();
const uploadsDir = path.resolve(process.cwd(), "uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

const upload = multer({ dest: uploadsDir });
router.post("/parse", upload.single("file"), parseAppointment);

export default router;
