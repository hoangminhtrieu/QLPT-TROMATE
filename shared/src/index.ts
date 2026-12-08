// API Response Types
export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: {
    code: string
    message: string
  }
}

// User Roles
export enum UserRole {
  ADMIN = 'ADMIN',
  LANDLORD = 'LANDLORD',
  TENANT = 'TENANT',
  COLLABORATOR = 'COLLABORATOR',
  SEEKER = 'SEEKER'
}

// Common types will be added here as we build features
