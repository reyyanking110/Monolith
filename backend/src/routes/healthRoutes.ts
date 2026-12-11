import { Router } from 'express';
import type { DatabaseAdapter } from '../db/client.js';

export function createHealthRouter(db: DatabaseAdapter): Router {
  const router = Router();

  router.get('/health', async (_req, res, next) => {
    try {
      await db.query('SELECT 1 AS ok');
      res.status(200).json({
        success: true,
        data: {
          status: 'ok',
          database: db.driver,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
