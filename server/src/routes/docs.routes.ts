// API docs, mounted at /api/docs:
//   /api/docs               interactive Swagger UI (try requests in the browser)
//   /api/docs/openapi.json  the raw OpenAPI document (e.g. to generate a client)
import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { buildOpenApiDocument } from '../docs/openapi.js';

// Built once at startup; it only changes when the code does.
const openApiDocument = buildOpenApiDocument();

export const docsRouter = Router();

docsRouter.get('/openapi.json', (_req, res) => {
  res.json(openApiDocument);
});
docsRouter.use('/', swaggerUi.serve, swaggerUi.setup(openApiDocument));
