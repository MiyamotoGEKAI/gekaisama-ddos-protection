import { NextRequest, NextResponse } from 'next/server'
import { IPBlocker } from '@/lib/security/ip-blocker'
import { NotificationSystem } from '@/lib/security/notifications/notification-system'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const format = searchParams.get('format') || 'json'

    const ipBlocker = IPBlocker.getInstance()

    switch (format) {
      case 'json':
        const blockedIPs = ipBlocker.getAllBlockedIPs()
        const stats = await ipBlocker.getBlockStatistics()
        
        return NextResponse.json({
          success: true,
          data: {
            blockedIPs,
            statistics: stats,
            totalBlocked: blockedIPs.length,
            generatedAt: new Date().toISOString()
          }
        })

      case 'text':
      case 'iptables':
        const blockList = await ipBlocker.createBlockList(format)
        
        return new NextResponse(blockList, {
          headers: {
            'Content-Type': 'text/plain',
            'Content-Disposition': `attachment; filename="blocked-ips-${format === 'iptables' ? 'iptables-rules' : 'list'}.txt"`,
            'Cache-Control': 'no-cache, no-store, must-revalidate'
          }
        })

      default:
        return NextResponse.json({ 
          error: 'Invalid format. Must be one of: json, text, iptables' 
        }, { status: 400 })
    }

  } catch (error) {
    console.error('Error getting blocked IPs:', error)
    return NextResponse.json(
      { error: 'Failed to get blocked IPs' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const { ip, reason, severity, duration, action } = await request.json()
    
    if (!ip || !reason || !severity) {
      return NextResponse.json({ 
        error: 'IP, reason, and severity are required' 
      }, { status: 400 })
    }

    const validSeverities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
    if (!validSeverities.includes(severity)) {
      return NextResponse.json({ 
        error: `Invalid severity. Must be one of: ${validSeverities.join(', ')}` 
      }, { status: 400 })
    }

    const ipBlocker = IPBlocker.getInstance()
    const notificationSystem = NotificationSystem.getInstance()

    let success = false
    let message = ''

    switch (action) {
      case 'block':
        success = await ipBlocker.blockIP({
          ip,
          reason,
          severity: severity as any,
          duration: duration || undefined,
          requestedBy: 'MANUAL'
        })

        if (success) {
          await notificationSystem.notifyIPBlocked(ip, reason, severity)
          message = `IP ${ip} blocked successfully`
        } else {
          message = `Failed to block IP ${ip}`
        }
        break

      case 'unblock':
        success = await ipBlocker.unblockIP(ip)
        message = success ? `IP ${ip} unblocked successfully` : `Failed to unblock IP ${ip}`
        break

      default:
        return NextResponse.json({ 
          error: 'Invalid action. Must be one of: block, unblock' 
        }, { status: 400 })
    }

    return NextResponse.json({
      success,
      message,
      data: {
        ip,
        action,
        severity,
        reason,
        duration
      }
    })

  } catch (error) {
    console.error('Error managing IP block:', error)
    return NextResponse.json(
      { error: 'Failed to manage IP block' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { blockList, format } = await request.json()
    
    if (!blockList || !Array.isArray(blockList)) {
      return NextResponse.json({ 
        error: 'Block list must be an array of IP entries' 
      }, { status: 400 })
    }

    const ipBlocker = IPBlocker.getInstance()
    const imported = await ipBlocker.importBlockList(blockList, format || 'text')

    return NextResponse.json({
      success: true,
      message: `Successfully imported ${imported} IP addresses`,
      data: {
        imported,
        total: blockList.length,
        failed: blockList.length - imported
      }
    })

  } catch (error) {
    console.error('Error importing block list:', error)
    return NextResponse.json(
      { error: 'Failed to import block list' },
      { status: 500 }
    )
  }
}