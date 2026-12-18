import express from "express";
import { chatWithAI } from "../controllers/aiController.js";

const router = express.Router();

// CaterPro AI Chat
router.post("/chat", chatWithAI);

export default router;
