import { NextRequest, NextResponse } from 'next/server'
import { ProtocolProtection } from '@/lib/security/ddos/protocol-protection'

export async function GET(request: NextRequest) {
  try {
    const protocolProtection = ProtocolProtection.getInstance()
    const stats = await protocolProtection.getProtocolStatistics()
    
    return NextResponse.json({
      success: true,
      data: stats
    })
  } catch (error) {
    console.error('Error getting protocol stats:', error)
    return NextResponse.json(
      { error: 'Failed to get protocol statistics' },
      { status: 500 }
    )
  }
}