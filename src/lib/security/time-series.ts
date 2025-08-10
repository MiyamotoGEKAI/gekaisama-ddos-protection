import { db } from '@/lib/db'

export interface TrafficDataPoint {
  timestamp: Date
  requestsPerMinute: number
  averageResponseTime: number
  bytesTransferred: number
  uniqueConnections: number
  errorRate: number
}

export interface TrafficTrend {
  period: string // '1h', '24h', '7d', '30d'
  trend: 'increasing' | 'decreasing' | 'stable'
  changePercentage: number
  peakTime: Date
  averageLoad: number
  anomalyDetected: boolean
  anomalyScore: number
  forecast: {
    nextHour: number
    next24h: number
    confidence: number
  }
}

export class TimeSeriesAnalyzer {
  private static instance: TimeSeriesAnalyzer
  private trafficCache: Map<string, TrafficDataPoint[]> = new Map()

  static getInstance(): TimeSeriesAnalyzer {
    if (!TimeSeriesAnalyzer.instance) {
      TimeSeriesAnalyzer.instance = new TimeSeriesAnalyzer()
    }
    return TimeSeriesAnalyzer.instance
  }

  async recordTrafficData(data: Omit<TrafficDataPoint, 'timestamp'>): Promise<void> {
    const dataPoint: TrafficDataPoint = {
      ...data,
      timestamp: new Date()
    }

    try {
      // Store in database
      await db.networkTraffic.create({
        data: {
          sourceIp: 'system', // System-wide monitoring
          bytesSent: Math.floor(data.bytesTransferred / 2),
          bytesReceived: Math.floor(data.bytesTransferred / 2),
          duration: data.averageResponseTime,
          protocol: 'HTTP',
          threatLevel: data.errorRate > 5 ? 'MEDIUM' : 'LOW'
        }
      })

      // Update cache
      const cacheKey = 'system_traffic'
      const cachedData = this.trafficCache.get(cacheKey) || []
      cachedData.push(dataPoint)
      
      // Keep only last 1000 data points in cache
      if (cachedData.length > 1000) {
        cachedData.splice(0, cachedData.length - 1000)
      }
      
      this.trafficCache.set(cacheKey, cachedData)

      // Check for anomalies
      await this.checkForAnomalies(dataPoint)
    } catch (error) {
      console.error('Error recording traffic data:', error)
    }
  }

  async analyzeTrafficTrends(period: '1h' | '24h' | '7d' | '30d' = '24h'): Promise<TrafficTrend> {
    const data = await this.getTrafficData(period)
    
    if (data.length < 2) {
      return {
        period,
        trend: 'stable',
        changePercentage: 0,
        peakTime: new Date(),
        averageLoad: 0,
        anomalyDetected: false,
        anomalyScore: 0,
        forecast: { nextHour: 0, next24h: 0, confidence: 0 }
      }
    }

    const trend = this.calculateTrend(data)
    const changePercentage = this.calculateChangePercentage(data)
    const peakTime = this.findPeakTime(data)
    const averageLoad = this.calculateAverageLoad(data)
    const anomalyAnalysis = await this.detectAnomalies(data)
    const forecast = this.generateForecast(data)

    return {
      period,
      trend: trend.direction,
      changePercentage,
      peakTime,
      averageLoad,
      anomalyDetected: anomalyAnalysis.detected,
      anomalyScore: anomalyAnalysis.score,
      forecast
    }
  }

  private async getTrafficData(period: '1h' | '24h' | '7d' | '30d'): Promise<TrafficDataPoint[]> {
    const now = new Date()
    let startTime: Date

    switch (period) {
      case '1h':
        startTime = new Date(now.getTime() - 60 * 60 * 1000)
        break
      case '24h':
        startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000)
        break
      case '7d':
        startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        break
      case '30d':
        startTime = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        break
    }

    try {
      const trafficRecords = await db.networkTraffic.findMany({
        where: {
          timestamp: {
            gte: startTime
          }
        },
        orderBy: {
          timestamp: 'asc'
        }
      })

      // Aggregate by minute for better analysis
      const aggregatedData = this.aggregateTrafficData(trafficRecords, period)
      return aggregatedData
    } catch (error) {
      console.error('Error getting traffic data:', error)
      return []
    }
  }

  private aggregateTrafficData(
    records: any[], 
    period: string
  ): TrafficDataPoint[] {
    const aggregationMap = new Map<string, TrafficDataPoint>()

    records.forEach(record => {
      const timeKey = this.getTimeKey(record.timestamp, period)
      
      if (!aggregationMap.has(timeKey)) {
        aggregationMap.set(timeKey, {
          timestamp: record.timestamp,
          requestsPerMinute: 0,
          averageResponseTime: 0,
          bytesTransferred: 0,
          uniqueConnections: 0,
          errorRate: 0
        })
      }

      const dataPoint = aggregationMap.get(timeKey)!
      dataPoint.requestsPerMinute += 1
      dataPoint.averageResponseTime += record.duration
      dataPoint.bytesTransferred += record.bytesSent + record.bytesReceived
      dataPoint.uniqueConnections += 1
      if (record.threatLevel !== 'LOW') {
        dataPoint.errorRate += 1
      }
    })

    // Calculate averages
    const aggregated = Array.from(aggregationMap.values())
    aggregated.forEach(dataPoint => {
      if (dataPoint.requestsPerMinute > 0) {
        dataPoint.averageResponseTime = dataPoint.averageResponseTime / dataPoint.requestsPerMinute
        dataPoint.errorRate = (dataPoint.errorRate / dataPoint.requestsPerMinute) * 100
      }
    })

    return aggregated
  }

  private getTimeKey(timestamp: Date, period: string): string {
    const date = new Date(timestamp)
    
    switch (period) {
      case '1h':
        return `${date.getHours()}:${date.getMinutes()}`
      case '24h':
        return `${date.getHours()}:00`
      case '7d':
      case '30d':
        return `${date.getMonth() + 1}/${date.getDate()} ${date.getHours()}:00`
      default:
        return date.toISOString()
    }
  }

  private calculateTrend(data: TrafficDataPoint[]): { direction: 'increasing' | 'decreasing' | 'stable', strength: number } {
    if (data.length < 2) return { direction: 'stable', strength: 0 }

    const firstHalf = data.slice(0, Math.floor(data.length / 2))
    const secondHalf = data.slice(Math.floor(data.length / 2))

    const firstAvg = firstHalf.reduce((sum, d) => sum + d.requestsPerMinute, 0) / firstHalf.length
    const secondAvg = secondHalf.reduce((sum, d) => sum + d.requestsPerMinute, 0) / secondHalf.length

    const change = ((secondAvg - firstAvg) / firstAvg) * 100

    if (Math.abs(change) < 5) return { direction: 'stable', strength: 0 }
    if (change > 0) return { direction: 'increasing', strength: Math.min(change / 50, 1) }
    return { direction: 'decreasing', strength: Math.min(Math.abs(change) / 50, 1) }
  }

  private calculateChangePercentage(data: TrafficDataPoint[]): number {
    if (data.length < 2) return 0

    const first = data[0].requestsPerMinute
    const last = data[data.length - 1].requestsPerMinute

    return first === 0 ? 0 : ((last - first) / first) * 100
  }

  private findPeakTime(data: TrafficDataPoint[]): Date {
    if (data.length === 0) return new Date()

    const peakData = data.reduce((max, current) => 
      current.requestsPerMinute > max.requestsPerMinute ? current : max
    )

    return peakData.timestamp
  }

  private calculateAverageLoad(data: TrafficDataPoint[]): number {
    if (data.length === 0) return 0

    const total = data.reduce((sum, d) => sum + d.requestsPerMinute, 0)
    return total / data.length
  }

  private async detectAnomalies(data: TrafficDataPoint[]): Promise<{ detected: boolean, score: number }> {
    if (data.length < 10) return { detected: false, score: 0 }

    // Simple statistical anomaly detection
    const values = data.map(d => d.requestsPerMinute)
    const mean = values.reduce((sum, val) => sum + val, 0) / values.length
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length
    const standardDeviation = Math.sqrt(variance)

    // Check recent values for anomalies (2 standard deviations)
    const recentValues = values.slice(-5)
    const anomalies = recentValues.filter(val => Math.abs(val - mean) > 2 * standardDeviation)

    const anomalyScore = anomalies.length / recentValues.length

    return {
      detected: anomalyScore > 0.3,
      score: Math.min(anomalyScore * 100, 100)
    }
  }

  private generateForecast(data: TrafficDataPoint[]): { nextHour: number, next24h: number, confidence: number } {
    if (data.length < 5) {
      return { nextHour: 0, next24h: 0, confidence: 0 }
    }

    // Simple linear regression for forecasting
    const values = data.map(d => d.requestsPerMinute)
    const n = values.length
    
    const sumX = (n * (n - 1)) / 2
    const sumY = values.reduce((sum, val) => sum + val, 0)
    const sumXY = values.reduce((sum, val, i) => sum + (i * val), 0)
    const sumXX = (n * (n - 1) * (2 * n - 1)) / 6

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX)
    const intercept = (sumY - slope * sumX) / n

    // Forecast next hour and next 24h
    const nextHour = Math.max(0, slope * n + intercept)
    const next24h = Math.max(0, slope * (n + 24) + intercept)

    // Calculate confidence based on data consistency
    const variance = values.reduce((sum, val) => {
      const predicted = slope * values.indexOf(val) + intercept
      return sum + Math.pow(val - predicted, 2)
    }, 0) / n

    const confidence = Math.max(0, Math.min(1, 1 - (variance / (sumY / n))))

    return {
      nextHour: Math.round(nextHour),
      next24h: Math.round(next24h),
      confidence: Math.round(confidence * 100)
    }
  }

  private async checkForAnomalies(dataPoint: TrafficDataPoint): Promise<void> {
    const recentData = await this.getTrafficData('1h')
    
    if (recentData.length < 5) return

    const avgRequests = recentData.reduce((sum, d) => sum + d.requestsPerMinute, 0) / recentData.length
    const threshold = avgRequests * 3 // 3x threshold for anomaly

    if (dataPoint.requestsPerMinute > threshold) {
      // Create security event for traffic anomaly
      await db.securityEvent.create({
        data: {
          type: 'SUSPICIOUS_ACTIVITY',
          severity: 'HIGH',
          source: 'NETWORK',
          target: 'system',
          description: `Unusual traffic spike detected: ${dataPoint.requestsPerMinute} RPM (avg: ${Math.round(avgRequests)})`,
          details: JSON.stringify({
            currentRPM: dataPoint.requestsPerMinute,
            averageRPM: Math.round(avgRequests),
            threshold: Math.round(threshold),
            timestamp: dataPoint.timestamp
          })
        }
      })
    }
  }

  async getTrafficReport(period: '1h' | '24h' | '7d' | '30d' = '24h'): Promise<any> {
    const trend = await this.analyzeTrafficTrends(period)
    const data = await this.getTrafficData(period)

    return {
      period,
      summary: {
        totalRequests: data.reduce((sum, d) => sum + d.requestsPerMinute, 0),
        averageResponseTime: data.reduce((sum, d) => sum + d.averageResponseTime, 0) / data.length,
        totalBytesTransferred: data.reduce((sum, d) => sum + d.bytesTransferred, 0),
        peakRequests: Math.max(...data.map(d => d.requestsPerMinute)),
        errorRate: data.reduce((sum, d) => sum + d.errorRate, 0) / data.length
      },
      trend,
      dataPoints: data.slice(-100), // Last 100 data points
      generatedAt: new Date()
    }
  }
}