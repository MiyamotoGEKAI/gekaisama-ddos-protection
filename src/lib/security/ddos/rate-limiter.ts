import { db } from '@/lib/db'

export interface RateLimitRule {
  id: string
  name: string
  endpoint: string
  maxRequests: number
  timeWindow: number // in seconds
  action: 'BLOCK' | 'THROTTLE' | 'CAPTCHA' | 'LOG'
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export interface TrafficShapingRule {
  id: string
  name: string
  sourceIp?: string
  endpoint?: string
  maxBandwidth: number // in Mbps
  maxConnections: number
  priority: number // 1-10, higher = higher priority
  action: 'SHAPE' | 'QUEUE' | 'DROP'
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export interface RateLimitResult {
  isLimited: boolean
  remainingRequests: number
  resetTime: Date
  action: 'ALLOW' | 'BLOCK' | 'THROTTLE' | 'CAPTCHA'
  reason?: string
}

export class RateLimiter {
  private static instance: RateLimiter
  private requestCounts = new Map<string, { count: number; resetTime: number }>()
  private connectionCounts = new Map<string, { count: number; resetTime: number }>()
  private cleanupInterval: NodeJS.Timeout | null = null

  public static getInstance(): RateLimiter {
    if (!RateLimiter.instance) {
      RateLimiter.instance = new RateLimiter()
    }
    return RateLimiter.instance
  }

  constructor() {
    this.startCleanup()
  }

  async checkRateLimit(
    sourceIp: string,
    endpoint: string,
    userAgent?: string
  ): Promise<RateLimitResult> {
    // Check if IP is already blocked
    const blockedIp = await db.blockedIp.findFirst({
      where: { ip: sourceIp, isActive: true }
    })

    if (blockedIp) {
      return {
        isLimited: true,
        remainingRequests: 0,
        resetTime: blockedIp.expiresAt || new Date(Date.now() + 3600000),
        action: 'BLOCK',
        reason: `IP blocked: ${blockedIp.reason}`
      }
    }

    // Get rate limit rules for this endpoint
    const rules = await this.getRateLimitRules(endpoint)
    
    // Check each rule
    for (const rule of rules) {
      if (!rule.isActive) continue

      const key = this.getRequestKey(sourceIp, endpoint, rule.id)
      const result = await this.checkRule(key, rule)
      
      if (result.isLimited) {
        // Log the rate limit violation
        await this.logRateLimitViolation(sourceIp, endpoint, rule, result)
        
        // Auto-block for severe violations
        if (rule.severity === 'CRITICAL' || rule.action === 'BLOCK') {
          await this.autoBlockIP(sourceIp, rule)
        }
        
        return result
      }
    }

    // Check connection limits
    const connectionResult = await this.checkConnectionLimit(sourceIp)
    if (connectionResult.isLimited) {
      return connectionResult
    }

    return {
      isLimited: false,
      remainingRequests: 1000, // Default high limit
      resetTime: new Date(Date.now() + 60000),
      action: 'ALLOW'
    }
  }

  private async getRateLimitRules(endpoint: string): Promise<RateLimitRule[]> {
    // In a real implementation, these would be stored in the database
    // For now, we'll return some default rules
    return [
      {
        id: 'default-global',
        name: 'Global Rate Limit',
        endpoint: '*',
        maxRequests: 1000,
        timeWindow: 60, // 1 minute
        action: 'THROTTLE',
        severity: 'MEDIUM',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'api-strict',
        name: 'API Strict Limit',
        endpoint: '/api/',
        maxRequests: 100,
        timeWindow: 60, // 1 minute
        action: 'BLOCK',
        severity: 'HIGH',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: 'auth-limit',
        name: 'Authentication Limit',
        endpoint: '/api/auth',
        maxRequests: 5,
        timeWindow: 300, // 5 minutes
        action: 'BLOCK',
        severity: 'CRITICAL',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ].filter(rule => rule.endpoint === '*' || endpoint.startsWith(rule.endpoint))
  }

  private async checkRule(key: string, rule: RateLimitRule): Promise<RateLimitResult> {
    const now = Date.now()
    const record = this.requestCounts.get(key)

    if (!record || now > record.resetTime) {
      // Reset counter
      this.requestCounts.set(key, {
        count: 1,
        resetTime: now + (rule.timeWindow * 1000)
      })
      
      return {
        isLimited: false,
        remainingRequests: rule.maxRequests - 1,
        resetTime: new Date(now + (rule.timeWindow * 1000)),
        action: 'ALLOW'
      }
    }

    if (record.count >= rule.maxRequests) {
      return {
        isLimited: true,
        remainingRequests: 0,
        resetTime: new Date(record.resetTime),
        action: rule.action,
        reason: `Rate limit exceeded: ${rule.name}`
      }
    }

    // Increment counter
    record.count++
    this.requestCounts.set(key, record)

    return {
      isLimited: false,
      remainingRequests: rule.maxRequests - record.count,
      resetTime: new Date(record.resetTime),
      action: 'ALLOW'
    }
  }

  private async checkConnectionLimit(sourceIp: string): Promise<RateLimitResult> {
    const key = `conn:${sourceIp}`
    const now = Date.now()
    const record = this.connectionCounts.get(key)
    const maxConnections = 100 // Max concurrent connections per IP

    if (!record || now > record.resetTime) {
      this.connectionCounts.set(key, {
        count: 1,
        resetTime: now + 60000 // 1 minute window
      })
      
      return {
        isLimited: false,
        remainingRequests: maxConnections - 1,
        resetTime: new Date(now + 60000),
        action: 'ALLOW'
      }
    }

    if (record.count >= maxConnections) {
      return {
        isLimited: true,
        remainingRequests: 0,
        resetTime: new Date(record.resetTime),
        action: 'BLOCK',
        reason: 'Connection limit exceeded'
      }
    }

    record.count++
    this.connectionCounts.set(key, record)

    return {
      isLimited: false,
      remainingRequests: maxConnections - record.count,
      resetTime: new Date(record.resetTime),
      action: 'ALLOW'
    }
  }

  private getRequestKey(sourceIp: string, endpoint: string, ruleId: string): string {
    return `${sourceIp}:${endpoint}:${ruleId}`
  }

  private async logRateLimitViolation(
    sourceIp: string,
    endpoint: string,
    rule: RateLimitRule,
    result: RateLimitResult
  ) {
    try {
      await db.securityEvent.create({
        data: {
          type: 'RATE_LIMIT_VIOLATION',
          severity: rule.severity,
          source: sourceIp,
          target: endpoint,
          description: `Rate limit violation: ${rule.name}`,
          details: JSON.stringify({
            ruleId: rule.id,
            action: result.action,
            reason: result.reason
          })
        }
      })
    } catch (error) {
      console.error('Error logging rate limit violation:', error)
    }
  }

  private async autoBlockIP(sourceIp: string, rule: RateLimitRule) {
    try {
      const expiresAt = new Date(Date.now() + 3600000) // 1 hour block
      
      await db.blockedIp.upsert({
        where: { ip: sourceIp },
        update: {
          reason: `Auto-blocked: ${rule.name}`,
          severity: rule.severity,
          blockedBy: 'AUTO',
          expiresAt,
          isActive: true
        },
        create: {
          ip: sourceIp,
          reason: `Auto-blocked: ${rule.name}`,
          severity: rule.severity,
          blockedBy: 'AUTO',
          expiresAt,
          isActive: true
        }
      })

      // Log the auto-block event
      await db.securityEvent.create({
        data: {
          type: 'AUTO_BLOCK',
          severity: rule.severity,
          source: sourceIp,
          target: 'SYSTEM',
          description: 'IP auto-blocked due to rate limit violation',
          details: JSON.stringify({
            ruleId: rule.id,
            ruleName: rule.name,
            expiresAt
          })
        }
      })
    } catch (error) {
      console.error('Error auto-blocking IP:', error)
    }
  }

  async createRateLimitRule(rule: Omit<RateLimitRule, 'id' | 'createdAt' | 'updatedAt'>): Promise<RateLimitRule> {
    // In a real implementation, this would be stored in the database
    const newRule: RateLimitRule = {
      ...rule,
      id: `rule_${Date.now()}`,
      createdAt: new Date(),
      updatedAt: new Date()
    }

    return newRule
  }

  async createTrafficShapingRule(rule: Omit<TrafficShapingRule, 'id' | 'createdAt' | 'updatedAt'>): Promise<TrafficShapingRule> {
    // In a real implementation, this would be stored in the database
    const newRule: TrafficShapingRule = {
      ...rule,
      id: `shape_${Date.now()}`,
      createdAt: new Date(),
      updatedAt: new Date()
    }

    return newRule
  }

  async getTrafficShapingDecision(sourceIp: string, endpoint: string): Promise<{
    action: 'ALLOW' | 'SHAPE' | 'QUEUE' | 'DROP'
    bandwidthLimit?: number
    priority?: number
    reason?: string
  }> {
    // Check if IP is blocked
    const blockedIp = await db.blockedIp.findFirst({
      where: { ip: sourceIp, isActive: true }
    })

    if (blockedIp) {
      return {
        action: 'DROP',
        reason: `IP blocked: ${blockedIp.reason}`
      }
    }

    // Get current traffic for this IP
    const timeWindow = new Date(Date.now() - 60000) // 1 minute
    const recentTraffic = await db.networkTraffic.findMany({
      where: {
        sourceIp,
        timestamp: { gte: timeWindow }
      }
    })

    const totalBytes = recentTraffic.reduce((sum, t) => sum + t.bytesSent + t.bytesReceived, 0)
    const bandwidthMbps = (totalBytes * 8) / (60 * 1000000) // Convert to Mbps

    // Apply traffic shaping rules
    if (bandwidthMbps > 10) { // 10 Mbps threshold
      return {
        action: 'SHAPE',
        bandwidthLimit: 5, // Limit to 5 Mbps
        priority: 1,
        reason: 'High bandwidth usage detected'
      }
    }

    if (recentTraffic.length > 1000) { // High request rate
      return {
        action: 'QUEUE',
        priority: 2,
        reason: 'High request rate detected'
      }
    }

    return {
      action: 'ALLOW',
      reason: 'Normal traffic'
    }
  }

  private startCleanup() {
    // Clean up expired counters every minute
    this.cleanupInterval = setInterval(() => {
      const now = Date.now()
      
      // Clean up request counters
      for (const [key, record] of this.requestCounts.entries()) {
        if (now > record.resetTime) {
          this.requestCounts.delete(key)
        }
      }
      
      // Clean up connection counters
      for (const [key, record] of this.connectionCounts.entries()) {
        if (now > record.resetTime) {
          this.connectionCounts.delete(key)
        }
      }
    }, 60000)
  }

  destroy() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval)
    }
    this.requestCounts.clear()
    this.connectionCounts.clear()
  }

  async getStatistics() {
    const now = Date.now()
    let activeRules = 0
    let totalViolations = 0

    for (const [key, record] of this.requestCounts.entries()) {
      if (record.count > 0) {
        activeRules++
      }
    }

    // Get violation count from database
    try {
      const violations = await db.securityEvent.count({
        where: {
          type: 'RATE_LIMIT_VIOLATION',
          timestamp: { gte: new Date(now - 3600000) } // Last hour
        }
      })
      totalViolations = violations
    } catch (error) {
      console.error('Error getting violation statistics:', error)
    }

    return {
      activeRules,
      totalViolations,
      memoryUsage: {
        requestCounters: this.requestCounts.size,
        connectionCounters: this.connectionCounts.size
      }
    }
  }
}