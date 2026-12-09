import { prisma } from '../index.js';

export interface AuditLogInput {
  userId: number;
  action: string;
  resource: string;
  resourceId?: number;
  changes?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}

export interface AuditLogFilter {
  userId?: number;
  action?: string;
  resource?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

/**
 * Log a sensitive permission change to the audit trail
 */
export async function logAuditEvent(input: AuditLogInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: input.userId,
        action: input.action,
        resource: input.resource,
        resourceId: input.resourceId,
        changes: input.changes ? JSON.stringify(input.changes) : null,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
    });
  } catch (error) {
    // Log to system logger, don't throw to avoid breaking the transaction
    console.error('Failed to log audit event:', error);
  }
}

/**
 * Get audit logs with optional filters and pagination
 */
export async function getAuditLogs(filter: AuditLogFilter) {
  const { userId, action, resource, startDate, endDate, limit = 50, offset = 0 } = filter;
  const pageSize = Math.min(limit, 100);

  const where: any = {};
  if (userId) where.userId = userId;
  if (action) where.action = action;
  if (resource) where.resource = resource;

  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = startDate;
    if (endDate) where.createdAt.lte = endDate;
  }

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: pageSize,
      skip: offset,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    logs: logs.map((log: any) => ({
      id: log.id,
      userId: log.userId,
      action: log.action,
      resource: log.resource,
      resourceId: log.resourceId,
      changes: log.changes ? JSON.parse(log.changes) : null,
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      createdAt: log.createdAt,
    })),
    total,
    limit: pageSize,
    offset,
  };
}

/**
 * Get audit logs for a specific resource owner
 * Used to verify user has permission to view logs
 */
export async function getAuditLogsForOwner(ownerId: number, filter: AuditLogFilter) {
  return getAuditLogs({
    ...filter,
    userId: ownerId,
  });
}
