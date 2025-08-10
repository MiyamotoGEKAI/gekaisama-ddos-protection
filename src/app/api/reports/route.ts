import { NextRequest, NextResponse } from 'next/server'
import { PDFReportGenerator } from '@/lib/security/reports/pdf-generator'
import { ExcelReportGenerator } from '@/lib/security/reports/excel-generator'

export async function POST(request: NextRequest) {
  try {
    const { type, format, period, startDate, endDate } = await request.json()
    
    if (!type || !format) {
      return NextResponse.json({ 
        error: 'Report type and format are required' 
      }, { status: 400 })
    }

    const validTypes = ['THREAT_ANALYSIS', 'VULNERABILITY', 'NETWORK', 'COMPREHENSIVE']
    const validFormats = ['PDF', 'EXCEL', 'JSON']

    if (!validTypes.includes(type)) {
      return NextResponse.json({ 
        error: `Invalid report type. Must be one of: ${validTypes.join(', ')}` 
      }, { status: 400 })
    }

    if (!validFormats.includes(format)) {
      return NextResponse.json({ 
        error: `Invalid format. Must be one of: ${validFormats.join(', ')}` 
      }, { status: 400 })
    }

    let reportBuffer: Buffer
    let filename: string
    let contentType: string

    const start = startDate ? new Date(startDate) : undefined
    const end = endDate ? new Date(endDate) : undefined

    switch (type) {
      case 'THREAT_ANALYSIS':
        if (format === 'PDF') {
          const pdfGenerator = PDFReportGenerator.getInstance()
          reportBuffer = await pdfGenerator.generateThreatReport(start, end)
          filename = `threat-analysis-${new Date().toISOString().split('T')[0]}.pdf`
          contentType = 'application/pdf'
        } else {
          const excelGenerator = ExcelReportGenerator.getInstance()
          reportBuffer = await excelGenerator.generateThreatReport(start, end)
          filename = `threat-analysis-${new Date().toISOString().split('T')[0]}.xlsx`
          contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        }
        break

      case 'NETWORK':
        if (format === 'PDF') {
          const pdfGenerator = PDFReportGenerator.getInstance()
          reportBuffer = await pdfGenerator.generateNetworkReport(period || '24h')
          filename = `network-security-${period || '24h'}-${new Date().toISOString().split('T')[0]}.pdf`
          contentType = 'application/pdf'
        } else {
          const excelGenerator = ExcelReportGenerator.getInstance()
          reportBuffer = await excelGenerator.generateNetworkReport(period || '24h')
          filename = `network-security-${period || '24h'}-${new Date().toISOString().split('T')[0]}.xlsx`
          contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        }
        break

      case 'VULNERABILITY':
        if (format === 'PDF') {
          const pdfGenerator = PDFReportGenerator.getInstance()
          reportBuffer = await pdfGenerator.generateThreatReport(start, end) // Using threat report for now
          filename = `vulnerability-assessment-${new Date().toISOString().split('T')[0]}.pdf`
          contentType = 'application/pdf'
        } else {
          const excelGenerator = ExcelReportGenerator.getInstance()
          reportBuffer = await excelGenerator.generateVulnerabilityReport(start, end)
          filename = `vulnerability-assessment-${new Date().toISOString().split('T')[0]}.xlsx`
          contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        }
        break

      case 'COMPREHENSIVE':
        if (format === 'PDF') {
          const pdfGenerator = PDFReportGenerator.getInstance()
          reportBuffer = await pdfGenerator.generateThreatReport(start, end) // Using threat report for now
          filename = `comprehensive-security-${new Date().toISOString().split('T')[0]}.pdf`
          contentType = 'application/pdf'
        } else {
          const excelGenerator = ExcelReportGenerator.getInstance()
          reportBuffer = await excelGenerator.generateComprehensiveReport()
          filename = `comprehensive-security-${new Date().toISOString().split('T')[0]}.xlsx`
          contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        }
        break

      default:
        return NextResponse.json({ 
          error: 'Invalid report type' 
        }, { status: 400 })
    }

    // Return the generated report
    return new NextResponse(reportBuffer, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': reportBuffer.length.toString(),
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    })

  } catch (error) {
    console.error('Report generation error:', error)
    return NextResponse.json(
      { error: 'Failed to generate report' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type')

    if (!type) {
      return NextResponse.json({ 
        error: 'Report type is required' 
      }, { status: 400 })
    }

    // Return available report templates and metadata
    const reportTemplates = {
      THREAT_ANALYSIS: {
        name: 'Threat Analysis Report',
        description: 'Comprehensive analysis of detected threats and security events',
        formats: ['PDF', 'EXCEL'],
        parameters: {
          startDate: 'optional - Start date for report period',
          endDate: 'optional - End date for report period'
        }
      },
      NETWORK: {
        name: 'Network Security Report',
        description: 'Network traffic analysis and security monitoring report',
        formats: ['PDF', 'EXCEL'],
        parameters: {
          period: 'optional - Time period (1h, 24h, 7d) - default: 24h'
        }
      },
      VULNERABILITY: {
        name: 'Vulnerability Assessment Report',
        description: 'Vulnerability scan results and security assessment',
        formats: ['PDF', 'EXCEL'],
        parameters: {
          startDate: 'optional - Start date for report period',
          endDate: 'optional - End date for report period'
        }
      },
      COMPREHENSIVE: {
        name: 'Comprehensive Security Report',
        description: 'Complete security overview including all aspects',
        formats: ['PDF', 'EXCEL'],
        parameters: {
          period: 'optional - Time period - default: 7 days'
        }
      }
    }

    const template = reportTemplates[type as keyof typeof reportTemplates]

    if (!template) {
      return NextResponse.json({ 
        error: 'Invalid report type' 
      }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      data: {
        type,
        template,
        availableFormats: template.formats,
        generatedAt: new Date().toISOString()
      }
    })

  } catch (error) {
    console.error('Error getting report template:', error)
    return NextResponse.json(
      { error: 'Failed to get report template' },
      { status: 500 }
    )
  }
}