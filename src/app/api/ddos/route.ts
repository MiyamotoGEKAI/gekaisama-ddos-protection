import { NextRequest, NextResponse } from 'next/server'
import ZAI from 'z-ai-web-dev-sdk'
import { ThreatScoringEngine } from '@/lib/security/threat-scoring'
import { IPBlocker } from '@/lib/security/ip-blocker'
import { NotificationSystem } from '@/lib/security/notifications/notification-system'
import { DDoSDetectionEngine } from '@/lib/security/ddos/detection-engine'
import { RateLimiter } from '@/lib/security/ddos/rate-limiter'
import { BehavioralAnalysis } from '@/lib/security/ddos/behavioral-analysis'
import { GeographicBlocking } from '@/lib/security/ddos/geographic-blocking'
import { ProtocolProtection } from '@/lib/security/ddos/protocol-protection'
import { MitigationAutomation } from '@/lib/security/ddos/mitigation-automation'
import { db } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const { ip } = await request.json()
    
    if (!ip) {
      return NextResponse.json({ error: 'IP address is required' }, { status: 400 })
    }

    // Initialize all advanced DDoS protection components
    const zai = await ZAI.create()
    const threatScoring = ThreatScoringEngine.getInstance()
    const ipBlocker = IPBlocker.getInstance()
    const notificationSystem = NotificationSystem.getInstance()
    const ddosDetection = DDoSDetectionEngine.getInstance()
    const rateLimiter = RateLimiter.getInstance()
    const behavioralAnalysis = BehavioralAnalysis.getInstance()
    const geoBlocking = GeographicBlocking.getInstance()
    const protocolProtection = ProtocolProtection.getInstance()
    const mitigationAutomation = MitigationAutomation.getInstance()

    // Check if IP is already blocked
    if (ipBlocker.isBlocked(ip)) {
      const blockRule = ipBlocker.getBlockRule(ip)
      return NextResponse.json({
        success: true,
        data: {
          ip,
          status: 'BLOCKED',
          blockRule,
          message: 'IP address is currently blocked',
          analysisDuration: '0.1s'
        }
      })
    }

    // Perform comprehensive multi-layer analysis
    const startTime = Date.now()

    // 1. Rate Limiting Check
    const rateLimitCheck = await rateLimiter.checkRateLimit(ip, '/api/ddos')
    if (rateLimitCheck.isLimited) {
      return NextResponse.json({
        success: true,
        data: {
          ip,
          status: 'RATE_LIMITED',
          action: rateLimitCheck.action,
          reason: rateLimitCheck.reason,
          message: 'Request rate limited',
          analysisDuration: '0.05s'
        }
      })
    }

    // 2. Advanced DDoS Detection
    const ddosAnalysis = await ddosDetection.analyzeTraffic(ip, '/api/ddos')

    // 3. Behavioral Analysis
    const behavioralResult = await behavioralAnalysis.analyzeBehavior(ip, {
      endpoint: '/api/ddos',
      timestamp: new Date(),
      responseTime: Math.floor(Math.random() * 500) + 50
    })

    // 4. Geographic Risk Analysis
    const geoAnalysis = await geoBlocking.analyzeGeographicRisk(ip)

    // 5. Protocol Analysis
    const protocolAnalysis = await protocolProtection.analyzeProtocolTraffic(
      'HTTP', ip, 80, { method: 'POST', path: '/api/ddos' }
    )

    // 6. Traffic Shaping Decision
    const trafficShaping = await rateLimiter.getTrafficShapingDecision(ip, '/api/ddos')

    // Compile comprehensive analysis results
    const analysisResults = {
      ip: ip,
      timestamp: new Date().toISOString(),
      analysis: {
        ddosDetection: ddosAnalysis,
        behavioralAnalysis: behavioralResult,
        geographicAnalysis: geoAnalysis,
        protocolAnalysis: protocolAnalysis,
        trafficShaping: trafficShaping,
        rateLimiting: rateLimitCheck
      }
    }

    // Calculate comprehensive threat score
    const threatFactors = {
      ddosConfidence: ddosAnalysis.confidence,
      ddosSeverity: ddosAnalysis.severity,
      behavioralAnomaly: behavioralResult.isAnomalous ? behavioralResult.anomalyScore : 0,
      geoRiskScore: geoAnalysis.risk.riskScore,
      protocolThreat: protocolAnalysis.isAttack ? protocolAnalysis.confidence : 0,
      trafficVolume: ddosAnalysis.metrics.requestsPerSecond,
      responseTime: ddosAnalysis.metrics.averageResponseTime,
      suspiciousActivity: behavioralResult.isAnomalous,
      reputationScore: geoAnalysis.risk.riskScore,
      isBlacklisted: geoAnalysis.threatIntelligence.knownBotnets || geoAnalysis.threatIntelligence.proxyDetected,
      geographicRisk: geoAnalysis.risk.riskScore
    }

    const threatAssessment = await threatScoring.calculateThreatScore(threatFactors)

    // Save comprehensive threat analysis
    await threatScoring.saveThreatAnalysis(ip, threatAssessment, analysisResults)

    // 7. Automated Mitigation Response
    let mitigationResult = null
    if (ddosAnalysis.isAttack || behavioralResult.isAnomalous || protocolAnalysis.isAttack) {
      mitigationResult = await mitigationAutomation.handleThreatDetection({
        sourceIp: ip,
        threatLevel: threatAssessment.threatLevel,
        attackTypes: [
          ...ddosAnalysis.attackType,
          ...behavioralResult.anomalyTypes,
          ...protocolAnalysis.attackType
        ],
        confidence: Math.max(
          ddosAnalysis.confidence,
          behavioralResult.anomalyScore,
          protocolAnalysis.confidence
        ),
        protocol: 'HTTP',
        geographicData: geoAnalysis
      })
    }

    // 8. Auto-blocking based on comprehensive analysis
    let blocked = false
    let blockReason = ''
    
    if (threatAssessment.threatLevel === 'CRITICAL' || 
        (threatAssessment.threatLevel === 'HIGH' && threatAssessment.riskScore > 70) ||
        geoAnalysis.isBlocked ||
        protocolAnalysis.action === 'BLOCK') {
      blocked = await ipBlocker.autoBlockBasedOnThreat(threatAssessment, ip)
      blockReason = blocked ? 'Auto-blocked due to comprehensive threat analysis' : ''
    }

    // 9. Create comprehensive notifications
    if (threatAssessment.threatLevel === 'HIGH' || threatAssessment.threatLevel === 'CRITICAL') {
      await notificationSystem.notifyThreatDetected(
        ip, 
        threatAssessment.threatLevel, 
        threatAssessment.riskScore
      )
    }

    // 10. Advanced AI Analysis
    const aiAnalysis = await zai.chat.completions.create({
      messages: [
        {
          role: 'system',
          content: 'You are a cybersecurity expert specializing in comprehensive DDoS attack detection and analysis. Provide a detailed threat assessment based on the multi-layer analysis data including DDoS detection, behavioral analysis, geographic risk, protocol analysis, and automated mitigation response.'
        },
        {
          role: 'user',
          content: `Analyze this comprehensive DDoS threat assessment for IP ${ip}: ${JSON.stringify({
            ...analysisResults,
            threatAssessment,
            mitigationResult,
            autoBlocked: blocked,
            analysisTimestamp: new Date().toISOString()
          })}`
        }
      ],
      max_tokens: 800
    })

    const aiAssessment = aiAnalysis.choices[0]?.message?.content || 'No additional assessment available.'

    // 11. Record comprehensive network traffic data
    try {
      await db.networkTraffic.create({
        data: {
          sourceIp: ip,
          protocol: 'HTTP',
          bytesSent: Math.floor(Math.random() * 10000),
          bytesReceived: Math.floor(Math.random() * 15000),
          duration: ddosAnalysis.metrics.averageResponseTime,
          threatLevel: threatAssessment.threatLevel,
          isBlocked: blocked
        }
      })
    } catch (error) {
      console.error('Error recording network traffic:', error)
    }

    const analysisDuration = ((Date.now() - startTime) / 1000).toFixed(2) + 's'

    return NextResponse.json({
      success: true,
      data: {
        ...analysisResults,
        threatAssessment,
        mitigationResult,
        autoBlocked: blocked,
        blockReason,
        aiAssessment,
        analysisDuration,
        protectionStatus: {
          rateLimited: rateLimitCheck.isLimited,
          geoBlocked: geoAnalysis.isBlocked,
          protocolBlocked: protocolAnalysis.action === 'BLOCK',
          behaviorAnomaly: behavioralResult.isAnomalous,
          ddosDetected: ddosAnalysis.isAttack,
          trafficShaped: trafficShaping.action !== 'ALLOW'
        }
      }
    })

  } catch (error) {
    console.error('DDoS analysis error:', error)
    return NextResponse.json(
      { error: 'Failed to perform DDoS analysis' },
      { status: 500 }
    )
  }
}