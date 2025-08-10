import { db } from '@/lib/db'
import { ThreatScoringEngine, ThreatAssessment } from './threat-scoring'

export interface BlockRule {
  id: string
  ip: string
  reason: string
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  blockedAt: Date
  expiresAt?: Date
  isActive: boolean
  blockedBy: 'AUTO' | 'MANUAL'
}

export interface BlockRequest {
  ip: string
  reason: string
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  duration?: number // in minutes, undefined for permanent
  requestedBy: 'AUTO' | 'MANUAL'
}

export class IPBlocker {
  private static instance: IPBlocker
  private blockedIPs: Set<string> = new Set()
  private blockRules: Map<string, BlockRule> = new Map()

  static getInstance(): IPBlocker {
    if (!IPBlocker.instance) {
      IPBlocker.instance = new IPBlocker()
    }
    return IPBlocker.instance
  }

  constructor() {
    this.initializeBlockList()
  }

  private async initializeBlockList(): Promise<void> {
    try {
      const blockedIPs = await db.blockedIp.findMany({
        where: { isActive: true }
      })

      blockedIPs.forEach(ip => {
        this.blockedIPs.add(ip.ip)
        this.blockRules.set(ip.ip, {
          id: ip.id,
          ip: ip.ip,
          reason: ip.reason,
          severity: ip.severity as any,
          blockedAt: ip.blockedAt,
          expiresAt: ip.expiresAt || undefined,
          isActive: ip.isActive,
          blockedBy: ip.blockedBy as any
        })
      })

      // Set up expiration check
      setInterval(() => this.checkExpiredBlocks(), 60000) // Check every minute
    } catch (error) {
      console.error('Error initializing block list:', error)
    }
  }

  async blockIP(request: BlockRequest): Promise<boolean> {
    try {
      // Check if IP is already blocked
      if (this.isBlocked(request.ip)) {
        console.log(`IP ${request.ip} is already blocked`)
        return false
      }

      const expiresAt = request.duration 
        ? new Date(Date.now() + request.duration * 60 * 1000) 
        : undefined

      // Create block record in database
      const blockedIP = await db.blockedIp.create({
        data: {
          ip: request.ip,
          reason: request.reason,
          severity: request.severity,
          blockedBy: request.requestedBy,
          expiresAt
        }
      })

      // Update in-memory cache
      this.blockedIPs.add(request.ip)
      this.blockRules.set(request.ip, {
        id: blockedIP.id,
        ip: request.ip,
        reason: request.reason,
        severity: request.severity,
        blockedAt: blockedIP.blockedAt,
        expiresAt,
        isActive: true,
        blockedBy: request.requestedBy
      })

      // Create security event
      await db.securityEvent.create({
        data: {
          type: 'THREAT_DETECTED',
          severity: request.severity,
          source: 'IP',
          target: request.ip,
          description: `IP blocked: ${request.reason}`,
          details: JSON.stringify({
            action: 'BLOCKED',
            reason: request.reason,
            severity: request.severity,
            expiresAt,
            blockedBy: request.requestedBy
          })
        }
      })

      console.log(`IP ${request.ip} blocked successfully. Reason: ${request.reason}`)
      return true
    } catch (error) {
      console.error('Error blocking IP:', error)
      return false
    }
  }

  async unblockIP(ip: string, unblockedBy: string = 'SYSTEM'): Promise<boolean> {
    try {
      // Check if IP is actually blocked
      if (!this.isBlocked(ip)) {
        console.log(`IP ${ip} is not blocked`)
        return false
      }

      // Update database
      await db.blockedIp.updateMany({
        where: { ip, isActive: true },
        data: { isActive: false }
      })

      // Update in-memory cache
      this.blockedIPs.delete(ip)
      this.blockRules.delete(ip)

      // Create security event
      await db.securityEvent.create({
        data: {
          type: 'THREAT_DETECTED',
          severity: 'LOW',
          source: 'IP',
          target: ip,
          description: `IP unblocked by ${unblockedBy}`,
          details: JSON.stringify({
            action: 'UNBLOCKED',
            unblockedBy
          })
        }
      })

      console.log(`IP ${ip} unblocked successfully`)
      return true
    } catch (error) {
      console.error('Error unblocking IP:', error)
      return false
    }
  }

  isBlocked(ip: string): boolean {
    return this.blockedIPs.has(ip)
  }

  getBlockRule(ip: string): BlockRule | undefined {
    return this.blockRules.get(ip)
  }

  getAllBlockedIPs(): BlockRule[] {
    return Array.from(this.blockRules.values())
  }

  async autoBlockBasedOnThreat(assessment: ThreatAssessment, ip: string): Promise<boolean> {
    // Auto-block based on threat level and score
    if (assessment.threatLevel === 'CRITICAL') {
      return await this.blockIP({
        ip,
        reason: `Critical threat detected (${assessment.category}) - Risk Score: ${assessment.riskScore}`,
        severity: 'CRITICAL',
        duration: 1440, // 24 hours
        requestedBy: 'AUTO'
      })
    }

    if (assessment.threatLevel === 'HIGH' && assessment.riskScore > 70) {
      return await this.blockIP({
        ip,
        reason: `High threat detected (${assessment.category}) - Risk Score: ${assessment.riskScore}`,
        severity: 'HIGH',
        duration: 360, // 6 hours
        requestedBy: 'AUTO'
      })
    }

    if (assessment.threatLevel === 'HIGH' && assessment.factors.portScanning) {
      return await this.blockIP({
        ip,
        reason: 'Port scanning activity detected',
        severity: 'HIGH',
        duration: 180, // 3 hours
        requestedBy: 'AUTO'
      })
    }

    return false
  }

  private async checkExpiredBlocks(): Promise<void> {
    try {
      const now = new Date()
      const expiredIPs: string[] = []

      // Find expired blocks
      for (const [ip, rule] of this.blockRules) {
        if (rule.expiresAt && rule.expiresAt <= now) {
          expiredIPs.push(ip)
        }
      }

      // Unblock expired IPs
      for (const ip of expiredIPs) {
        await this.unblockIP(ip, 'AUTO_EXPIRE')
      }
    } catch (error) {
      console.error('Error checking expired blocks:', error)
    }
  }

  async getBlockStatistics(): Promise<{
    totalBlocked: number
    bySeverity: Record<string, number>
    bySource: Record<string, number>
    recentBlocks: BlockRule[]
  }> {
    try {
      const blockedIPs = await db.blockedIp.findMany({
        where: { isActive: true },
        orderBy: { blockedAt: 'desc' }
      })

      const bySeverity = blockedIPs.reduce((acc, ip) => {
        acc[ip.severity] = (acc[ip.severity] || 0) + 1
        return acc
      }, {} as Record<string, number>)

      const bySource = blockedIPs.reduce((acc, ip) => {
        acc[ip.blockedBy] = (acc[ip.blockedBy] || 0) + 1
        return acc
      }, {} as Record<string, number>)

      const recentBlocks = blockedIPs.slice(0, 10).map(ip => ({
        id: ip.id,
        ip: ip.ip,
        reason: ip.reason,
        severity: ip.severity as any,
        blockedAt: ip.blockedAt,
        expiresAt: ip.expiresAt || undefined,
        isActive: ip.isActive,
        blockedBy: ip.blockedBy as any
      }))

      return {
        totalBlocked: blockedIPs.length,
        bySeverity,
        bySource,
        recentBlocks
      }
    } catch (error) {
      console.error('Error getting block statistics:', error)
      return {
        totalBlocked: 0,
        bySeverity: {},
        bySource: {},
        recentBlocks: []
      }
    }
  }

  async createBlockList(format: 'text' | 'json' | 'iptables' = 'text'): Promise<string> {
    const blockedIPs = this.getAllBlockedIPs()

    switch (format) {
      case 'json':
        return JSON.stringify(blockedIPs, null, 2)
      
      case 'iptables':
        return blockedIPs.map(rule => 
          `iptables -A INPUT -s ${rule.ip} -j DROP # ${rule.reason}`
        ).join('\n')
      
      case 'text':
      default:
        return blockedIPs.map(rule => 
          `${rule.ip} - ${rule.reason} (Severity: ${rule.severity}, Blocked: ${rule.blockedAt.toISOString()})`
        ).join('\n')
    }
  }

  async importBlockList(blockList: string[], format: 'text' | 'json' = 'text'): Promise<number> {
    let imported = 0

    for (const entry of blockList) {
      try {
        let ip: string
        let reason = 'Imported from block list'

        if (format === 'json') {
          const parsed = JSON.parse(entry)
          ip = parsed.ip || parsed.address
          reason = parsed.reason || reason
        } else {
          // Simple IP extraction from text
          const ipMatch = entry.match(/(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})/)
          if (ipMatch) {
            ip = ipMatch[1]
          } else {
            continue
          }
        }

        if (ip && !this.isBlocked(ip)) {
          const success = await this.blockIP({
            ip,
            reason,
            severity: 'MEDIUM',
            duration: 10080, // 1 week
            requestedBy: 'MANUAL'
          })

          if (success) imported++
        }
      } catch (error) {
        console.error('Error importing block list entry:', error)
      }
    }

    return imported
  }
}