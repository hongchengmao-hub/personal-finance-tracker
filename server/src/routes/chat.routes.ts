// AI assistant endpoints, mounted at /api/chat. All require login.
import { Router } from 'express';
import type { ChatModel } from '../ai/chatModel.js';
import { createChatController } from '../controllers/chat.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { chatRequestSchema, pendingActionSchema } from '../schemas/chat.schemas.js';

export function createChatRouter(model: ChatModel) {
  const chatController = createChatController(model);
  const router = Router();

  router.use(requireAuth);

  router.post('/', validate({ body: chatRequestSchema }), chatController.send);
  router.post('/confirm', validate({ body: pendingActionSchema }), chatController.confirm);

  return router;
}
