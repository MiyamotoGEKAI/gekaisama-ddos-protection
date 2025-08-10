import { NextRequest, NextResponse } from 'next/server'
import { DDoSDetectionEngine } from '@/lib/security/ddos/detection-engine'

export async function GET(request: NextRequest) {
  try {
    const detectionEngine = DDoSDetectionEngine.getInstance()
    const timeRange = request.nextUrl.searchParams.get('timeRange') as '1h' | '24h' | '7d' || '24h'
    
    const stats = await detectionEngine.getAttackStatistics(timeRange)
    
    return NextResponse.json({
      success: true,
      data: stats
    })
  } catch (error) {
    console.error('Error getting DDoS stats:', error)
    return NextResponse.json(
      { error: 'Failed to get DDoS statistics' },
      { status: 500 }
    )
  }
}