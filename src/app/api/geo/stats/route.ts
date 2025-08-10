import { NextRequest, NextResponse } from 'next/server'
import { GeographicBlocking } from '@/lib/security/ddos/geographic-blocking'

export async function GET(request: NextRequest) {
  try {
    const geoBlocking = GeographicBlocking.getInstance()
    const stats = await geoBlocking.getCountryStatistics()
    
    return NextResponse.json({
      success: true,
      data: stats
    })
  } catch (error) {
    console.error('Error getting geo stats:', error)
    return NextResponse.json(
      { error: 'Failed to get geographic statistics' },
      { status: 500 }
    )
  }
}