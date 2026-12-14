import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import { prisma } from '../index.js'

const SALT_ROUNDS = 10
const RESET_TOKEN_EXPIRY_HOURS = 1
const RESET_TOKEN_RATE_LIMIT_MINUTES = 15
const RESET_TOKEN_RATE_LIMIT_MAX = 3

export const VALID_ROLES = ['LANDLORD', 'TENANT', 'COLLABORATOR', 'SEEKER', 'ADMIN'] as const

export interface RegisterInput {
  email: string
  password: string
  fullName: string
  phone?: string
  avatarUrl?: string
  roles?: string[]
}

export interface LoginInput {
  email: string
  password: string
}

export interface AuthResult {
  user: {
    id: number
    email: string
    fullName: string
    phone?: string
    avatarUrl?: string
    roles: string[]
    status: string
  }
  token: string
}

export const SELF_SERVICE_ROLES = ['LANDLORD', 'TENANT', 'COLLABORATOR', 'SEEKER'] as const

export async function register(input: RegisterInput): Promise<AuthResult> {
  const { email, password, fullName, phone, avatarUrl } = input
  const rawRoles = input.roles === undefined ? ['LANDLORD'] : input.roles

  if (!email || !password || !fullName) {
    throw new Error('Missing required fields: email, password, fullName')
  }

  // Security: a visitor may only pick self-service roles. ADMIN (and any unknown role) can never be
  // claimed at sign-up; it is granted by an existing ADMIN through the role-management API (US-015).
  const roles = Array.isArray(rawRoles)
    ? Array.from(new Set(rawRoles.map((r) => String(r).trim().toUpperCase())))
    : []
  if (roles.length === 0 || roles.some((r) => !(SELF_SERVICE_ROLES as readonly string[]).includes(r))) {
    throw new Error(`Invalid roles: choose from ${SELF_SERVICE_ROLES.join(', ')}`)
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email)) {
    throw new Error('Invalid email format')
  }

  if (password.length < 8) {
    throw new Error('Password must be at least 8 characters')
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS)

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      fullName,
      phone: phone ?? null,
      avatarUrl: avatarUrl ?? null,
      roles: roles.join(','),
      status: 'ACTIVE',
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      avatarUrl: true,
      roles: true,
      status: true,
      tokenVersion: true,
      createdAt: true,
    },
  })

  const token = generateJwtToken(user.id, user.email, user.roles.split(','), user.tokenVersion)

  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone ?? undefined,
      avatarUrl: user.avatarUrl ?? undefined,
      roles: user.roles.split(','),
      status: user.status,
    },
    token,
  }
}

export async function login(input: LoginInput, requestInfo?: { userAgent?: string; ipAddress?: string }): Promise<AuthResult> {
  const { email, password } = input

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      fullName: true,
      phone: true,
      avatarUrl: true,
      roles: true,
      status: true,
      tokenVersion: true,
    },
  })

  if (!user) {
    throw new Error('Invalid email or password')
  }

  if (user.status !== 'ACTIVE') {
    throw new Error('Account is not active')
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash)
  if (!isPasswordValid) {
    throw new Error('Invalid email or password')
  }

  const token = generateJwtToken(user.id, user.email, user.roles.split(','), user.tokenVersion)

  // Create session record (US-019)
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
  await createSession({
    userId: user.id,
    sessionToken: token,
    userAgent: requestInfo?.userAgent,
    ipAddress: requestInfo?.ipAddress,
    expiresAt,
  })

  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone ?? undefined,
      avatarUrl: user.avatarUrl ?? undefined,
      roles: user.roles.split(','),
      status: user.status,
    },
    token,
  }
}

/** Increment tokenVersion — invalidates all existing JWTs for this user */
export async function invalidateTokens(userId: number): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { tokenVersion: { increment: 1 } },
  })
}

/** Logout: invalidate session by deleting it and incrementing tokenVersion */
export async function logout(userId: number, sessionToken: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    // Delete the current session
    await tx.session.deleteMany({
      where: { userId, sessionToken },
    })
    // Increment tokenVersion to invalidate the JWT
    await tx.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    })
  })
}

/** Session interfaces for US-019 */
export interface CreateSessionInput {
  userId: number
  sessionToken: string
  userAgent?: string
  ipAddress?: string
  deviceInfo?: string
  expiresAt: Date
}

export interface Session {
  id: string
  userId: number
  sessionToken: string
  userAgent?: string
  ipAddress?: string
  deviceInfo?: string
  expiresAt: Date
  createdAt: Date
}

/** Create a new session record */
export async function createSession(input: CreateSessionInput): Promise<Session> {
  const session = await prisma.session.create({
    data: {
      userId: input.userId,
      sessionToken: input.sessionToken,
      userAgent: input.userAgent ?? null,
      ipAddress: input.ipAddress ?? null,
      deviceInfo: input.deviceInfo ?? null,
      expiresAt: input.expiresAt,
    },
  })
  return {
    id: session.id,
    userId: session.userId,
    sessionToken: session.sessionToken,
    userAgent: session.userAgent ?? undefined,
    ipAddress: session.ipAddress ?? undefined,
    deviceInfo: session.deviceInfo ?? undefined,
    expiresAt: session.expiresAt,
    createdAt: session.createdAt,
  }
}

/** Get active sessions for a user */
export async function getUserSessions(userId: number): Promise<Session[]> {
  const now = new Date()
  const sessions = await prisma.session.findMany({
    where: {
      userId,
      expiresAt: { gte: now },
    },
    orderBy: { createdAt: 'desc' },
  })
  return sessions.map((s) => ({
    id: s.id,
    userId: s.userId,
    sessionToken: s.sessionToken,
    userAgent: s.userAgent ?? undefined,
    ipAddress: s.ipAddress ?? undefined,
    deviceInfo: s.deviceInfo ?? undefined,
    expiresAt: s.expiresAt,
    createdAt: s.createdAt,
  }))
}

/** Delete a specific session */
export async function deleteSession(sessionId: string): Promise<void> {
  // Keep the row as a revocation tombstone (expiresAt in the past): authMiddleware rejects any JWT whose
  // session row is expired/revoked, so the deleted session's token stops working immediately.
  await prisma.session.update({
    where: { id: sessionId },
    data: { expiresAt: new Date(0) },
  })
}

/**
 * Delete all sessions for a user ("log out everywhere", US-019).
 * Also bumps tokenVersion so every outstanding JWT of the account stops working immediately
 * (the auth middleware rejects tokens whose version no longer matches).
 */
export async function deleteUserSessions(userId: number): Promise<void> {
  await prisma.session.deleteMany({
    where: { userId },
  })
  await prisma.user.update({
    where: { id: userId },
    data: { tokenVersion: { increment: 1 } },
  })
}

/** Validate if a session token is still active */
export async function validateSession(sessionToken: string): Promise<boolean> {
  const now = new Date()
  const count = await prisma.session.count({
    where: {
      sessionToken,
      expiresAt: { gte: now },
    },
  })
  return count > 0
}

export async function getUserById(userId: number) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      avatarUrl: true,
      roles: true,
      status: true,
      createdAt: true,
    },
  })
}

/** Get user by email (for forgot password flow) */
export async function getUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      fullName: true,
      avatarUrl: true,
    },
  })
}

/** Generate a secure random token and store its hash */
export async function createResetPasswordToken(userId: number): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString('hex')
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex')

  // Delete any existing tokens for this user (only keep latest)
  await prisma.resetPasswordToken.deleteMany({
    where: { userId },
  })

  // Create new token valid for 1 hour
  await prisma.resetPasswordToken.create({
    data: {
      userId,
      token: hashedToken,
      expiresAt: new Date(Date.now() + RESET_TOKEN_EXPIRY_HOURS * 60 * 60 * 1000),
    },
  })

  return rawToken // Return raw token to send via email
}

/** Check rate limit for reset password requests */
export async function checkResetRateLimit(email: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, createdAt: true },
  })

  if (!user) {
    // Don't reveal email exists or not
    return
  }

  // Check if user requested too many times in rate limit window
  const since = new Date(Date.now() - RESET_TOKEN_RATE_LIMIT_MINUTES * 60 * 1000)
  const recentCount = await prisma.resetPasswordToken.count({
    where: {
      userId: user.id,
      createdAt: { gte: since },
    },
  })

  if (recentCount >= RESET_TOKEN_RATE_LIMIT_MAX) {
    throw new Error(`Too many reset requests. Please try again later.`)
  }
}

/** Validate reset token and return user ID if valid */
export async function validateResetToken(token: string): Promise<number | null> {
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex')

  const record = await prisma.resetPasswordToken.findFirst({
    where: {
      token: hashedToken,
      expiresAt: { gte: new Date() },
      usedAt: null,
    },
    include: { user: true },
  })

  if (!record || !record.user || record.user.status !== 'ACTIVE') {
    return null
  }

  return record.userId
}

/** Mark token as used and invalidate old JWTs */
export async function completePasswordReset(
  userId: number,
  newPassword: string
): Promise<void> {
  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS)

  await prisma.$transaction(async (tx) => {
    // Mark token as used
    await tx.resetPasswordToken.updateMany({
      where: { userId },
      data: { usedAt: new Date() },
    })

    // Update password
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash },
    })

    // Invalidate all existing JWTs
    await tx.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    })
  })
}

/** Update user profile (fullName, avatarUrl, phone) */
export async function updateUserProfile(userId: number, input: {
  fullName?: string
  avatarUrl?: string
  phone?: string | null
}): Promise<void> {
  const data: { fullName?: string; avatarUrl?: string | null; phone?: string | null } = {}
  if (input.fullName !== undefined) data.fullName = input.fullName
  if (input.avatarUrl !== undefined) data.avatarUrl = input.avatarUrl === '' ? null : input.avatarUrl
  if (input.phone !== undefined) data.phone = input.phone === '' ? null : input.phone

  await prisma.user.update({
    where: { id: userId },
    data,
  })
}

/** Change password for authenticated user */
export async function changeUserPassword(
  userId: number,
  currentPassword: string,
  newPassword: string,
  currentToken?: string,
  revokeOtherSessions = false
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true, status: true },
  })
  if (!user || user.status !== 'ACTIVE') {
    throw new Error('USER_NOT_FOUND')
  }

  const valid = await bcrypt.compare(currentPassword, user.passwordHash)
  if (!valid) {
    throw new Error('INVALID_CURRENT_PASSWORD')
  }

  const nextHash = await bcrypt.hash(newPassword, SALT_ROUNDS)
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: nextHash },
  })

  if (revokeOtherSessions) {
    await prisma.session.updateMany({
      where: {
        userId,
        ...(currentToken ? { NOT: { sessionToken: currentToken } } : {}),
      },
      data: { expiresAt: new Date(0) },
    })
  }
}

function generateJwtToken(userId: number, email: string, roles: string[], tokenVersion: number): string {
  const jwtSecret = process.env.JWT_SECRET
  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is not set')
  }

  return jwt.sign(
    { id: userId, email, roles, tokenVersion },
    jwtSecret,
    { expiresIn: 7 * 24 * 60 * 60, jwtid: crypto.randomUUID() } // unique per login so a single session can be revoked
  )
}

/** US-015: Update roles for a user account (ADMIN only via controller) */
export async function updateUserRoles(
  targetUserId: number,
  roles: string[],
  requesterRoles: string[]
): Promise<{ id: number; email: string; roles: string[] }> {
  if (!roles || roles.length === 0) {
    throw new Error('At least one role is required')
  }

  const invalidRoles = roles.filter((r) => !(VALID_ROLES as readonly string[]).includes(r))
  if (invalidRoles.length > 0) {
    throw new Error(`Invalid roles: ${invalidRoles.join(', ')}`)
  }

  // Only ADMIN can grant the ADMIN role
  if (roles.includes('ADMIN') && !requesterRoles.includes('ADMIN')) {
    throw new Error('Only ADMIN can assign the ADMIN role')
  }
  // Defence in depth: role management is ADMIN-only regardless of which route reaches this service
  if (!requesterRoles.includes('ADMIN')) {
    throw new Error('Only ADMIN can change user roles')
  }

  const user = await prisma.user.findUnique({ where: { id: targetUserId } })
  if (!user) {
    throw new Error('User not found')
  }

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: { roles: roles.join(',') },
    select: { id: true, email: true, roles: true },
  })

  return { ...updated, roles: updated.roles.split(',') }
}
