import ExcelJS from 'exceljs'
import { db } from '@/lib/db'

export interface ExcelReportData {
  sheets: {
    name: string
    data: any[]
    headers: string[]
  }[]
  metadata: {
    title: string
    generatedAt: Date
    generatedBy: string
  }
}

export class ExcelReportGenerator {
  private static instance: ExcelReportGenerator

  static getInstance(): ExcelReportGenerator {
    if (!ExcelReportGenerator.instance) {
      ExcelReportGenerator.instance = new ExcelReportGenerator()
    }
    return ExcelReportGenerator.instance
  }

  async generateReport(reportData: ExcelReportData): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook()
    
    // Add metadata
    workbook.creator = reportData.metadata.generatedBy
    workbook.created = reportData.metadata.generatedAt
    workbook.modified = reportData.metadata.generatedAt

    // Create worksheets
    for (const sheetData of reportData.sheets) {
      const worksheet = workbook.addWorksheet(sheetData.name)

      // Add headers
      worksheet.addRow(sheetData.headers)
      
      // Style headers
      const headerRow = worksheet.getRow(1)
      headerRow.font = { bold: true }
      headerRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE0E0E0' }
      }
      headerRow.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      }

      // Add data
      sheetData.data.forEach(row => {
        const excelRow = worksheet.addRow(row)
        
        // Style data rows
        excelRow.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        }

        // Auto-fit columns
        excelRow.eachCell((cell, colNumber) => {
          const column = worksheet.getColumn(colNumber)
          if (column.width === undefined) {
            column.width = Math.max(12, cell.value?.toString().length || 12)
          }
        })
      })

      // Add filters
      worksheet.autoFilter = {
        from: 'A1',
        to: `${String.fromCharCode(64 + sheetData.headers.length)}1`
      }
    }

    // Generate buffer
    const buffer = await workbook.xlsx.writeBuffer()
    
    // Save report to database
    await this.saveReportToDatabase(reportData, 'EXCEL')

    return Buffer.from(buffer)
  }

  async generateThreatReport(startDate?: Date, endDate?: Date): Promise<Buffer> {
    const start = startDate || new Date(Date.now() - 24 * 60 * 60 * 1000)
    const end = endDate || new Date()

    try {
      const [threatAnalyses, blockedIPs, securityEvents] = await Promise.all([
        db.threatAnalysis.findMany({
          where: {
            timestamp: {
              gte: start,
              lte: end
            }
          },
          orderBy: { timestamp: 'desc' }
        }),
        db.blockedIp.findMany({
          where: {
            blockedAt: {
              gte: start,
              lte: end
            },
            isActive: true
          }
        }),
        db.securityEvent.findMany({
          where: {
            timestamp: {
              gte: start,
              lte: end
            }
          }
        })
      ])

      const reportData: ExcelReportData = {
        sheets: [
          {
            name: 'Threat Analysis',
            headers: ['Timestamp', 'IP', 'Risk Score', 'Threat Level', 'Category', 'AI Assessment'],
            data: threatAnalyses.map(threat => [
              threat.timestamp.toLocaleString(),
              threat.ip || 'N/A',
              threat.riskScore,
              threat.threatLevel,
              threat.category,
              threat.aiAssessment || 'N/A'
            ])
          },
          {
            name: 'Blocked IPs',
            headers: ['IP', 'Reason', 'Severity', 'Blocked At', 'Blocked By', 'Expires At'],
            data: blockedIPs.map(ip => [
              ip.ip,
              ip.reason,
              ip.severity,
              ip.blockedAt.toLocaleString(),
              ip.blockedBy,
              ip.expiresAt ? ip.expiresAt.toLocaleString() : 'Never'
            ])
          },
          {
            name: 'Security Events',
            headers: ['Timestamp', 'Type', 'Severity', 'Source', 'Target', 'Description'],
            data: securityEvents.map(event => [
              event.timestamp.toLocaleString(),
              event.type,
              event.severity,
              event.source,
              event.target,
              event.description
            ])
          },
          {
            name: 'Summary',
            headers: ['Metric', 'Value'],
            data: [
              ['Total Threats', threatAnalyses.length],
              ['Critical Threats', threatAnalyses.filter(t => t.threatLevel === 'CRITICAL').length],
              ['High Threats', threatAnalyses.filter(t => t.threatLevel === 'HIGH').length],
              ['Medium Threats', threatAnalyses.filter(t => t.threatLevel === 'MEDIUM').length],
              ['Low Threats', threatAnalyses.filter(t => t.threatLevel === 'LOW').length],
              ['Blocked IPs', blockedIPs.length],
              ['Security Events', securityEvents.length],
              ['Report Period', `${start.toLocaleDateString()} - ${end.toLocaleDateString()}`],
              ['Generated At', new Date().toLocaleString()],
              ['Generated By', 'GEKAISAMA Security System']
            ]
          }
        ],
        metadata: {
          title: `Threat Analysis Report - ${start.toLocaleDateString()} to ${end.toLocaleDateString()}`,
          generatedAt: new Date(),
          generatedBy: 'GEKAISAMA Security System'
        }
      }

      return await this.generateReport(reportData)
    } catch (error) {
      console.error('Error generating Excel threat report:', error)
      throw error
    }
  }

  async generateNetworkReport(period: '1h' | '24h' | '7d' = '24h'): Promise<Buffer> {
    try {
      const { TimeSeriesAnalyzer } = await import('./../time-series')
      const timeSeries = TimeSeriesAnalyzer.getInstance()
      
      const trafficData = await timeSeries.getTrafficReport(period)
      const networkTraffic = await db.networkTraffic.findMany({
        where: {
          timestamp: {
            gte: new Date(Date.now() - this.getPeriodMs(period))
          }
        },
        orderBy: { timestamp: 'desc' },
        take: 1000
      })

      const reportData: ExcelReportData = {
        sheets: [
          {
            name: 'Network Traffic',
            headers: ['Timestamp', 'Source IP', 'Target IP', 'Protocol', 'Bytes Sent', 'Bytes Received', 'Duration (ms)', 'Threat Level'],
            data: networkTraffic.map(traffic => [
              traffic.timestamp.toLocaleString(),
              traffic.sourceIp,
              traffic.targetIp || 'N/A',
              traffic.protocol,
              traffic.bytesSent,
              traffic.bytesReceived,
              traffic.duration,
              traffic.threatLevel
            ])
          },
          {
            name: 'Traffic Summary',
            headers: ['Metric', 'Value'],
            data: [
              ['Total Requests', trafficData.summary.totalRequests],
              ['Average Response Time (ms)', Math.round(trafficData.summary.averageResponseTime)],
              ['Total Bytes Transferred', trafficData.summary.totalBytesTransferred],
              ['Peak Requests', trafficData.summary.peakRequests],
              ['Average Error Rate (%)', Math.round(trafficData.summary.errorRate * 100) / 100],
              ['Report Period', period],
              ['Generated At', new Date().toLocaleString()]
            ]
          },
          {
            name: 'Traffic Trends',
            headers: ['Metric', 'Value'],
            data: [
              ['Trend', trafficData.trend.trend],
              ['Change Percentage (%)', trafficData.trend.changePercentage],
              ['Peak Time', trafficData.trend.peakTime.toLocaleString()],
              ['Average Load', Math.round(trafficData.trend.averageLoad)],
              ['Anomaly Detected', trafficData.trend.anomalyDetected ? 'Yes' : 'No'],
              ['Anomaly Score', trafficData.trend.anomalyScore],
              ['Forecast Next Hour', trafficData.trend.forecast.nextHour],
              ['Forecast Next 24h', trafficData.trend.forecast.next24h],
              ['Forecast Confidence (%)', trafficData.trend.forecast.confidence]
            ]
          }
        ],
        metadata: {
          title: `Network Security Report - ${period.toUpperCase()}`,
          generatedAt: new Date(),
          generatedBy: 'GEKAISAMA Security System'
        }
      }

      return await this.generateReport(reportData)
    } catch (error) {
      console.error('Error generating Excel network report:', error)
      throw error
    }
  }

  async generateVulnerabilityReport(startDate?: Date, endDate?: Date): Promise<Buffer> {
    const start = startDate || new Date(Date.now() - 24 * 60 * 60 * 1000)
    const end = endDate || new Date()

    try {
      const vulnerabilityScans = await db.vulnerabilityScan.findMany({
        where: {
          startedAt: {
            gte: start,
            lte: end
          }
        },
        orderBy: { startedAt: 'desc' }
      })

      const reportData: ExcelReportData = {
        sheets: [
          {
            name: 'Vulnerability Scans',
            headers: ['Target', 'Scan Type', 'Status', 'Started At', 'Completed At', 'Duration (s)', 'Vulnerabilities Found'],
            data: vulnerabilityScans.map(scan => {
              const vulnerabilities = JSON.parse(scan.vulnerabilities || '[]')
              return [
                scan.target,
                scan.scanType,
                scan.status,
                scan.startedAt.toLocaleString(),
                scan.completedAt ? scan.completedAt.toLocaleString() : 'N/A',
                scan.duration || 'N/A',
                vulnerabilities.length
              ]
            })
          },
          {
            name: 'Vulnerability Details',
            headers: ['Target', 'Vulnerability Type', 'Severity', 'Description', 'Recommendation'],
            data: vulnerabilityScans.flatMap(scan => {
              const vulnerabilities = JSON.parse(scan.vulnerabilities || '[]')
              return vulnerabilities.map((vuln: any) => [
                scan.target,
                vuln.type,
                vuln.severity,
                vuln.description,
                vuln.recommendation
              ])
            })
          },
          {
            name: 'Summary Statistics',
            headers: ['Metric', 'Value'],
            data: [
              ['Total Scans', vulnerabilityScans.length],
              ['Completed Scans', vulnerabilityScans.filter(s => s.status === 'COMPLETED').length],
              ['Failed Scans', vulnerabilityScans.filter(s => s.status === 'FAILED').length],
              ['Running Scans', vulnerabilityScans.filter(s => s.status === 'RUNNING').length],
              ['Total Vulnerabilities Found', vulnerabilityScans.reduce((total, scan) => {
                const vulns = JSON.parse(scan.vulnerabilities || '[]')
                return total + vulns.length
              }, 0)],
              ['Critical Vulnerabilities', vulnerabilityScans.reduce((total, scan) => {
                const vulns = JSON.parse(scan.vulnerabilities || '[]')
                return total + vulns.filter((v: any) => v.severity === 'Critical').length
              }, 0)],
              ['High Vulnerabilities', vulnerabilityScans.reduce((total, scan) => {
                const vulns = JSON.parse(scan.vulnerabilities || '[]')
                return total + vulns.filter((v: any) => v.severity === 'High').length
              }, 0)],
              ['Average Scan Duration (s)', Math.round(vulnerabilityScans
                .filter(s => s.duration)
                .reduce((sum, s) => sum + (s.duration || 0), 0) / vulnerabilityScans.filter(s => s.duration).length) || 0],
              ['Report Period', `${start.toLocaleDateString()} - ${end.toLocaleDateString()}`],
              ['Generated At', new Date().toLocaleString()]
            ]
          }
        ],
        metadata: {
          title: `Vulnerability Assessment Report - ${start.toLocaleDateString()} to ${end.toLocaleDateString()}`,
          generatedAt: new Date(),
          generatedBy: 'GEKAISAMA Security System'
        }
      }

      return await this.generateReport(reportData)
    } catch (error) {
      console.error('Error generating Excel vulnerability report:', error)
      throw error
    }
  }

  async generateComprehensiveReport(): Promise<Buffer> {
    try {
      const start = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // Last 7 days
      const end = new Date()

      const [threatAnalyses, blockedIPs, securityEvents, vulnerabilityScans, networkTraffic, systemMetrics] = await Promise.all([
        db.threatAnalysis.findMany({
          where: { timestamp: { gte: start, lte: end } },
          orderBy: { timestamp: 'desc' }
        }),
        db.blockedIp.findMany({
          where: { 
            blockedAt: { gte: start, lte: end },
            isActive: true 
          }
        }),
        db.securityEvent.findMany({
          where: { timestamp: { gte: start, lte: end } },
          orderBy: { timestamp: 'desc' }
        }),
        db.vulnerabilityScan.findMany({
          where: { startedAt: { gte: start, lte: end } },
          orderBy: { startedAt: 'desc' }
        }),
        db.networkTraffic.findMany({
          where: { timestamp: { gte: start, lte: end } },
          orderBy: { timestamp: 'desc' },
          take: 500
        }),
        db.systemMetrics.findMany({
          where: { timestamp: { gte: start, lte: end } },
          orderBy: { timestamp: 'desc' }
        })
      ])

      const reportData: ExcelReportData = {
        sheets: [
          {
            name: 'Executive Summary',
            headers: ['Category', 'Metric', 'Value', 'Trend'],
            data: [
              ['Threats', 'Total Threats', threatAnalyses.length, this.calculateTrend(threatAnalyses.length)],
              ['Threats', 'Critical Threats', threatAnalyses.filter(t => t.threatLevel === 'CRITICAL').length, '↑'],
              ['Threats', 'High Threats', threatAnalyses.filter(t => t.threatLevel === 'HIGH').length, this.calculateTrend(threatAnalyses.filter(t => t.threatLevel === 'HIGH').length)],
              ['Network', 'Blocked IPs', blockedIPs.length, this.calculateTrend(blockedIPs.length)],
              ['Security', 'Security Events', securityEvents.length, this.calculateTrend(securityEvents.length)],
              ['Vulnerabilities', 'Total Scans', vulnerabilityScans.length, this.calculateTrend(vulnerabilityScans.length)],
              ['Vulnerabilities', 'High Severity', vulnerabilityScans.reduce((total, scan) => {
                const vulns = JSON.parse(scan.vulnerabilities || '[]')
                return total + vulns.filter((v: any) => v.severity === 'High').length
              }, 0), '↑'],
              ['Network', 'Network Traffic Events', networkTraffic.length, this.calculateTrend(networkTraffic.length)],
              ['System', 'System Metrics Recorded', systemMetrics.length, '→'],
              ['Period', 'Days Covered', '7', '→'],
              ['Generated', 'Report Date', new Date().toLocaleDateString(), '→']
            ]
          },
          {
            name: 'Threat Intelligence',
            headers: ['Timestamp', 'IP', 'Risk Score', 'Threat Level', 'Category', 'AI Assessment'],
            data: threatAnalyses.slice(0, 100).map(threat => [
              threat.timestamp.toLocaleString(),
              threat.ip || 'N/A',
              threat.riskScore,
              threat.threatLevel,
              threat.category,
              (threat.aiAssessment || '').substring(0, 100) + '...'
            ])
          },
          {
            name: 'Network Analysis',
            headers: ['Timestamp', 'Source IP', 'Protocol', 'Bytes', 'Duration', 'Threat Level'],
            data: networkTraffic.slice(0, 100).map(traffic => [
              traffic.timestamp.toLocaleString(),
              traffic.sourceIp,
              traffic.protocol,
              traffic.bytesSent + traffic.bytesReceived,
              traffic.duration,
              traffic.threatLevel
            ])
          },
          {
            name: 'System Health',
            headers: ['Timestamp', 'CPU %', 'Memory %', 'Disk %', 'Network In', 'Network Out', 'Active Connections'],
            data: systemMetrics.slice(0, 100).map(metrics => [
              metrics.timestamp.toLocaleString(),
              metrics.cpuUsage,
              metrics.memoryUsage,
              metrics.diskUsage,
              metrics.networkIn,
              metrics.networkOut,
              metrics.activeConnections
            ])
          }
        ],
        metadata: {
          title: `Comprehensive Security Report - ${start.toLocaleDateString()} to ${end.toLocaleDateString()}`,
          generatedAt: new Date(),
          generatedBy: 'GEKAISAMA Security System'
        }
      }

      return await this.generateReport(reportData)
    } catch (error) {
      console.error('Error generating comprehensive Excel report:', error)
      throw error
    }
  }

  private calculateTrend(currentValue: number): string {
    // Simple trend calculation - in real implementation, this would compare with previous period
    if (currentValue > 50) return '↑'
    if (currentValue < 10) return '↓'
    return '→'
  }

  private getPeriodMs(period: string): number {
    switch (period) {
      case '1h': return 60 * 60 * 1000
      case '24h': return 24 * 60 * 60 * 1000
      case '7d': return 7 * 24 * 60 * 60 * 1000
      default: return 24 * 60 * 60 * 1000
    }
  }

  private async saveReportToDatabase(reportData: ExcelReportData, format: string): Promise<void> {
    try {
      await db.securityReport.create({
        data: {
          reportType: 'COMPREHENSIVE',
          title: reportData.metadata.title,
          content: JSON.stringify({
            ...reportData,
            format,
            sheetCount: reportData.sheets.length,
            totalRows: reportData.sheets.reduce((total, sheet) => total + sheet.data.length, 0)
          }),
          format: format
        }
      })
    } catch (error) {
      console.error('Error saving Excel report to database:', error)
    }
  }
}