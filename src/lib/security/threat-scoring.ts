import { db } from '@/lib/db'

export interface ThreatScoreFactors {
  trafficVolume: number
  responseTime: number
  suspiciousActivity: boolean
  reputationScore: number
  knownAttacks: number
  isBlacklisted: boolean
  portScanning: boolean
  bruteForce: boolean
  unusualTraffic: boolean
  geographicRisk: number
}

export interface ThreatAssessment {
  riskScore: number
  threatLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  category: string
  confidence: number
  factors: ThreatScoreFactors
  recommendations: string[]
}

export class ThreatScoringEngine {
  private static instance: ThreatScoringEngine

  static getInstance(): ThreatScoringEngine {
    if (!ThreatScoringEngine.instance) {
      ThreatScoringEngine.instance = new ThreatScoringEngine()
    }
    return ThreatScoringEngine.instance
  }

  async calculateThreatScore(factors: ThreatScoreFactors): Promise<ThreatAssessment> {
    let score = 0
    const weights = {
      trafficVolume: 0.15,
      responseTime: 0.10,
      suspiciousActivity: 0.20,
      reputationScore: 0.25,
      knownAttacks: 0.15,
      isBlacklisted: 0.30,
      portScanning: 0.25,
      bruteForce: 0.20,
      unusualTraffic: 0.15,
      geographicRisk: 0.10
    }

    // Calculate weighted score
    score += Math.min(factors.trafficVolume / 1000, 1) * weights.trafficVolume * 100
    score += Math.min(factors.responseTime / 1000, 1) * weights.responseTime * 100
    score += (factors.suspiciousActivity ? 1 : 0) * weights.suspiciousActivity * 100
    score += (100 - factors.reputationScore) * weights.reputationScore
    score += Math.min(factors.knownAttacks * 20, 100) * weights.knownAttacks
    score += (factors.isBlacklisted ? 1 : 0) * weights.isBlacklisted * 100
    score += (factors.portScanning ? 1 : 0) * weights.portScanning * 100
    score += (factors.bruteForce ? 1 : 0) * weights.bruteForce * 100
    score += (factors.unusualTraffic ? 1 : 0) * weights.unusualTraffic * 100
    score += factors.geographicRisk * weights.geographicRisk

    // Normalize score to 0-100
    score = Math.min(Math.max(score, 0), 100)

    const threatLevel = this.getThreatLevel(score)
    const category = this.determineThreatCategory(factors)
    const confidence = this.calculateConfidence(factors)
    const recommendations = this.generateRecommendations(factors, score, threatLevel)

    return {
      riskScore: Math.round(score),
      threatLevel,
      category,
      confidence,
      factors,
      recommendations
    }
  }

  private getThreatLevel(score: number): 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' {
    if (score >= 80) return 'CRITICAL'
    if (score >= 60) return 'HIGH'
    if (score >= 40) return 'MEDIUM'
    return 'LOW'
  }

  private determineThreatCategory(factors: ThreatScoreFactors): string {
    if (factors.portScanning || factors.bruteForce) return 'INTRUSION'
    if (factors.trafficVolume > 500) return 'DDOS'
    if (factors.isBlacklisted || factors.knownAttacks > 0) return 'MALWARE'
    if (factors.suspiciousActivity) return 'PHISHING'
    return 'SUSPICIOUS'
  }

  private calculateConfidence(factors: ThreatScoreFactors): number {
    let confidence = 0.5 // Base confidence

    // Increase confidence based on clear indicators
    if (factors.isBlacklisted) confidence += 0.3
    if (factors.portScanning) confidence += 0.2
    if (factors.knownAttacks > 0) confidence += 0.15
    if (factors.bruteForce) confidence += 0.15
    if (factors.reputationScore < 30) confidence += 0.1

    return Math.min(confidence, 1.0)
  }

  private generateRecommendations(
    factors: ThreatScoreFactors, 
    score: number, 
    threatLevel: string
  ): string[] {
    const recommendations: string[] = []

    if (threatLevel === 'CRITICAL') {
      recommendations.push('IMMEDIATE ACTION REQUIRED: Block IP address immediately')
      recommendations.push('Enable all security protocols and monitoring')
      recommendations.push('Contact security team for incident response')
    }

    if (threatLevel === 'HIGH') {
      recommendations.push('Consider blocking the IP address temporarily')
      recommendations.push('Increase monitoring frequency')
      recommendations.push('Review all recent activities from this IP')
    }

    if (factors.portScanning) {
      recommendations.push('Configure firewall to block port scanning attempts')
      recommendations.push('Implement intrusion detection system alerts')
    }

    if (factors.bruteForce) {
      recommendations.push('Enable account lockout policies')
      recommendations.push('Implement rate limiting on authentication endpoints')
    }

    if (factors.trafficVolume > 500) {
      recommendations.push('Implement rate limiting')
      recommendations.push('Consider DDoS protection services')
      recommendations.push('Monitor bandwidth usage closely')
    }

    if (factors.isBlacklisted) {
      recommendations.push('IP is blacklisted - verify legitimacy before allowing')
      recommendations.push('Check threat intelligence feeds for more information')
    }

    if (factors.reputationScore < 50) {
      recommendations.push('Monitor IP reputation changes')
      recommendations.push('Consider additional verification steps')
    }

    if (recommendations.length === 0) {
      recommendations.push('Continue normal monitoring')
      recommendations.push('Review security logs periodically')
    }

    return recommendations
  }

  async saveThreatAnalysis(
    ip: string, 
    assessment: ThreatAssessment, 
    additionalData?: any
  ): Promise<void> {
    try {
      await db.threatAnalysis.create({
        data: {
          ip,
          riskScore: assessment.riskScore,
          threatLevel: assessment.threatLevel,
          category: assessment.category,
          trafficData: JSON.stringify(assessment.factors),
          aiAssessment: `AI-generated threat assessment with ${Math.round(assessment.confidence * 100)}% confidence`,
          recommendations: JSON.stringify(assessment.recommendations),
          threatIndicators: JSON.stringify({
            portScanning: assessment.factors.portScanning,
            bruteForce: assessment.factors.bruteForce,
            unusualTraffic: assessment.factors.unusualTraffic
          }),
          reputationData: JSON.stringify({
            score: assessment.factors.reputationScore,
            knownAttacks: assessment.factors.knownAttacks,
            isBlacklisted: assessment.factors.isBlacklisted
          })
        }
      })

      // Create security event if threat level is HIGH or CRITICAL
      if (assessment.threatLevel === 'HIGH' || assessment.threatLevel === 'CRITICAL') {
        await db.securityEvent.create({
          data: {
            type: 'THREAT_DETECTED',
            severity: assessment.threatLevel,
            source: 'IP',
            target: ip,
            description: `${assessment.category} threat detected with risk score ${assessment.riskScore}`,
            details: JSON.stringify({
              assessment,
              additionalData
            })
          }
        })
      }
    } catch (error) {
      console.error('Error saving threat analysis:', error)
    }
  }

  async getThreatHistory(ip: string, limit: number = 10): Promise<ThreatAssessment[]> {
    try {
      const analyses = await db.threatAnalysis.findMany({
        where: { ip },
        orderBy: { timestamp: 'desc' },
        take: limit
      })

      return analyses.map(analysis => ({
        riskScore: analysis.riskScore,
        threatLevel: analysis.threatLevel as any,
        category: analysis.category,
        confidence: 0.8, // Default confidence
        factors: JSON.parse(analysis.trafficData || '{}'),
        recommendations: JSON.parse(analysis.recommendations || '[]')
      }))
    } catch (error) {
      console.error('Error getting threat history:', error)
      return []
    }
  }
}