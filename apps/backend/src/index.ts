import express, { Request, Response, NextFunction } from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import pinoHttp from 'pino-http'
import dotenv from 'dotenv'
import path from 'path'
import { sendError } from './utils/response'
import prisma from './lib/prisma'
import { logger } from './lib/logger'
import { AppError } from './utils/errors'
import articlesRouter from './routes/articles'
import authRouter from './routes/auth'
import tagsRouter from './routes/tags'
import uploadRouter from './routes/upload'
import seoRouter from './routes/seo'
import adminRouter from './routes/admin'
import albumsRouter from './routes/albums'
import thoughtsRouter from './routes/thoughts'

dotenv.config()

// Fail fast on missing required configuration
// ADMIN_EMAILS 不在此列：运行时 RBAC 走 DB role，该变量仅 scripts/（init/reset/backfill-admin）使用
const requiredEnvs = ['DATABASE_URL', 'JWT_SECRET', 'JWT_REFRESH_SECRET']
if (process.env.NODE_ENV === 'production') {
  requiredEnvs.push('CORS_ORIGIN')
}
const missingEnvs = requiredEnvs.filter(key => !process.env[key])
if (missingEnvs.length > 0) {
  console.error(`❌ Missing required environment variables: ${missingEnvs.join(', ')}`)
  process.exit(1)
}

// Reject weak/placeholder JWT secrets in production
if (process.env.NODE_ENV === 'production') {
  const weakSecrets = ['JWT_SECRET', 'JWT_REFRESH_SECRET'].filter(key => {
    const v = process.env[key] || ''
    return v.length < 32 || /your-|change|secret-key|placeholder/i.test(v)
  })
  if (weakSecrets.length > 0) {
    console.error(`❌ Weak or placeholder secrets (use strong random values): ${weakSecrets.join(', ')}`)
    process.exit(1)
  }
}

const app = express()
const PORT = process.env.PORT || 3001

// Behind Railway/Vercel proxy — trust the first hop so req.ip and rate-limit
// keys reflect the real client IP rather than the proxy's internal address
app.set('trust proxy', 1)

// Security headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // Allow serving uploaded images
  contentSecurityPolicy: false, // Managed by frontend
}))

// CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}))

// General rate limiter: 200 req/15min per IP
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests', message: 'Please try again later' },
})

// Strict limiter for auth endpoints: 10 req/15min per IP
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests', message: 'Too many login attempts, please try again later' },
})

app.use('/api/', generalLimiter)
app.use('/api/auth/', authLimiter)

app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

// Structured request logging (pino-http attaches req.log + logs each request)
app.use(pinoHttp({ logger }))

// Static files serving
app.use('/uploads', express.static(path.join(process.cwd(), 'public', 'uploads')))
app.use(express.static(path.join(process.cwd(), 'public')))

// Health check — reflects DB connectivity (readiness), not just liveness
app.get('/api/health', async (req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`
    res.json({ status: 'ok', timestamp: new Date().toISOString() })
  } catch {
    res.status(503).json({ status: 'error', timestamp: new Date().toISOString() })
  }
})

// Routes
app.use('/api/auth', authRouter)
app.use('/api/articles', articlesRouter)
app.use('/api/tags', tagsRouter)
app.use('/api/upload', uploadRouter)
app.use('/api/admin', adminRouter)
app.use('/api/albums', albumsRouter)
app.use('/api/thoughts', thoughtsRouter)
app.use('/', seoRouter)

// 404 handler
app.use((req: Request, res: Response) => {
  sendError(res, 'Not Found', `Route ${req.path} not found`, 404)
})

// Global error handling middleware (4-arg arity required for Express to treat as error handler)
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  const e = err as {
    name?: string
    message?: string
    code?: string
    errors?: Array<{ path: (string | number)[]; message: string }>
  }

  // Safe logging — avoid util.inspect crashing on complex Zod/Prisma error objects
  try {
    console.error('[Error]', e?.name, e?.message, e?.code, e?.errors?.[0])
  } catch {
    console.error('[Error] (could not format error)')
  }

  // Handle Prisma errors
  if (e.code === 'P2025') {
    return sendError(res, 'Not Found', 'Resource not found', 404)
  }

  if (e.code === 'P2002') {
    return sendError(res, 'Conflict', 'Unique constraint violation', 409)
  }

  // Handle custom AppError
  if (err instanceof AppError) {
    return sendError(res, err.error || err.name, err.message, err.statusCode)
  }

  // Handle validation errors
  if (e.name === 'ZodError') {
    const message = (e.errors ?? []).map((er) => `${er.path.join('.')}: ${er.message}`).join(', ')
    return sendError(res, 'Validation Error', message, 400)
  }

  // Default error — hide internals in production
  const message = process.env.NODE_ENV === 'production'
    ? 'An unexpected error occurred'
    : e.message || 'An unexpected error occurred'
  sendError(res, 'Internal Server Error', message, 500)
})

// Start server
const server = app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`)
  console.log(`📝 Environment: ${process.env.NODE_ENV || 'development'}`)
})

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n📛 Shutting down gracefully...')
  server.close(async () => {
    await prisma.$disconnect()
    console.log('✅ Server closed')
    process.exit(0)
  })
})

process.on('SIGTERM', async () => {
  console.log('\n📛 Shutting down gracefully...')
  server.close(async () => {
    await prisma.$disconnect()
    console.log('✅ Server closed')
    process.exit(0)
  })
})

export { app, prisma }
