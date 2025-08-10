import { db } from '@/lib/db'
import { DDoSDetectionEngine } from './detection-engine'
import { RateLimiter } from './rate-limiter'
import { GeographicBlocking } from './geographic-blocking'
import { ProtocolProtection } from './protocol-protection'
import { BehavioralAnalysis } from './behavioral-analysis'
import { NotificationSystem } from '@/lib/security/notifications/notification-system'

export interface MitigationAction {
  id: string
  type: 'BLOCK_IP' | 'THROTTLE_TRAFFIC' | 'ENABLE_CAPTCHA' | 'REDIRECT_TRAFFIC' | 'SCALE_RESOURCES' | 'ACTIVATE_WAF' | 'NOTIFY_ADMIN'
  target: string
  parameters: Record<string, any>
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  status: 'PENDING' | 'EXECUTING' | 'COMPLETED' | 'FAILED'
  createdAt: Date
  executedAt?: Date
  completedAt?: Date
  result?: string
}

export interface MitigationScenario {
  id: string
  name: string
  description: string
  triggerConditions: {
    threatLevel: ('LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL')[]
    attackTypes: string[]
    confidenceThreshold: number
    geographicRisk?: number
    protocolSpecific?: string[]
  }
  actions: Omit<MitigationAction, 'id' | 'createdAt' | 'status' | 'executedAt' | 'completedAt' | 'result'>[]
  isActive: boolean
  cooldownPeriod: number // in minutes
  lastTriggered?: Date
}

export interface MitigationResult {
  scenarioId: string
  actionsExecuted: string[]
  success: boolean
  duration: number
  impact: {
    blockedIPs: number
    trafficReduced: number
    attacksMitigated: number
  }
  recommendations: string[]
}

export class MitigationAutomation {
  private static instance: MitigationAutomation
  private scenarios = new Map<string, MitigationScenario>()
  private activeActions = new Map<string, MitigationAction>()
  private actionHistory: MitigationAction[] = []
  private isRunning = false
  private monitoringInterval: NodeJS.Timeout | null = null

  public static getInstance(): MitigationAutomation {
    if (!MitigationAutomation.instance) {
      MitigationAutomation.instance = new MitigationAutomation()
    }
    return MitigationAutomation.instance
  }

  constructor() {
    this.initializeDefaultScenarios()
    this.startMonitoring()
  }

  async handleThreatDetection(threatData: {
    sourceIp: string
    threatLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
    attackTypes: string[]
    confidence: number
    protocol?: string
    geographicData?: any
  }): Promise<MitigationResult> {
    // Find matching scenarios
    const matchingScenarios = this.findMatchingScenarios(threatData)
    
    if (matchingScenarios.length === 0) {
      return {
        scenarioId: 'none',
        actionsExecuted: [],
        success: true,
        duration: 0,
        impact: { blockedIPs: 0, trafficReduced: 0, attacksMitigated: 0 },
        recommendations: ['No mitigation scenario matched the threat profile']
      }
    }

    // Execute the highest priority scenario
    const scenario = matchingScenarios[0]
    const result = await this.executeScenario(scenario, threatData)

    // Log the mitigation event
    await this.logMitigationEvent(scenario, threatData, result)

    return result
  }

  private findMatchingScenarios(threatData: any): MitigationScenario[] {
    const matchingScenarios: MitigationScenario[] = []

    for (const scenario of this.scenarios.values()) {
      if (!scenario.isActive) continue

      // Check cooldown period
      if (scenario.lastTriggered) {
        const cooldownEnd = new Date(scenario.lastTriggered.getTime() + scenario.cooldownPeriod * 60000)
        if (new Date() < cooldownEnd) continue
      }

      // Check trigger conditions
      const conditions = scenario.triggerConditions

      // Check threat level
      if (!conditions.threatLevel.includes(threatData.threatLevel)) continue

      // Check attack types
      const hasMatchingAttackType = conditions.attackTypes.some(type => 
        threatData.attackTypes.includes(type)
      )
      if (!hasMatchingAttackType) continue

      // Check confidence threshold
      if (threatData.confidence < conditions.confidenceThreshold) continue

      // Check geographic risk (if specified)
      if (conditions.geographicRisk && threatData.geographicData) {
        const geoRisk = threatData.geographicData.risk?.riskScore || 0
        if (geoRisk < conditions.geographicRisk) continue
      }

      // Check protocol-specific conditions (if specified)
      if (conditions.protocolSpecific && threatData.protocol) {
        if (!conditions.protocolSpecific.includes(threatData.protocol)) continue
      }

      matchingScenarios.push(scenario)
    }

    // Sort by priority (based on threat level in conditions)
    return matchingScenarios.sort((a, b) => {
      const aPriority = this.getScenarioPriority(a)
      const bPriority = this.getScenarioPriority(b)
      return bPriority - aPriority
    })
  }

  private getScenarioPriority(scenario: MitigationScenario): number {
    const threatLevelPriority = {
      'CRITICAL': 4,
      'HIGH': 3,
      'MEDIUM': 2,
      'LOW': 1
    }

    const maxThreatLevel = scenario.triggerConditions.threatLevel.reduce((max, level) => {
      return Math.max(max, threatLevelPriority[level])
    }, 0)

    return maxThreatLevel
  }

  private async executeScenario(scenario: MitigationScenario, threatData: any): Promise<MitigationResult> {
    const startTime = Date.now()
    const actionsExecuted: string[] = []
    let success = true
    const impact = { blockedIPs: 0, trafficReduced: 0, attacksMitigated: 0 }

    // Update scenario last triggered time
    scenario.lastTriggered = new Date()

    // Execute each action in the scenario
    for (const actionTemplate of scenario.actions) {
      const action: MitigationAction = {
        ...actionTemplate,
        id: `action_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        createdAt: new Date(),
        status: 'PENDING'
      }

      try {
        // Execute the action
        const actionResult = await this.executeAction(action, threatData)
        actionsExecuted.push(action.id)

        if (actionResult.success) {
          action.status = 'COMPLETED'
          action.completedAt = new Date()
          action.result = actionResult.message

          // Update impact metrics
          impact.blockedIPs += actionResult.blockedIPs || 0
          impact.trafficReduced += actionResult.trafficReduced || 0
          impact.attacksMitigated += actionResult.attacksMitigated || 0
        } else {
          action.status = 'FAILED'
          action.result = actionResult.message
          success = false
        }
      } catch (error) {
        action.status = 'FAILED'
        action.result = `Error: ${error}`
        success = false
      }

      // Store action in history
      this.actionHistory.push(action)
      this.activeActions.delete(action.id)
    }

    const duration = Date.now() - startTime

    // Generate recommendations
    const recommendations = this.generateMitigationRecommendations(scenario, threatData, impact)

    return {
      scenarioId: scenario.id,
      actionsExecuted,
      success,
      duration,
      impact,
      recommendations
    }
  }

  private async executeAction(action: MitigationAction, threatData: any): Promise<{
    success: boolean
    message: string
    blockedIPs?: number
    trafficReduced?: number
    attacksMitigated?: number
  }> {
    action.status = 'EXECUTING'
    action.executedAt = new Date()
    this.activeActions.set(action.id, action)

    switch (action.type) {
      case 'BLOCK_IP':
        return await this.executeBlockIP(action, threatData)
      
      case 'THROTTLE_TRAFFIC':
        return await this.executeThrottleTraffic(action, threatData)
      
      case 'ENABLE_CAPTCHA':
        return await this.executeEnableCaptcha(action, threatData)
      
      case 'REDIRECT_TRAFFIC':
        return await this.executeRedirectTraffic(action, threatData)
      
      case 'SCALE_RESOURCES':
        return await this.executeScaleResources(action, threatData)
      
      case 'ACTIVATE_WAF':
        return await this.executeActivateWAF(action, threatData)
      
      case 'NOTIFY_ADMIN':
        return await this.executeNotifyAdmin(action, threatData)
      
      default:
        return {
          success: false,
          message: `Unknown action type: ${action.type}`
        }
    }
  }

  private async executeBlockIP(action: MitigationAction, threatData: any) {
    try {
      const { IPBlocker } = await import('@/lib/security/ip-blocker')
      const ipBlocker = IPBlocker.getInstance()
      
      const blockResult = await ipBlocker.blockIP(
        threatData.sourceIp,
        action.parameters.reason || 'Auto-blocked by mitigation system',
        action.parameters.duration || 3600 // 1 hour default
      )

      if (blockResult.success) {
        return {
          success: true,
          message: `IP ${threatData.sourceIp} blocked successfully`,
          blockedIPs: 1,
          attacksMitigated: 1
        }
      } else {
        return {
          success: false,
          message: `Failed to block IP: ${blockResult.error}`
        }
      }
    } catch (error) {
      return {
        success: false,
        message: `Error blocking IP: ${error}`
      }
    }
  }

  private async executeThrottleTraffic(action: MitigationAction, threatData: any) {
    try {
      const rateLimiter = RateLimiter.getInstance()
      
      // Create a rate limit rule for this IP
      const rule = await rateLimiter.createRateLimitRule({
        name: `Auto-throttle for ${threatData.sourceIp}`,
        endpoint: action.parameters.endpoint || '*',
        maxRequests: action.parameters.maxRequests || 10,
        timeWindow: action.parameters.timeWindow || 60,
        action: 'THROTTLE',
        severity: 'HIGH',
        isActive: true
      })

      return {
        success: true,
        message: `Traffic throttling enabled for ${threatData.sourceIp}`,
        trafficReduced: 50 // Estimated reduction
      }
    } catch (error) {
      return {
        success: false,
        message: `Error throttling traffic: ${error}`
      }
    }
  }

  private async executeEnableCaptcha(action: MitigationAction, threatData: any) {
    try {
      // In a real implementation, this would integrate with a CAPTCHA service
      // For now, we'll simulate the action
      
      await db.securityEvent.create({
        data: {
          type: 'CAPTCHA_ENABLED',
          severity: 'MEDIUM',
          source: threatData.sourceIp,
          target: action.parameters.endpoint || 'SYSTEM',
          description: 'CAPTCHA challenge enabled for suspicious traffic',
          details: JSON.stringify({
            reason: action.parameters.reason || 'Automated threat detection',
            duration: action.parameters.duration || 1800 // 30 minutes
          })
        }
      })

      return {
        success: true,
        message: 'CAPTCHA challenge enabled successfully',
        attacksMitigated: 1
      }
    } catch (error) {
      return {
        success: false,
        message: `Error enabling CAPTCHA: ${error}`
      }
    }
  }

  private async executeRedirectTraffic(action: MitigationAction, threatData: any) {
    try {
      // In a real implementation, this would configure traffic redirection
      // For now, we'll simulate the action
      
      await db.securityEvent.create({
        data: {
          type: 'TRAFFIC_REDIRECTED',
          severity: 'MEDIUM',
          source: threatData.sourceIp,
          target: action.parameters.targetEndpoint || 'maintenance',
          description: 'Traffic redirected due to suspicious activity',
          details: JSON.stringify({
            originalTarget: action.parameters.originalEndpoint,
            redirectTarget: action.parameters.targetEndpoint,
            duration: action.parameters.duration || 1800
          })
        }
      })

      return {
        success: true,
        message: `Traffic redirected to ${action.parameters.targetEndpoint || 'maintenance page'}`,
        trafficReduced: 30 // Estimated reduction
      }
    } catch (error) {
      return {
        success: false,
        message: `Error redirecting traffic: ${error}`
      }
    }
  }

  private async executeScaleResources(action: MitigationAction, threatData: any) {
    try {
      // In a real implementation, this would trigger auto-scaling
      // For now, we'll simulate the action
      
      await db.securityEvent.create({
        data: {
          type: 'RESOURCE_SCALING',
          severity: 'HIGH',
          source: 'SYSTEM',
          target: 'INFRASTRUCTURE',
          description: 'Auto-scaling triggered due to increased load',
          details: JSON.stringify({
            scaleType: action.parameters.scaleType || 'horizontal',
            targetCapacity: action.parameters.targetCapacity || 200,
            reason: 'DDoS mitigation'
          })
        }
      })

      return {
        success: true,
        message: 'Resource scaling initiated successfully',
        trafficReduced: 20 // Estimated improvement
      }
    } catch (error) {
      return {
        success: false,
        message: `Error scaling resources: ${error}`
      }
    }
  }

  private async executeActivateWAF(action: MitigationAction, threatData: any) {
    try {
      const protocolProtection = ProtocolProtection.getInstance()
      
      // Create enhanced WAF rules
      const wafRule = await protocolProtection.createProtectionRule({
        protocol: action.parameters.protocol || 'HTTP',
        name: `Auto-WAF rule for ${threatData.sourceIp}`,
        description: 'Automatically generated WAF rule for threat mitigation',
        protectionType: 'SIGNATURE_BASED',
        parameters: {
          sourceIp: threatData.sourceIp,
          patterns: action.parameters.patterns || []
        },
        action: 'BLOCK',
        severity: 'HIGH',
        isActive: true
      })

      return {
        success: true,
        message: 'WAF rules activated successfully',
        attacksMitigated: 1
      }
    } catch (error) {
      return {
        success: false,
        message: `Error activating WAF: ${error}`
      }
    }
  }

  private async executeNotifyAdmin(action: MitigationAction, threatData: any) {
    try {
      const notificationSystem = NotificationSystem.getInstance()
      
      await notificationSystem.createNotification({
        type: 'THREAT_ALERT',
        title: `Automated Mitigation Triggered: ${action.parameters.alertType || 'DDoS Attack'}`,
        message: action.parameters.message || `Threat detected and mitigated from ${threatData.sourceIp}`,
        severity: action.parameters.severity || 'HIGH',
        details: {
          threatData,
          mitigationActions: action.parameters.actions || [],
          timestamp: new Date().toISOString()
        }
      })

      return {
        success: true,
        message: 'Admin notification sent successfully'
      }
    } catch (error) {
      return {
        success: false,
        message: `Error sending notification: ${error}`
      }
    }
  }

  private generateMitigationRecommendations(scenario: MitigationScenario, threatData: any, impact: any): string[] {
    const recommendations: string[] = []

    // General recommendations based on scenario execution
    if (impact.blockedIPs > 0) {
      recommendations.push('Monitor blocked IP list for false positives')
      recommendations.push('Consider permanent blocking for repeat offenders')
    }

    if (impact.trafficReduced > 50) {
      recommendations.push('Traffic significantly reduced - monitor service availability')
      recommendations.push('Consider CDN optimization for better performance')
    }

    if (threatData.threatLevel === 'CRITICAL') {
      recommendations.push('Critical threat detected - review security posture')
      recommendations.push('Consider incident response procedures')
    }

    // Attack-specific recommendations
    if (threatData.attackTypes.includes('HTTP Flood')) {
      recommendations.push('Review HTTP request patterns and optimize caching')
      recommendations.push('Consider implementing edge caching strategies')
    }

    if (threatData.attackTypes.includes('SYN Flood')) {
      recommendations.push('Review TCP stack configuration')
      recommendations.push('Consider SYN cookies implementation')
    }

    if (threatData.geographicData && threatData.geographicData.risk.riskScore > 70) {
      recommendations.push('High-risk geographic region detected - review access policies')
      recommendations.push('Consider geographic access restrictions')
    }

    return recommendations
  }

  private async logMitigationEvent(scenario: MitigationScenario, threatData: any, result: MitigationResult) {
    try {
      await db.securityEvent.create({
        data: {
          type: 'MITIGATION_TRIGGERED',
          severity: threatData.threatLevel,
          source: threatData.sourceIp,
          target: 'SYSTEM',
          description: `Mitigation scenario executed: ${scenario.name}`,
          details: JSON.stringify({
            scenarioId: scenario.id,
            threatData,
            result,
            actionsExecuted: result.actionsExecuted.length,
            success: result.success,
            duration: result.duration
          })
        }
      })
    } catch (error) {
      console.error('Error logging mitigation event:', error)
    }
  }

  async createMitigationScenario(scenario: Omit<MitigationScenario, 'id'>): Promise<MitigationScenario> {
    const newScenario: MitigationScenario = {
      ...scenario,
      id: `scenario_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    }

    this.scenarios.set(newScenario.id, newScenario)
    
    // Log scenario creation
    await db.securityEvent.create({
      data: {
        type: 'MITIGATION_SCENARIO_CREATED',
        severity: 'INFO',
        source: 'SYSTEM',
        target: 'MITIGATION_SYSTEM',
        description: `New mitigation scenario created: ${scenario.name}`,
        details: JSON.stringify({
          scenarioId: newScenario.id,
          triggerConditions: scenario.triggerConditions,
          actionsCount: scenario.actions.length
        })
      }
    })

    return newScenario
  }

  async getMitigationStatistics(): Promise<{
    totalScenarios: number
    activeScenarios: number
    totalActions: number
    successfulActions: number
    recentMitigations: Array<{
      scenarioName: string
      threatLevel: string
      success: boolean
      timestamp: Date
      impact: any
    }>
  }> {
    const activeScenarios = Array.from(this.scenarios.values()).filter(s => s.isActive).length
    const successfulActions = this.actionHistory.filter(a => a.status === 'COMPLETED').length

    // Get recent mitigations from database
    const recentEvents = await db.securityEvent.findMany({
      where: {
        type: 'MITIGATION_TRIGGERED',
        timestamp: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Last 24 hours
      },
      orderBy: { timestamp: 'desc' },
      take: 10
    })

    const recentMitigations = recentEvents.map(event => {
      const details = JSON.parse(event.details || '{}')
      return {
        scenarioName: event.description.replace('Mitigation scenario executed: ', ''),
        threatLevel: event.severity,
        success: details.success,
        timestamp: event.timestamp,
        impact: details.impact
      }
    })

    return {
      totalScenarios: this.scenarios.size,
      activeScenarios,
      totalActions: this.actionHistory.length,
      successfulActions,
      recentMitigations
    }
  }

  private initializeDefaultScenarios() {
    const defaultScenarios: Omit<MitigationScenario, 'id'>[] = [
      {
        name: 'Critical DDoS Response',
        description: 'Immediate response to critical DDoS attacks',
        triggerConditions: {
          threatLevel: ['CRITICAL'],
          attackTypes: ['HTTP Flood', 'SYN Flood', 'UDP Flood'],
          confidenceThreshold: 0.8
        },
        actions: [
          {
            type: 'BLOCK_IP',
            target: 'source_ip',
            parameters: { reason: 'Critical DDoS attack', duration: 7200 },
            priority: 'CRITICAL'
          },
          {
            type: 'SCALE_RESOURCES',
            target: 'infrastructure',
            parameters: { scaleType: 'horizontal', targetCapacity: 300 },
            priority: 'HIGH'
          },
          {
            type: 'NOTIFY_ADMIN',
            target: 'admin',
            parameters: { 
              alertType: 'Critical DDoS Attack', 
              severity: 'CRITICAL',
              message: 'Critical DDoS attack detected and immediate mitigation actions taken'
            },
            priority: 'HIGH'
          }
        ],
        isActive: true,
        cooldownPeriod: 30
      },
      {
        name: 'High-Risk Geographic Block',
        description: 'Block traffic from high-risk geographic regions',
        triggerConditions: {
          threatLevel: ['HIGH', 'CRITICAL'],
          attackTypes: ['Distributed Attack'],
          confidenceThreshold: 0.6,
          geographicRisk: 70
        },
        actions: [
          {
            type: 'BLOCK_IP',
            target: 'source_ip',
            parameters: { reason: 'High-risk geographic region', duration: 3600 },
            priority: 'HIGH'
          },
          {
            type: 'THROTTLE_TRAFFIC',
            target: 'region',
            parameters: { maxRequests: 5, timeWindow: 60 },
            priority: 'MEDIUM'
          }
        ],
        isActive: true,
        cooldownPeriod: 60
      },
      {
        name: 'Protocol Attack Mitigation',
        description: 'Mitigate protocol-specific attacks',
        triggerConditions: {
          threatLevel: ['MEDIUM', 'HIGH'],
          attackTypes: ['SQL Injection', 'XSS Attack'],
          confidenceThreshold: 0.5,
          protocolSpecific: ['HTTP', 'HTTPS']
        },
        actions: [
          {
            type: 'ACTIVATE_WAF',
            target: 'web_application_firewall',
            parameters: { protocol: 'HTTP', patterns: ['union select', '<script>'] },
            priority: 'HIGH'
          },
          {
            type: 'ENABLE_CAPTCHA',
            target: 'web_endpoints',
            parameters: { duration: 1800 },
            priority: 'MEDIUM'
          }
        ],
        isActive: true,
        cooldownPeriod: 15
      }
    ]

    defaultScenarios.forEach(scenario => {
      const newScenario: MitigationScenario = {
        ...scenario,
        id: `scenario_${scenario.name.replace(/\s+/g, '_').toLowerCase()}_${Date.now()}`
      }
      this.scenarios.set(newScenario.id, newScenario)
    })
  }

  private startMonitoring() {
    if (this.isRunning) return

    this.isRunning = true
    this.monitoringInterval = setInterval(async () => {
      await this.monitorAndRespond()
    }, 10000) // Check every 10 seconds
  }

  private async monitorAndRespond() {
    try {
      // Get recent threat events
      const recentThreats = await db.threatAnalysis.findMany({
        where: {
          timestamp: { gte: new Date(Date.now() - 60000) }, // Last minute
          threatLevel: { in: ['HIGH', 'CRITICAL'] }
        },
        orderBy: { timestamp: 'desc' }
      })

      for (const threat of recentThreats) {
        // Check if mitigation already triggered for this threat
        const existingMitigation = await db.securityEvent.findFirst({
          where: {
            type: 'MITIGATION_TRIGGERED',
            details: { contains: threat.id }
          }
        })

        if (!existingMitigation) {
          // Trigger mitigation
          await this.handleThreatDetection({
            sourceIp: threat.ip || 'unknown',
            threatLevel: threat.threatLevel,
            attackTypes: [threat.category],
            confidence: threat.riskScore / 100
          })
        }
      }
    } catch (error) {
      console.error('Error in mitigation monitoring:', error)
    }
  }

  stopMonitoring() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval)
      this.monitoringInterval = null
    }
    this.isRunning = false
  }
}