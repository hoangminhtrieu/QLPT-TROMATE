import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'

const prisma = new PrismaClient()
const SALT_ROUNDS = 10

export interface RegisterInput {
  email: string
  password: string
  fullName: string
  phone?: string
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
    roles: string[]
    status: string
  }
  token: string
}

/**
 * Register a new user with email and password
 */
export async function register(input: RegisterInput): Promise<AuthResult> {
  const { email, password, fullName, phone, roles = ['LANDLORD'] } = input

  // Validate required fields
  if (!email || !password || !fullName) {
    throw new Error('Missing required fields: email, password, fullName')
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email)) {
    throw new Error('Invalid email format')
  }

  // Validate password strength
  if (password.length < 8) {
    throw new Error('Password must be at least 8 characters')
  }

  // Hash password with bcrypt (cost factor 10)
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS)

  // Create user
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      fullName,
      phone: phone ?? null,
      roles: roles.join(','),
      status: 'ACTIVE',
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      roles: true,
      status: true,
      createdAt: true,
    },
  })

  // Generate JWT token
  const token = generateJwtToken(user.id, user.email, user.roles.split(','))

  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone ?? undefined,
      roles: user.roles.split(','),
      status: user.status,
    },
    token,
  }
}

/**
 * Authenticate user with email and password
 */
export async function login(input: LoginInput): Promise<AuthResult> {
  const { email, password } = input

  // Find user by email
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      fullName: true,
      phone: true,
      roles: true,
      status: true,
    },
  })

  if (!user) {
    throw new Error('Invalid email or password')
  }

  // Check if user is active
  if (user.status !== 'ACTIVE') {
    throw new Error('Account is not active')
  }

  // Verify password
  const isPasswordValid = await bcrypt.compare(password, user.passwordHash)
  if (!isPasswordValid) {
    throw new Error('Invalid email or password')
  }

  // Generate JWT token
  const token = generateJwtToken(user.id, user.email, user.roles.split(','))

  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone ?? undefined,
      roles: user.roles.split(','),
      status: user.status,
    },
    token,
  }
}

/**
 * Get user by ID
 */
export async function getUserById(userId: number) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      roles: true,
      status: true,
      createdAt: true,
    },
  })
}

/**
 * Generate JWT token
 */
function generateJwtToken(userId: number, email: string, roles: string[]): string {
  const jwtSecret = process.env.JWT_SECRET
  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is not set')
  }

  const expiresInSeconds = 7 * 24 * 60 * 60 // 7 days

  return jwt.sign(
    { id: userId, email, roles },
    jwtSecret,
    { expiresIn: expiresInSeconds }
  )
}
