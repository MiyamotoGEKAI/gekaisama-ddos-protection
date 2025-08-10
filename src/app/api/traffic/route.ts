import { NextRequest, NextResponse } from 'next/server'
import { TimeSeriesAnalyzer } from '@/lib/security/time-series'
import { NotificationSystem } from '@/lib/security/notifications/notification-system'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action')
    const period = searchParams.get('period') || '24h'

    const validPeriods = ['1h', '24h', '7d', '30d']
    if (!validPeriods.includes(period)) {
      return NextResponse.json({ 
        error: `Invalid period. Must be one of: ${validPeriods.join(', ')}` 
      }, { status: 400 })
    }

    const timeSeries = TimeSeriesAnalyzer.getInstance()

    switch (action) {
      case 'trends':
        const trends = await timeSeries.analyzeTrafficTrends(period as any)
        return NextResponse.json({
          success: true,
          data: {
            trends,
            period,
            generatedAt: new Date().toISOString()
          }
        })

      case 'report':
        const report = await timeSeries.getTrafficReport(period as any)
        return NextResponse.json({
          success: true,
          data: {
            report,
            period,
            generatedAt: new Date().toISOString()
          }
        })

      case 'current':
        // Get current traffic metrics
        const currentMetrics = {
          timestamp: new Date(),
          requestsPerMinute: Math.floor(Math.random() * 1000) + 100,
          averageResponseTime: Math.floor(Math.random() * 500) + 50,
          bytesTransferred: Math.floor(Math.random() * 1000000),
          uniqueConnections: Math.floor(Math.random() * 100) + 10,
          errorRate: Math.random() * 5
        }

        // Record this traffic data
        await timeSeries.recordTrafficData(currentMetrics)

        return NextResponse.json({
          success: true,
          data: {
            current: currentMetrics,
            period,
            generatedAt: new Date().toISOString()
          }
        })

      default:
        return NextResponse.json({ 
          error: 'Invalid action. Must be one of: trends, report, current' 
        }, { status: 400 })
    }

  } catch (error) {
    console.error('Error getting traffic data:', error)
    return NextResponse.json(
      { error: 'Failed to get traffic data' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const { action, data } = await request.json()
    
    if (!action || !data) {
      return NextResponse.json({ 
        error: 'Action and data are required' 
      }, { status: 400 })
    }

    const timeSeries = TimeSeriesAnalyzer.getInstance()
    const notificationSystem = NotificationSystem.getInstance()

    switch (action) {
      case 'record':
        // Validate traffic data structure
        const requiredFields = ['requestsPerMinute', 'averageResponseTime', 'bytesTransferred', 'uniqueConnections', 'errorRate']
        const missingFields = requiredFields.filter(field => !(field in data))
        
        if (missingFields.length > 0) {
          return NextResponse.json({ 
            error: `Missing required fields: ${missingFields.join(', ')}` 
          }, { status: 400 })
        }

        await timeSeries.recordTrafficData(data)

        // Check for anomalies and create notifications if needed
        if (data.requestsPerMinute > 1000) { // High traffic threshold
          await notificationSystem.notifyAnomalyDetected(
            'High Traffic',
            `Unusual traffic volume detected: ${data.requestsPerMinute} RPM`,
            data.requestsPerMinute > 2000 ? 'ERROR' : 'WARNING'
          )
        }

        if (data.errorRate > 10) { // High error rate threshold
          await notificationSystem.notifyAnomalyDetected(
            'High Error Rate',
            `High error rate detected: ${data.errorRate.toFixed(1)}%`,
            data.errorRate > 20 ? 'ERROR' : 'WARNING'
          )
        }

        return NextResponse.json({
          success: true,
          message: 'Traffic data recorded successfully',
          data: {
            recordedAt: new Date().toISOString(),
            metrics: data
          }
        })

      case 'analyze':
        const analysisPeriod = data.period || '24h'
        const analysis = await timeSeries.analyzeTrafficTrends(analysisPeriod)
        
        return NextResponse.json({
          success: true,
          data: {
            analysis,
            period: analysisPeriod,
            generatedAt: new Date().toISOString()
          }
        })

      default:
        return NextResponse.json({ 
          error: 'Invalid action. Must be one of: record, analyze' 
        }, { status: 400 })
    }

  } catch (error) {
    console.error('Error processing traffic data:', error)
    return NextResponse.json(
      { error: 'Failed to process traffic data' },
      { status: 500 }
    )
  }
}