# Security Rules — TrọMate

## Authentication & Authorization

### 1. Authentication Requirements

**Password Security**:
- Hash passwords with bcrypt (cost factor ≥ 10)
- Minimum length: 8 characters
- Never log or display passwords
- Never return password hashes in API responses

**Session Management**:
- Use JWT stored in httpOnly cookies (not localStorage)
- Session expiration: 7 days (configurable)
- Refresh token rotation on each use
- Logout must invalidate tokens server-side

**Password Reset**:
- Reset tokens: single-use, expire in 1 hour
- Send reset link via email (not SMS without verification)
- Old tokens must be invalidated after successful reset

### 2. Authorization Rules

**Role-Based Access Control (RBAC)**:
- Roles: `ADMIN`, `LANDLORD`, `TENANT`, `COLLABORATOR`, `SEEKER`
- One user can have multiple roles
- Check permissions on every protected endpoint

**Resource Ownership**:
```typescript
// ✅ Always verify ownership
const house = await prisma.house.findFirst({
  where: { 
    id: houseId, 
    ownerId: req.user.id 
  }
});
if (!house) {
  return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied' } });
}
```

**Permission Matrix**:
- `LANDLORD`: Full access to their own houses, rooms, contracts, invoices
- `COLLABORATOR`: Read-only access to assigned house's room inventory (NO access to contracts, invoices, tenant PII)
- `TENANT`: Read-only access to their own contracts and invoices
- `ADMIN`: Full system access (use sparingly)

### 3. Input Validation

**Server-Side Validation (Mandatory)**:
- Validate ALL incoming data (never trust client)
- Use validation library (Zod, Joi, or express-validator)
- Sanitize inputs to prevent injection attacks

**Example**:
```typescript
const createRoomSchema = z.object({
  houseId: z.number().int().positive(),
  roomNumber: z.string().min(1).max(50),
  monthlyRent: z.number().positive(),
  area: z.number().positive().optional(),
});

// Validate before processing
const result = createRoomSchema.safeParse(req.body);
if (!result.success) {
  return res.status(400).json({ 
    success: false, 
    error: { code: 'VALIDATION_ERROR', message: result.error.errors } 
  });
}
```

**SQL Injection Prevention**:
- ✅ Use Prisma queries (parameterized by default)
- ❌ Never concatenate user input into raw SQL

**XSS Prevention**:
- Sanitize HTML input if accepting rich text
- Escape output in frontend (React does this by default)
- Set `Content-Security-Policy` header

### 4. Rate Limiting & Brute Force Protection

**Login Endpoint**:
- Max 5 failed attempts per IP per 15 minutes
- Max 10 failed attempts per email per hour
- Temporary account lock after 10 failed attempts

**Password Reset**:
- Max 3 requests per email per hour
- Max 10 requests per IP per hour

**API Rate Limits**:
- Authenticated: 100 requests/minute
- Unauthenticated: 20 requests/minute
- Higher limits for specific endpoints as needed

**Implementation**:
```typescript
import rateLimit from 'express-rate-limit';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  message: 'Too many login attempts, please try again later'
});

app.post('/api/v1/auth/login', loginLimiter, loginController);
```

### 5. Data Protection

**Sensitive Data Classification**:

**Level 1 - Highly Sensitive**:
- CCCD (National ID) numbers
- Financial account numbers
- Password hashes
- **Storage**: Encrypted at rest, access logged
- **Access**: Only authorized roles, with audit trail

**Level 2 - Personal Data**:
- Full name, phone number, email
- Addresses, date of birth
- **Storage**: Protected database, access-controlled
- **Access**: Owner + authorized staff only

**Level 3 - Business Data**:
- Contract terms, invoices, payment records
- Room details, pricing
- **Storage**: Standard database protection
- **Access**: Owner, tenant (for their own data)

**Level 4 - Public Data**:
- Listing descriptions, public reviews
- Aggregated statistics (no PII)
- **Storage**: Can be cached, indexed
- **Access**: Public API

**Encryption**:
- TLS 1.2+ for all HTTP traffic (HTTPS only in production)
- Encrypt CCCD and sensitive documents before storing
- Never store credit card data (use payment gateway)

### 6. File Upload Security

**Allowed File Types**:
- Images: `jpg`, `jpeg`, `png`, `webp` (max 5MB each)
- Documents: `pdf` (max 10MB)

**Upload Validation**:
```typescript
// Check MIME type, not just extension
import fileType from 'file-type';

const buffer = await file.buffer();
const type = await fileType.fromBuffer(buffer);

if (!['image/jpeg', 'image/png', 'image/webp'].includes(type?.mime)) {
  throw new Error('Invalid file type');
}
```

**Storage**:
- Store uploads outside webroot
- Serve via dedicated route with access control
- Scan for malware if possible (integrate antivirus)
- Generate unique filenames (UUID), never use user-provided names directly

### 7. API Security

**CORS Configuration**:
```typescript
// Development: allow frontend dev server
// Production: allow only production domain
const corsOptions = {
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
};
```

**Security Headers**:
```typescript
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"], // Tailwind requires unsafe-inline
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));
```

**Request Size Limits**:
```typescript
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
```

### 8. Business Logic Security

**Critical Business Rules** (must be enforced server-side):

1. **No Overlapping Active Contracts**:
   ```typescript
   // Before activating contract, check for conflicts
   const existing = await prisma.contract.findFirst({
     where: {
       roomId: newContract.roomId,
       status: 'ACTIVE',
       OR: [
         { endDate: { gte: newContract.startDate } },
         { endDate: null }, // Open-ended contract
       ],
     },
   });
   if (existing) {
     throw new Error('Room already has an active contract');
   }
   ```

2. **Invoice Immutability**:
   ```typescript
   // Prevent editing issued invoices
   if (invoice.status === 'ISSUED' && req.body.amount) {
     throw new Error('Cannot modify issued invoice');
   }
   ```

3. **Payment Verification**:
   ```typescript
   // Scanning VietQR ≠ payment confirmed
   // Landlord must manually verify bank transaction
   // Never auto-mark PAID based on client action alone
   ```

4. **Collaborator Access Restrictions**:
   ```typescript
   // Collaborators can see room inventory, NOT tenant data
   const hasAccess = await prisma.houseCollaborator.findFirst({
     where: { userId: req.user.id, houseId: houseId }
   });
   if (hasAccess && req.path.includes('/contracts')) {
     return res.status(403).json({ error: 'Collaborators cannot access contracts' });
   }
   ```

### 9. Logging & Monitoring

**Security Event Logging**:
- Failed login attempts (IP, timestamp, username)
- Permission changes (who, what, when)
- Access to sensitive data (CCCD views, financial reports)
- Failed authorization attempts (403 responses)

**Log Format**:
```typescript
logger.security({
  event: 'FAILED_LOGIN',
  ip: req.ip,
  email: req.body.email,
  timestamp: new Date(),
});
```

**What NOT to Log**:
- Passwords (even hashed)
- Full CCCD numbers
- Credit card numbers
- Session tokens

### 10. Environment & Secrets Management

**Environment Variables**:
```bash
# .env.example (commit this)
DATABASE_URL="mysql://user:password@localhost:3306/tromate_dev"
JWT_SECRET="your-secret-key-here"
NODE_ENV="development"

# .env (DO NOT COMMIT)
DATABASE_URL="mysql://real_user:real_pass@localhost:3306/tromate_prod"
JWT_SECRET="actual-secret-production-key"
NODE_ENV="production"
```

**Secret Rotation**:
- Rotate JWT secrets every 90 days
- Use different secrets for dev/staging/production
- Store production secrets in secure vault (not in code)

### 11. Dependency Security

**Package Management**:
```bash
# Check for vulnerabilities
npm audit

# Fix automatically if safe
npm audit fix

# Review critical vulnerabilities
npm audit --audit-level=critical
```

**Allowed Package Sources**:
- npm registry only (no untrusted registries)
- Review dependencies before adding new ones
- Keep dependencies up to date (security patches)

### 12. Prohibited Actions

1. ❌ Storing secrets in code or git
2. ❌ Using `eval()` or `Function()` with user input
3. ❌ Disabling security middleware in production
4. ❌ Exposing stack traces to clients
5. ❌ Trusting client-side validation alone
6. ❌ Logging sensitive data (passwords, tokens, CCCD)
7. ❌ Allowing SQL injection via raw queries
8. ❌ Using weak JWT secrets (< 32 characters)
9. ❌ Storing passwords in plaintext or reversible encryption
10. ❌ Giving Collaborators access to tenant financial data

### 13. Incident Response

**If a security breach is suspected**:
1. Document what was observed
2. Notify the team immediately
3. Do NOT make changes without coordination
4. Preserve logs and evidence
5. Follow the incident response plan (to be created)

### 14. Testing Security

**Security Test Cases**:
- Authorization bypass attempts
- SQL injection attempts
- XSS payload injection
- CSRF token validation
- Rate limit enforcement
- File upload restrictions

**Example Test**:
```typescript
describe('Authorization', () => {
  it('should deny access to other user\'s houses', async () => {
    const response = await request(app)
      .get('/api/v1/houses/999') // House owned by another user
      .set('Authorization', `Bearer ${userToken}`);
    
    expect(response.status).toBe(403);
  });
});
```

## References

- OWASP Top 10: https://owasp.org/www-project-top-ten/
- Master Plan: `docs/requirements/MASTER_PLAN.md`
- Business Rules: `CLAUDE.md` section 6
