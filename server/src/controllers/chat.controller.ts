// HTTP layer for /api/chat. validate() has already checked the body.
//
// Unlike the other controllers, these are built by a function that receives the AI
// model. createApp() passes the real Gemini model; tests pass a fake one.
import type { Request, Response } from 'express';
import type { ChatModel } from '../ai/chatModel.js';
import { getUserId } from '../middleware/requireAuth.js';
import type { ChatRequest, PendingAction } from '../schemas/chat.schemas.js';
import * as chatService from '../services/chat.service.js';

export function createChatController(model: ChatModel) {
  return {
    // POST /api/chat -> { reply, pendingAction, remainingToday }
    async send(req: Request, res: Response) {
      const { messages } = req.body as ChatRequest;
      const result = await chatService.sendMessage(model, getUserId(req), messages);
      res.json(result);
    },

    // POST /api/chat/confirm -> 201 with the saved transaction or budget
    async confirm(req: Request, res: Response) {
      const result = await chatService.confirmAction(getUserId(req), req.body as PendingAction);
      res.status(201).json(result);
    },
  };
}
