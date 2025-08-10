import { NextRequest, NextResponse } from 'next/server'
import ZAI from 'z-ai-web-dev-sdk'

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json()
    
    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 })
    }

    // Initialize ZAI for enhanced analysis
    const zai = await ZAI.create()
    
    // Perform security scan simulation
    const scanResults = {
      url: url,
      timestamp: new Date().toISOString(),
      vulnerabilities: [
        {
          type: 'SQL Injection',
          severity: 'High',
          description: 'Potential SQL injection vulnerability detected in form parameters',
          recommendation: 'Use parameterized queries and input validation'
        },
        {
          type: 'XSS',
          severity: 'Medium',
          description: 'Cross-site scripting vulnerability found in user input fields',
          recommendation: 'Implement proper input sanitization and Content Security Policy'
        }
      ],
      securityHeaders: [
        { name: 'X-Frame-Options', present: true },
        { name: 'X-Content-Type-Options', present: true },
        { name: 'Strict-Transport-Security', present: false },
        { name: 'Content-Security-Policy', present: false }
      ],
      sslInfo: {
        enabled: true,
        valid: true,
        issuer: 'Let\'s Encrypt',
        expires: '2024-12-31'
      },
      serverInfo: {
        type: 'nginx',
        version: '1.18.0',
        headers: {
          'server': 'nginx/1.18.0',
          'content-type': 'text/html'
        }
      }
    }

    // Use AI to generate additional insights
    const aiAnalysis = await zai.chat.completions.create({
      messages: [
        {
          role: 'system',
          content: 'You are a cybersecurity expert. Analyze the provided security scan results and provide additional insights and recommendations.'
        },
        {
          role: 'user',
          content: `Analyze this security scan for ${url}: ${JSON.stringify(scanResults)}`
        }
      ],
      max_tokens: 500
    })

    const aiInsights = aiAnalysis.choices[0]?.message?.content || 'No additional insights available.'

    return NextResponse.json({
      success: true,
      data: {
        ...scanResults,
        aiInsights,
        scanDuration: '2.3s'
      }
    })

  } catch (error) {
    console.error('Scan error:', error)
    return NextResponse.json(
      { error: 'Failed to perform security scan' },
      { status: 500 }
    )
  }
}