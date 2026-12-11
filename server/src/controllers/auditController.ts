import { Request, Response } from 'express';
import { getAuditLogs } from '../services/auditService.js';

export const getAuditLogsController = async (req: Request, res: Response): Promise<void> => {
  try {
    // Parse query parameters
    const { action, resource, startDate, endDate, limit = '50', offset = '0' } = req.query;

    // Validate pagination parameters
    const parsedLimit = Math.min(parseInt(limit as string, 10) || 50, 100);
    const parsedOffset = Math.max(parseInt(offset as string, 10) || 0, 0);

    if (parsedLimit < 1) {
      res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_PAGINATION',
          message: 'limit must be at least 1',
        },
      });
      return;
    }

    // Build filter
    const filter: any = {
      limit: parsedLimit,
      offset: parsedOffset,
    };

    if (action && typeof action === 'string') {
      filter.action = action;
    }
    if (resource && typeof resource === 'string') {
      filter.resource = resource;
    }

    // Parse date filters
    if (startDate && typeof startDate === 'string') {
      const parsedStartDate = new Date(startDate);
      if (!Number.isNaN(parsedStartDate.getTime())) {
        filter.startDate = parsedStartDate;
      }
    }

    if (endDate && typeof endDate === 'string') {
      const parsedEndDate = new Date(endDate);
      if (!Number.isNaN(parsedEndDate.getTime())) {
        filter.endDate = parsedEndDate;
      }
    }

    // Check authorization: only ADMIN can view all audit logs
    // For now, restrict to ADMIN role
    const user = (req as any).user;
    // JWT payload carries roles as an array (older callers/tests used a comma-separated string)
    const rawRoles = user?.roles as unknown;
    const userRoles: string[] = Array.isArray(rawRoles)
      ? (rawRoles as string[])
      : typeof rawRoles === 'string'
        ? rawRoles.split(',')
        : [];
    if (!userRoles.includes('ADMIN')) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Only ADMIN can view audit logs',
        },
      });
      return;
    }

    const result = await getAuditLogs(filter);

    res.json({
      success: true,
      data: {
        logs: result.logs,
        pagination: {
          limit: result.limit,
          offset: result.offset,
          total: result.total,
        },
      },
    });
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch audit logs',
      },
    });
  }
};
