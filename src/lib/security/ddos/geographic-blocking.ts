import { db } from '@/lib/db'

export interface GeoLocation {
  country: string
  country_code: string
  region: string
  city: string
  latitude: number
  longitude: number
  isp: string
  organization: string
}

export interface GeoRiskScore {
  country: string
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  riskScore: number // 0-100
  factors: {
    threatActivity: number
    botnetActivity: number
    proxyUsage: number
    reputationScore: number
  }
  lastUpdated: Date
}

export interface GeoBlockRule {
  id: string
  country: string
  country_code: string
  reason: string
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  action: 'BLOCK' | 'MONITOR' | 'THROTTLE'
  isActive: boolean
  createdAt: Date
  expiresAt?: Date
}

export interface GeoAnalysisResult {
  location: GeoLocation
  risk: GeoRiskScore
  isBlocked: boolean
  blockReason?: string
  recommendations: string[]
  threatIntelligence: {
    knownBotnets: boolean
    proxyDetected: boolean
    torExitNode: boolean
    hostingProvider: boolean
  }
}

export class GeographicBlocking {
  private static instance: GeographicBlocking
  private geoCache = new Map<string, { location: GeoLocation; timestamp: number }>()
  private riskScores = new Map<string, GeoRiskScore>()
  private blockRules = new Map<string, GeoBlockRule>()
  private cacheTimeout = 24 * 60 * 60 * 1000 // 24 hours

  public static getInstance(): GeographicBlocking {
    if (!GeographicBlocking.instance) {
      GeographicBlocking.instance = new GeographicBlocking()
    }
    return GeographicBlocking.instance
  }

  constructor() {
    this.initializeDefaultRiskScores()
    this.initializeDefaultBlockRules()
  }

  async analyzeGeographicRisk(ip: string): Promise<GeoAnalysisResult> {
    // Get geographic location
    const location = await this.getGeoLocation(ip)
    
    // Get risk score for the country
    const risk = await this.getCountryRiskScore(location.country_code)
    
    // Check if IP should be blocked
    const blockCheck = await this.shouldBlockIP(ip, location, risk)
    
    // Get threat intelligence
    const threatIntelligence = await this.getThreatIntelligence(ip, location)
    
    // Generate recommendations
    const recommendations = this.generateGeoRecommendations(location, risk, threatIntelligence)

    return {
      location,
      risk,
      isBlocked: blockCheck.isBlocked,
      blockReason: blockCheck.reason,
      recommendations,
      threatIntelligence
    }
  }

  private async getGeoLocation(ip: string): Promise<GeoLocation> {
    // Check cache first
    const cached = this.geoCache.get(ip)
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.location
    }

    // In a real implementation, this would use a GeoIP database or API
    // For now, we'll simulate the response
    const location: GeoLocation = this.simulateGeoLocation(ip)
    
    // Cache the result
    this.geoCache.set(ip, {
      location,
      timestamp: Date.now()
    })

    return location
  }

  private simulateGeoLocation(ip: string): GeoLocation {
    // Simulate different countries based on IP patterns
    const firstOctet = parseInt(ip.split('.')[0])
    
    const countryMap: Record<number, GeoLocation> = {
      1: { country: 'United States', country_code: 'US', region: 'California', city: 'San Francisco', latitude: 37.7749, longitude: -122.4194, isp: 'Comcast', organization: 'Comcast Corporation' },
      2: { country: 'China', country_code: 'CN', region: 'Beijing', city: 'Beijing', latitude: 39.9042, longitude: 116.4074, isp: 'China Telecom', organization: 'China Telecom Group' },
      3: { country: 'Russia', country_code: 'RU', region: 'Moscow', city: 'Moscow', latitude: 55.7558, longitude: 37.6173, isp: 'Rostelecom', organization: 'Rostelecom' },
      4: { country: 'Brazil', country_code: 'BR', region: 'São Paulo', city: 'São Paulo', latitude: -23.5505, longitude: -46.6333, isp: 'Vivo', organization: 'Telefônica Brasil' },
      5: { country: 'India', country_code: 'IN', region: 'Karnataka', city: 'Bangalore', latitude: 12.9716, longitude: 77.5946, isp: 'Jio', organization: 'Reliance Jio' },
      8: { country: 'Germany', country_code: 'DE', region: 'Bavaria', city: 'Munich', latitude: 48.1351, longitude: 11.5820, isp: 'Deutsche Telekom', organization: 'Deutsche Telekom AG' },
      19: { country: 'South Korea', country_code: 'KR', region: 'Seoul', city: 'Seoul', latitude: 37.5665, longitude: 126.9780, isp: 'KT', organization: 'KT Corporation' }
    }

    return countryMap[firstOctet] || {
      country: 'Unknown',
      country_code: 'XX',
      region: 'Unknown',
      city: 'Unknown',
      latitude: 0,
      longitude: 0,
      isp: 'Unknown ISP',
      organization: 'Unknown Organization'
    }
  }

  private async getCountryRiskScore(countryCode: string): Promise<GeoRiskScore> {
    // Check cache first
    const cached = this.riskScores.get(countryCode)
    if (cached && Date.now() - cached.lastUpdated.getTime() < 60 * 60 * 1000) { // 1 hour
      return cached
    }

    // Get or create risk score
    let riskScore = cached
    if (!riskScore) {
      riskScore = await this.calculateCountryRiskScore(countryCode)
      this.riskScores.set(countryCode, riskScore)
    }

    return riskScore
  }

  private async calculateCountryRiskScore(countryCode: string): Promise<GeoRiskScore> {
    // In a real implementation, this would use threat intelligence feeds
    // For now, we'll use predefined risk scores
    const predefinedRisks: Record<string, GeoRiskScore> = {
      'CN': {
        country: 'China',
        riskLevel: 'HIGH',
        riskScore: 75,
        factors: {
          threatActivity: 80,
          botnetActivity: 70,
          proxyUsage: 60,
          reputationScore: 75
        },
        lastUpdated: new Date()
      },
      'RU': {
        country: 'Russia',
        riskLevel: 'HIGH',
        riskScore: 80,
        factors: {
          threatActivity: 85,
          botnetActivity: 75,
          proxyUsage: 70,
          reputationScore: 80
        },
        lastUpdated: new Date()
      },
      'BR': {
        country: 'Brazil',
        riskLevel: 'MEDIUM',
        riskScore: 55,
        factors: {
          threatActivity: 60,
          botnetActivity: 50,
          proxyUsage: 45,
          reputationScore: 55
        },
        lastUpdated: new Date()
      },
      'IN': {
        country: 'India',
        riskLevel: 'MEDIUM',
        riskScore: 45,
        factors: {
          threatActivity: 50,
          botnetActivity: 40,
          proxyUsage: 35,
          reputationScore: 45
        },
        lastUpdated: new Date()
      },
      'KR': {
        country: 'South Korea',
        riskLevel: 'LOW',
        riskScore: 25,
        factors: {
          threatActivity: 30,
          botnetActivity: 20,
          proxyUsage: 15,
          reputationScore: 25
        },
        lastUpdated: new Date()
      },
      'US': {
        country: 'United States',
        riskLevel: 'LOW',
        riskScore: 20,
        factors: {
          threatActivity: 25,
          botnetActivity: 15,
          proxyUsage: 20,
          reputationScore: 20
        },
        lastUpdated: new Date()
      },
      'DE': {
        country: 'Germany',
        riskLevel: 'LOW',
        riskScore: 15,
        factors: {
          threatActivity: 20,
          botnetActivity: 10,
          proxyUsage: 15,
          reputationScore: 15
        },
        lastUpdated: new Date()
      }
    }

    return predefinedRisks[countryCode] || {
      country: 'Unknown',
      riskLevel: 'MEDIUM',
      riskScore: 50,
      factors: {
        threatActivity: 50,
        botnetActivity: 50,
        proxyUsage: 50,
        reputationScore: 50
      },
      lastUpdated: new Date()
    }
  }

  private async shouldBlockIP(ip: string, location: GeoLocation, risk: GeoRiskScore): Promise<{ isBlocked: boolean; reason?: string }> {
    // Check if IP is already blocked
    const existingBlock = await db.blockedIp.findFirst({
      where: { ip, isActive: true }
    })

    if (existingBlock) {
      return {
        isBlocked: true,
        reason: `Previously blocked: ${existingBlock.reason}`
      }
    }

    // Check geographic block rules
    const blockRule = this.blockRules.get(location.country_code)
    if (blockRule && blockRule.isActive) {
      if (blockRule.action === 'BLOCK') {
        return {
          isBlocked: true,
          reason: `Geographic block: ${blockRule.reason}`
        }
      }
    }

    // Auto-block based on risk score
    if (risk.riskScore >= 80 && risk.riskLevel === 'CRITICAL') {
      return {
        isBlocked: true,
        reason: `Auto-blocked: High risk country (${risk.country})`
      }
    }

    return { isBlocked: false }
  }

  private async getThreatIntelligence(ip: string, location: GeoLocation) {
    // In a real implementation, this would query threat intelligence APIs
    // For now, we'll simulate the response based on country risk
    const riskScore = this.riskScores.get(location.country_code)?.riskScore || 50

    return {
      knownBotnets: riskScore > 70,
      proxyDetected: riskScore > 60,
      torExitNode: riskScore > 80,
      hostingProvider: location.isp.toLowerCase().includes('hosting') || 
                      location.isp.toLowerCase().includes('datacenter') ||
                      location.isp.toLowerCase().includes('cloud')
    }
  }

  private generateGeoRecommendations(location: GeoLocation, risk: GeoRiskScore, threatIntelligence: any): string[] {
    const recommendations: string[] = []

    if (risk.riskScore >= 80) {
      recommendations.push('CRITICAL: Consider blocking this country entirely')
      recommendations.push('Enable enhanced monitoring for this geographic region')
    } else if (risk.riskScore >= 60) {
      recommendations.push('Implement rate limiting for this country')
      recommendations.push('Require additional authentication for users from this region')
    }

    if (threatIntelligence.knownBotnets) {
      recommendations.push('Block known botnet IPs from this country')
      recommendations.push('Implement behavioral analysis for traffic patterns')
    }

    if (threatIntelligence.proxyDetected) {
      recommendations.push('Block proxy and VPN connections')
      recommendations.push('Require direct IP connections')
    }

    if (threatIntelligence.torExitNode) {
      recommendations.push('Block Tor exit nodes')
      recommendations.push('Monitor for anonymous browsing attempts')
    }

    if (threatIntelligence.hostingProvider) {
      recommendations.push('Implement CAPTCHA for hosting provider IPs')
      recommendations.push('Monitor for automated access patterns')
    }

    if (recommendations.length === 0) {
      recommendations.push('Normal geographic access pattern detected')
      recommendations.push('Continue standard monitoring')
    }

    return recommendations
  }

  async createGeoBlockRule(rule: Omit<GeoBlockRule, 'id' | 'createdAt'>): Promise<GeoBlockRule> {
    const newRule: GeoBlockRule = {
      ...rule,
      id: `geo_${rule.country_code}_${Date.now()}`,
      createdAt: new Date()
    }

    this.blockRules.set(rule.country_code, newRule)
    
    // Log the rule creation
    await db.securityEvent.create({
      data: {
        type: 'GEO_BLOCK_RULE_CREATED',
        severity: rule.severity,
        source: 'SYSTEM',
        target: rule.country,
        description: `Geographic block rule created for ${rule.country}`,
        details: JSON.stringify({
          countryCode: rule.country_code,
          action: rule.action,
          reason: rule.reason
        })
      }
    })

    return newRule
  }

  async removeGeoBlockRule(countryCode: string): Promise<boolean> {
    const rule = this.blockRules.get(countryCode)
    if (!rule) return false

    this.blockRules.delete(countryCode)
    
    // Log the rule removal
    await db.securityEvent.create({
      data: {
        type: 'GEO_BLOCK_RULE_REMOVED',
        severity: 'INFO',
        source: 'SYSTEM',
        target: rule.country,
        description: `Geographic block rule removed for ${rule.country}`,
        details: JSON.stringify({
          countryCode,
          previousAction: rule.action
        })
      }
    })

    return true
  }

  async getGeoBlockRules(): Promise<GeoBlockRule[]> {
    return Array.from(this.blockRules.values()).filter(rule => rule.isActive)
  }

  async getCountryStatistics(): Promise<{
    totalCountries: number
    blockedCountries: number
    highRiskCountries: number
    topThreatCountries: Array<{ country: string; riskScore: number; threatCount: number }>
  }> {
    const blockedCountries = Array.from(this.blockRules.values()).filter(rule => rule.isActive).length
    const highRiskCountries = Array.from(this.riskScores.values()).filter(risk => risk.riskLevel === 'HIGH' || risk.riskLevel === 'CRITICAL').length

    // Get top threat countries based on recent security events
    const recentEvents = await db.securityEvent.findMany({
      where: {
        timestamp: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Last 24 hours
      }
    })

    const countryThreatCounts = new Map<string, number>()
    recentEvents.forEach(event => {
      // Extract country from event details (simplified)
      const country = event.target // In real implementation, parse from details
      countryThreatCounts.set(country, (countryThreatCounts.get(country) || 0) + 1)
    })

    const topThreatCountries = Array.from(countryThreatCounts.entries())
      .map(([country, threatCount]) => {
        const countryCode = Object.entries(this.riskScores)
          .find(([, risk]) => risk.country === country)?.[0] || 'XX'
        const riskScore = this.riskScores.get(countryCode)?.riskScore || 0
        
        return { country, riskScore, threatCount }
      })
      .sort((a, b) => b.threatCount - a.threatCount)
      .slice(0, 10)

    return {
      totalCountries: this.riskScores.size,
      blockedCountries,
      highRiskCountries,
      topThreatCountries
    }
  }

  private initializeDefaultRiskScores() {
    // Initialize with some default risk scores
    const defaultCountries = ['US', 'CN', 'RU', 'BR', 'IN', 'KR', 'DE', 'GB', 'FR', 'JP']
    
    defaultCountries.forEach(countryCode => {
      if (!this.riskScores.has(countryCode)) {
        this.calculateCountryRiskScore(countryCode).then(riskScore => {
          this.riskScores.set(countryCode, riskScore)
        })
      }
    })
  }

  private initializeDefaultBlockRules() {
    // Initialize with some default block rules for high-risk countries
    const defaultRules: Omit<GeoBlockRule, 'id' | 'createdAt'>[] = [
      {
        country: 'North Korea',
        country_code: 'KP',
        reason: 'High threat activity region',
        severity: 'CRITICAL',
        action: 'BLOCK',
        isActive: true
      }
    ]

    defaultRules.forEach(rule => {
      this.blockRules.set(rule.country_code, {
        ...rule,
        id: `geo_${rule.country_code}_${Date.now()}`,
        createdAt: new Date()
      })
    })
  }

  async updateRiskScores() {
    // Update risk scores periodically
    for (const [countryCode, riskScore] of this.riskScores.entries()) {
      const updatedScore = await this.calculateCountryRiskScore(countryCode)
      this.riskScores.set(countryCode, updatedScore)
    }
  }

  clearCache() {
    this.geoCache.clear()
  }
}