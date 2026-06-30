import pino from 'pino'

/**
 * 结构化日志（JSON）。级别可用 LOG_LEVEL 覆盖。
 * 生产环境直接吐 JSON，便于平台日志系统采集。
 */
export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
})
