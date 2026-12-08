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

export async function register(input: RegisterInput): Promise<AuthResult> {
  const { email, password, fullName, phone, roles = ['LANDLORD'] } = input

  if (!email || !password || !fullName) {
    throw new Error('Missing required fields: email, password, fullName')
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
      roles: user.roles.split(','),
      status: user.status,
    },
    token,
  }
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const { email, password } = input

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

/** Increment tokenVersion — invalidates all existing JWTs for this user */
export async function invalidateTokens(userId: number): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { tokenVersion: { increment: 1 } },
  })
}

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

function generateJwtToken(userId: number, email: string, roles: string[], tokenVersion: number): string {
  const jwtSecret = process.env.JWT_SECRET
  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is not set')
  }

  return jwt.sign(
    { id: userId, email, roles, tokenVersion },
    jwtSecret,
    { expiresIn: 7 * 24 * 60 * 60 }
  )
}
