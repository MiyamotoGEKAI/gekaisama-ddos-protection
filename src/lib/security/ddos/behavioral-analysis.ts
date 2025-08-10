import { db } from '@/lib/db'

export interface BehaviorProfile {
  id: string
  sourceIp: string
  normalBehavior: {
    averageRequestsPerMinute: number
    averageResponseTime: number
    typicalEndpoints: string[]
    typicalUserAgents: string[]
    typicalTimeOfDay: number[]
    geographicConsistency: boolean
    sessionDuration: number
  }
  learningPeriod: {
    startTime: Date
    endTime: Date
    dataPoints: number
  }
  lastUpdated: Date
  confidence: number // 0-1, how confident we are in this profile
}

export interface AnomalyDetectionResult {
  isAnomalous: boolean
  anomalyScore: number // 0-1
  anomalyTypes: string[]
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  details: {
    requestRateDeviation: number
    responseTimeDeviation: number
    endpointDeviation: number
    userAgentDeviation: number
    timeDeviation: number
    geographicDeviation: number
  }
  recommendations: string[]
}

export class BehavioralAnalysis {
  private static instance: BehavioralAnalysis
  private behaviorProfiles = new Map<string, BehaviorProfile>()
  private learningThreshold = 100 // Minimum data points to create a profile
  private updateInterval: NodeJS.Timeout | null = null

  public static getInstance(): BehavioralAnalysis {
    if (!BehavioralAnalysis.instance) {
      BehavioralAnalysis.instance = new BehavioralAnalysis()
    }
    return BehavioralAnalysis.instance
  }

  constructor() {
    this.startPeriodicUpdate()
  }

  async analyzeBehavior(sourceIp: string, currentRequest: {
    endpoint: string
    userAgent?: string
    timestamp: Date
    responseTime?: number
  }): Promise<AnomalyDetectionResult> {
    // Get or create behavior profile for this IP
    const profile = await this.getOrCreateBehaviorProfile(sourceIp)
    
    if (!profile || profile.confidence < 0.5) {
      // Not enough data to analyze behavior
      return {
        isAnomalous: false,
        anomalyScore: 0,
        anomalyTypes: [],
        severity: 'LOW',
        details: {
          requestRateDeviation: 0,
          responseTimeDeviation: 0,
          endpointDeviation: 0,
          userAgentDeviation: 0,
          timeDeviation: 0,
          geographicDeviation: 0
        },
        recommendations: ['Continue monitoring to build behavior profile']
      }
    }

    // Get recent behavior for comparison
    const recentBehavior = await this.getRecentBehavior(sourceIp, 60) // Last 60 minutes
    
    // Calculate deviations from normal behavior
    const deviations = await this.calculateDeviations(profile, recentBehavior, currentRequest)
    
    // Determine if behavior is anomalous
    const anomalyDetection = this.detectAnomaly(deviations)
    
    // Generate recommendations
    const recommendations = this.generateAnomalyRecommendations(anomalyDetection, deviations)

    return {
      isAnomalous: anomalyDetection.isAnomalous,
      anomalyScore: anomalyDetection.score,
      anomalyTypes: anomalyDetection.types,
      severity: anomalyDetection.severity,
      details: deviations,
      recommendations
    }
  }

  private async getOrCreateBehaviorProfile(sourceIp: string): Promise<BehaviorProfile | null> {
    // Check if we have a cached profile
    const cachedProfile = this.behaviorProfiles.get(sourceIp)
    if (cachedProfile && Date.now() - cachedProfile.lastUpdated.getTime() < 3600000) {
      return cachedProfile
    }

    // Get historical data for this IP
    const historicalData = await this.getHistoricalBehavior(sourceIp)
    
    if (historicalData.length < this.learningThreshold) {
      // Not enough data to create a reliable profile
      return null
    }

    // Create behavior profile
    const profile = this.createBehaviorProfile(sourceIp, historicalData)
    
    // Cache the profile
    this.behaviorProfiles.set(sourceIp, profile)
    
    return profile
  }

  private async getHistoricalBehavior(sourceIp: string, days: number = 7) {
    const startTime = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
    
    const traffic = await db.networkTraffic.findMany({
      where: {
        sourceIp,
        timestamp: { gte: startTime }
      },
      orderBy: { timestamp: 'asc' }
    })

    // Group by time intervals (hourly)
    const hourlyData = new Map<string, any[]>()
    
    traffic.forEach(t => {
      const hourKey = new Date(t.timestamp).toISOString().slice(0, 13) // YYYY-MM-DDTHH
      if (!hourlyData.has(hourKey)) {
        hourlyData.set(hourKey, [])
      }
      hourlyData.get(hourKey)!.push(t)
    })

    return Array.from(hourlyData.entries()).map(([hour, requests]) => ({
      hour: new Date(hour + ':00:00.000Z'),
      requestCount: requests.length,
      averageResponseTime: requests.reduce((sum, r) => sum + r.duration, 0) / requests.length,
      totalBytes: requests.reduce((sum, r) => sum + r.bytesSent + r.bytesReceived, 0),
      endpoints: [...new Set(requests.map(r => r.protocol))], // Simplified - in real implementation, track actual endpoints
      protocols: [...new Set(requests.map(r => r.protocol))]
    }))
  }

  private createBehaviorProfile(sourceIp: string, historicalData: any[]): BehaviorProfile {
    if (historicalData.length === 0) {
      throw new Error('No historical data available')
    }

    // Calculate normal behavior metrics
    const requestsPerMinute = historicalData.map(d => d.requestCount)
    const responseTimes = historicalData.map(d => d.averageResponseTime)
    
    const averageRequestsPerMinute = requestsPerMinute.reduce((sum, r) => sum + r, 0) / requestsPerMinute.length
    const averageResponseTime = responseTimes.reduce((sum, r) => sum + r, 0) / responseTimes.length
    
    // Get typical endpoints (simplified)
    const allEndpoints = historicalData.flatMap(d => d.endpoints || [])
    const endpointCounts = new Map<string, number>()
    allEndpoints.forEach(endpoint => {
      endpointCounts.set(endpoint, (endpointCounts.get(endpoint) || 0) + 1)
    })
    
    const typicalEndpoints = Array.from(endpointCounts.entries())
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([endpoint]) => endpoint)

    // Analyze time patterns
    const hourOfDay = historicalData.map(d => d.hour.getHours())
    const typicalTimeOfDay = this.getTypicalTimeOfDay(hourOfDay)

    return {
      id: `profile_${sourceIp}_${Date.now()}`,
      sourceIp,
      normalBehavior: {
        averageRequestsPerMinute,
        averageResponseTime,
        typicalEndpoints,
        typicalUserAgents: [], // Would need to track user agents separately
        typicalTimeOfDay,
        geographicConsistency: true, // Would need GeoIP data
        sessionDuration: 30 // Default 30 minutes
      },
      learningPeriod: {
        startTime: historicalData[0].hour,
        endTime: historicalData[historicalData.length - 1].hour,
        dataPoints: historicalData.length
      },
      lastUpdated: new Date(),
      confidence: Math.min(historicalData.length / this.learningThreshold, 1)
    }
  }

  private getTypicalTimeOfDay(hours: number[]): number[] {
    // Find the most active hours
    const hourCounts = new Map<number, number>()
    hours.forEach(hour => {
      hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1)
    })
    
    return Array.from(hourCounts.entries())
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3)
      .map(([hour]) => hour)
  }

  private async getRecentBehavior(sourceIp: string, minutes: number) {
    const startTime = new Date(Date.now() - minutes * 60 * 1000)
    
    const traffic = await db.networkTraffic.findMany({
      where: {
        sourceIp,
        timestamp: { gte: startTime }
      },
      orderBy: { timestamp: 'desc' }
    })

    return {
      requestCount: traffic.length,
      averageResponseTime: traffic.length > 0 ? 
        traffic.reduce((sum, t) => sum + t.duration, 0) / traffic.length : 0,
      totalBytes: traffic.reduce((sum, t) => sum + t.bytesSent + t.bytesReceived, 0),
      endpoints: [...new Set(traffic.map(t => t.protocol))],
      protocols: [...new Set(traffic.map(t => t.protocol))],
      timestamps: traffic.map(t => t.timestamp)
    }
  }

  private async calculateDeviations(profile: BehaviorProfile, recentBehavior: any, currentRequest: any) {
    const normal = profile.normalBehavior
    
    // Request rate deviation
    const expectedRequestsPerMinute = normal.averageRequestsPerMinute
    const actualRequestsPerMinute = recentBehavior.requestCount
    const requestRateDeviation = Math.abs(actualRequestsPerMinute - expectedRequestsPerMinute) / expectedRequestsPerMinute

    // Response time deviation
    const expectedResponseTime = normal.averageResponseTime
    const actualResponseTime = currentRequest.responseTime || recentBehavior.averageResponseTime
    const responseTimeDeviation = Math.abs(actualResponseTime - expectedResponseTime) / expectedResponseTime

    // Endpoint deviation
    const currentEndpoint = currentRequest.endpoint
    const endpointDeviation = normal.typicalEndpoints.includes(currentEndpoint) ? 0 : 1

    // Time of day deviation
    const currentHour = currentRequest.timestamp.getHours()
    const timeDeviation = normal.typicalTimeOfDay.includes(currentHour) ? 0 : 1

    // Geographic deviation (simplified)
    const geographicDeviation = normal.geographicConsistency ? 0 : 1

    // User agent deviation (simplified)
    const userAgentDeviation = 0 // Would need user agent tracking

    return {
      requestRateDeviation: Math.min(requestRateDeviation, 1),
      responseTimeDeviation: Math.min(responseTimeDeviation, 1),
      endpointDeviation,
      userAgentDeviation,
      timeDeviation,
      geographicDeviation
    }
  }

  private detectAnomaly(deviations: any) {
    const weights = {
      requestRateDeviation: 0.3,
      responseTimeDeviation: 0.2,
      endpointDeviation: 0.2,
      userAgentDeviation: 0.1,
      timeDeviation: 0.1,
      geographicDeviation: 0.1
    }

    // Calculate weighted anomaly score
    let score = 0
    Object.entries(weights).forEach(([key, weight]) => {
      score += (deviations[key] as number) * weight
    })

    // Determine anomaly types
    const types: string[] = []
    if (deviations.requestRateDeviation > 0.5) types.push('Unusual Request Rate')
    if (deviations.responseTimeDeviation > 0.5) types.push('Abnormal Response Time')
    if (deviations.endpointDeviation > 0) types.push('Unusual Endpoint Access')
    if (deviations.timeDeviation > 0) types.push('Unusual Time Pattern')
    if (deviations.geographicDeviation > 0) types.push('Geographic Anomaly')

    // Determine severity
    let severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = 'LOW'
    if (score > 0.8) severity = 'CRITICAL'
    else if (score > 0.6) severity = 'HIGH'
    else if (score > 0.4) severity = 'MEDIUM'

    return {
      isAnomalous: score > 0.3,
      score,
      types,
      severity
    }
  }

  private generateAnomalyRecommendations(anomalyDetection: any, deviations: any) {
    const recommendations: string[] = []

    if (!anomalyDetection.isAnomalous) {
      return ['Behavior appears normal', 'Continue monitoring']
    }

    if (anomalyDetection.severity === 'CRITICAL') {
      recommendations.push('CRITICAL: Immediate investigation required')
      recommendations.push('Consider temporary IP blocking')
    }

    if (deviations.requestRateDeviation > 0.5) {
      recommendations.push('Implement rate limiting for this IP')
      recommendations.push('Monitor for potential DDoS activity')
    }

    if (deviations.responseTimeDeviation > 0.5) {
      recommendations.push('Investigate server performance issues')
      recommendations.push('Check for resource exhaustion')
    }

    if (deviations.endpointDeviation > 0) {
      recommendations.push('Review endpoint access patterns')
      recommendations.push('Verify authorization for accessed resources')
    }

    if (deviations.timeDeviation > 0) {
      recommendations.push('Investigate off-hours activity')
      recommendations.push('Consider time-based access restrictions')
    }

    if (deviations.geographicDeviation > 0) {
      recommendations.push('Verify geographic access patterns')
      recommendations.push('Consider geographic access restrictions')
    }

    return recommendations
  }

  async updateBehaviorProfile(sourceIp: string, newRequest: any) {
    const profile = await this.getOrCreateBehaviorProfile(sourceIp)
    if (!profile) return

    // Update profile with new data (simplified)
    profile.lastUpdated = new Date()
    this.behaviorProfiles.set(sourceIp, profile)
  }

  async getBehaviorStatistics() {
    const totalProfiles = this.behaviorProfiles.size
    const highConfidenceProfiles = Array.from(this.behaviorProfiles.values())
      .filter(p => p.confidence > 0.8).length

    return {
      totalProfiles,
      highConfidenceProfiles,
      averageConfidence: totalProfiles > 0 ? 
        Array.from(this.behaviorProfiles.values())
          .reduce((sum, p) => sum + p.confidence, 0) / totalProfiles : 0
    }
  }

  private startPeriodicUpdate() {
    // Update behavior profiles every hour
    this.updateInterval = setInterval(async () => {
      // Clean up old profiles
      const now = Date.now()
      for (const [ip, profile] of this.behaviorProfiles.entries()) {
        if (now - profile.lastUpdated.getTime() > 24 * 60 * 60 * 1000) { // 24 hours
          this.behaviorProfiles.delete(ip)
        }
      }
    }, 60 * 60 * 1000) // 1 hour
  }

  destroy() {
    if (this.updateInterval) {
      clearInterval(this.updateInterval)
    }
    this.behaviorProfiles.clear()
  }
}