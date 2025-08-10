import { db } from '@/lib/db'

export interface DDoSDetectionResult {
  isAttack: boolean
  attackType: string[]
  confidence: number
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  metrics: {
    requestsPerSecond: number
    averageResponseTime: number
    errorRate: number
    bandwidthUtilization: number
    connectionRate: number
  }
  patterns: {
    isDistributed: boolean
    sourceCountries: string[]
    attackVectors: string[]
    timePattern: 'SUDDEN' | 'GRADUAL' | 'PULSING'
  }
  recommendations: string[]
}

export class DDoSDetectionEngine {
  private static instance: DDoSDetectionEngine
  private thresholds = {
    rps: 1000, // requests per second
    responseTime: 5000, // milliseconds
    errorRate: 0.1, // 10%
    bandwidth: 0.8, // 80% utilization
    connections: 10000 // concurrent connections
  }

  public static getInstance(): DDoSDetectionEngine {
    if (!DDoSDetectionEngine.instance) {
      DDoSDetectionEngine.instance = new DDoSDetectionEngine()
    }
    return DDoSDetectionEngine.instance
  }

  async analyzeTraffic(sourceIp: string, targetEndpoint: string): Promise<DDoSDetectionResult> {
    // Get recent traffic data for analysis
    const timeWindow = new Date(Date.now() - 5 * 60 * 1000) // 5 minutes
    const recentTraffic = await db.networkTraffic.findMany({
      where: {
        sourceIp,
        timestamp: { gte: timeWindow }
      },
      orderBy: { timestamp: 'desc' }
    })

    // Calculate metrics
    const metrics = this.calculateMetrics(recentTraffic)
    
    // Detect attack patterns
    const patterns = await this.detectPatterns(sourceIp, recentTraffic)
    
    // Determine if this is an attack
    const attackDetection = this.detectAttack(metrics, patterns)
    
    // Generate recommendations
    const recommendations = this.generateRecommendations(attackDetection, metrics, patterns)

    return {
      isAttack: attackDetection.isAttack,
      attackType: attackDetection.attackTypes,
      confidence: attackDetection.confidence,
      severity: attackDetection.severity,
      metrics,
      patterns,
      recommendations
    }
  }

  private calculateMetrics(traffic: any[]) {
    if (traffic.length === 0) {
      return {
        requestsPerSecond: 0,
        averageResponseTime: 0,
        errorRate: 0,
        bandwidthUtilization: 0,
        connectionRate: 0
      }
    }

    const timeSpan = (Date.now() - traffic[traffic.length - 1].timestamp.getTime()) / 1000
    const requestsPerSecond = traffic.length / Math.max(timeSpan, 1)
    
    const totalBytes = traffic.reduce((sum, t) => sum + t.bytesSent + t.bytesReceived, 0)
    const bandwidthUtilization = Math.min(totalBytes / (timeSpan * 1000000), 1) // Normalize to 0-1
    
    const averageResponseTime = traffic.reduce((sum, t) => sum + t.duration, 0) / traffic.length
    
    const errorCount = traffic.filter(t => t.duration > 5000).length // Assume >5s is error
    const errorRate = errorCount / traffic.length

    const uniqueConnections = new Set(traffic.map(t => t.sourceIp)).size
    const connectionRate = uniqueConnections / Math.max(timeSpan, 1)

    return {
      requestsPerSecond,
      averageResponseTime,
      errorRate,
      bandwidthUtilization,
      connectionRate
    }
  }

  private async detectPatterns(sourceIp: string, traffic: any[]) {
    // Check if attack is distributed (multiple source IPs)
    const uniqueSources = new Set(traffic.map(t => t.sourceIp)).size
    const isDistributed = uniqueSources > 10

    // Simulate geographic distribution (in real implementation, use GeoIP)
    const sourceCountries = ['Unknown', 'US', 'CN', 'RU', 'BR', 'IN', 'KR']
    
    // Detect attack vectors
    const attackVectors: string[] = []
    
    if (traffic.length > 100 && traffic.every(t => t.protocol === 'HTTP')) {
      attackVectors.push('HTTP Flood')
    }
    
    if (traffic.some(t => t.port && (t.port === 80 || t.port === 443))) {
      attackVectors.push('Layer 7 Attack')
    }
    
    if (traffic.length > 50 && traffic.every(t => t.bytesSent < 100)) {
      attackVectors.push('SYN Flood')
    }

    // Analyze time pattern
    const timestamps = traffic.map(t => t.timestamp.getTime()).sort()
    const intervals = []
    for (let i = 1; i < timestamps.length; i++) {
      intervals.push(timestamps[i] - timestamps[i-1])
    }
    
    const avgInterval = intervals.reduce((sum, i) => sum + i, 0) / intervals.length
    const intervalVariance = intervals.reduce((sum, i) => sum + Math.pow(i - avgInterval, 2), 0) / intervals.length
    
    let timePattern: 'SUDDEN' | 'GRADUAL' | 'PULSING' = 'GRADUAL'
    if (avgInterval < 100 && intervalVariance < 1000) {
      timePattern = 'SUDDEN'
    } else if (intervalVariance > avgInterval * 2) {
      timePattern = 'PULSING'
    }

    return {
      isDistributed,
      sourceCountries,
      attackVectors,
      timePattern
    }
  }

  private detectAttack(metrics: any, patterns: any) {
    const attackTypes: string[] = []
    let confidence = 0
    let severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = 'LOW'

    // Check various attack indicators
    const indicators = {
      highRps: metrics.requestsPerSecond > this.thresholds.rps,
      highResponseTime: metrics.averageResponseTime > this.thresholds.responseTime,
      highErrorRate: metrics.errorRate > this.thresholds.errorRate,
      highBandwidth: metrics.bandwidthUtilization > this.thresholds.bandwidth,
      highConnections: metrics.connectionRate > this.thresholds.connections,
      distributed: patterns.isDistributed,
      multipleVectors: patterns.attackVectors.length > 1
    }

    // Count indicators
    const indicatorCount = Object.values(indicators).filter(Boolean).length

    // Determine attack types
    if (indicators.highRps && patterns.attackVectors.includes('HTTP Flood')) {
      attackTypes.push('HTTP Flood Attack')
      confidence += 0.3
    }
    
    if (indicators.highConnections && patterns.attackVectors.includes('SYN Flood')) {
      attackTypes.push('SYN Flood Attack')
      confidence += 0.25
    }
    
    if (indicators.distributed) {
      attackTypes.push('Distributed Attack')
      confidence += 0.2
    }
    
    if (indicators.multipleVectors) {
      attackTypes.push('Multi-vector Attack')
      confidence += 0.15
    }

    // Adjust confidence based on indicator count
    confidence += (indicatorCount / Object.keys(indicators).length) * 0.3
    confidence = Math.min(confidence, 1)

    // Determine severity
    if (confidence > 0.8 || indicatorCount >= 5) {
      severity = 'CRITICAL'
    } else if (confidence > 0.6 || indicatorCount >= 4) {
      severity = 'HIGH'
    } else if (confidence > 0.4 || indicatorCount >= 3) {
      severity = 'MEDIUM'
    }

    return {
      isAttack: confidence > 0.3 && indicatorCount >= 2,
      attackTypes,
      confidence,
      severity
    }
  }

  private generateRecommendations(attackDetection: any, metrics: any, patterns: any) {
    const recommendations: string[] = []

    if (attackDetection.isAttack) {
      recommendations.push('Immediate action required: DDoS attack detected')
      
      if (attackDetection.severity === 'CRITICAL') {
        recommendations.push('Activate emergency mitigation protocols')
        recommendations.push('Consider temporary service disruption for critical systems')
      }
      
      if (patterns.isDistributed) {
        recommendations.push('Implement geographic blocking for high-risk regions')
        recommendations.push('Deploy CDN protection layer')
      }
      
      if (metrics.requestsPerSecond > this.thresholds.rps) {
        recommendations.push('Enable rate limiting at edge servers')
        recommendations.push('Implement CAPTCHA challenges')
      }
      
      if (patterns.attackVectors.includes('HTTP Flood')) {
        recommendations.push('Deploy Web Application Firewall (WAF) rules')
        recommendations.push('Enable HTTP request validation')
      }
      
      if (patterns.attackVectors.includes('SYN Flood')) {
        recommendations.push('Configure SYN cookies at network level')
        recommendations.push('Enable TCP connection rate limiting')
      }
    } else {
      recommendations.push('Continue monitoring traffic patterns')
      recommendations.push('Review and adjust detection thresholds if needed')
    }

    return recommendations
  }

  async getAttackStatistics(timeRange: '1h' | '24h' | '7d' = '24h') {
    const now = new Date()
    let startTime: Date
    
    switch (timeRange) {
      case '1h':
        startTime = new Date(now.getTime() - 60 * 60 * 1000)
        break
      case '7d':
        startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        break
      default:
        startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000)
    }

    const attacks = await db.threatAnalysis.findMany({
      where: {
        category: 'DDOS',
        timestamp: { gte: startTime }
      }
    })

    const blockedIps = await db.blockedIp.findMany({
      where: {
        blockedAt: { gte: startTime }
      }
    })

    const traffic = await db.networkTraffic.findMany({
      where: {
        timestamp: { gte: startTime }
      }
    })

    return {
      totalAttacks: attacks.length,
      blockedIPs: blockedIps.length,
      totalTraffic: traffic.length,
      attackTypes: this.getAttackTypeDistribution(attacks),
      severityDistribution: this.getSeverityDistribution(attacks),
      topSourceIPs: this.getTopSourceIPs(traffic),
      timeSeriesData: await this.getTimeSeriesData(startTime, now)
    }
  }

  private getAttackTypeDistribution(attacks: any[]) {
    const distribution: Record<string, number> = {}
    attacks.forEach(attack => {
      const type = attack.threatLevel || 'UNKNOWN'
      distribution[type] = (distribution[type] || 0) + 1
    })
    return distribution
  }

  private getSeverityDistribution(attacks: any[]) {
    const distribution: Record<string, number> = {}
    attacks.forEach(attack => {
      const severity = attack.threatLevel || 'LOW'
      distribution[severity] = (distribution[severity] || 0) + 1
    })
    return distribution
  }

  private getTopSourceIPs(traffic: any[]) {
    const ipCounts: Record<string, number> = {}
    traffic.forEach(t => {
      ipCounts[t.sourceIp] = (ipCounts[t.sourceIp] || 0) + 1
    })
    
    return Object.entries(ipCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([ip, count]) => ({ ip, count }))
  }

  private async getTimeSeriesData(startTime: Date, endTime: Date) {
    const interval = 60 * 60 * 1000 // 1 hour intervals
    const data = []
    
    for (let time = startTime.getTime(); time < endTime.getTime(); time += interval) {
      const intervalStart = new Date(time)
      const intervalEnd = new Date(time + interval)
      
      const traffic = await db.networkTraffic.findMany({
        where: {
          timestamp: { gte: intervalStart, lt: intervalEnd }
        }
      })
      
      const attacks = await db.threatAnalysis.findMany({
        where: {
          category: 'DDOS',
          timestamp: { gte: intervalStart, lt: intervalEnd }
        }
      })
      
      data.push({
        timestamp: intervalStart.toISOString(),
        requests: traffic.length,
        attacks: attacks.length,
        bytes: traffic.reduce((sum, t) => sum + t.bytesSent + t.bytesReceived, 0)
      })
    }
    
    return data
  }
}