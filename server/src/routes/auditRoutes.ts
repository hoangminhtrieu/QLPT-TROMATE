import { Router } from 'express';
import { getAuditLogsController } from '../controllers/auditController.js';
import { authMiddleware, roleMiddleware } from '../middleware/authMiddleware.js';

const router = Router();

/**
 * GET /api/v1/audit-logs
 * Get audit logs (ADMIN only)
 * Query params:
 *   - action: filter by action (e.g., ROLE_ASSIGNED)
 *   - resource: filter by resource type (e.g., user, collaborator)
 *   - startDate: filter by start date (ISO format)
 *   - endDate: filter by end date (ISO format)
 *   - limit: pagination limit (default 50, max 100)
 *   - offset: pagination offset (default 0)
 */
router.get('/', authMiddleware, roleMiddleware(['ADMIN']), getAuditLogsController);

export default router;
