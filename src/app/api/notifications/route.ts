import { NextRequest, NextResponse } from 'next/server'
import { NotificationSystem } from '@/lib/security/notifications/notification-system'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')
    const unreadOnly = searchParams.get('unreadOnly') === 'true'

    const notificationSystem = NotificationSystem.getInstance()
    
    if (unreadOnly) {
      const unreadCount = await notificationSystem.getUnreadCount()
      return NextResponse.json({
        success: true,
        data: {
          unreadCount,
          notifications: []
        }
      })
    }

    const notifications = await notificationSystem.getNotifications(limit, offset)
    const unreadCount = await notificationSystem.getUnreadCount()

    return NextResponse.json({
      success: true,
      data: {
        notifications,
        unreadCount,
        pagination: {
          limit,
          offset,
          total: notifications.length
        }
      }
    })

  } catch (error) {
    console.error('Error getting notifications:', error)
    return NextResponse.json(
      { error: 'Failed to get notifications' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { action, notificationId } = await request.json()
    
    if (!action) {
      return NextResponse.json({ 
        error: 'Action is required' 
      }, { status: 400 })
    }

    const notificationSystem = NotificationSystem.getInstance()

    switch (action) {
      case 'mark_read':
        if (!notificationId) {
          return NextResponse.json({ 
            error: 'Notification ID is required for mark_read action' 
          }, { status: 400 })
        }
        
        const success = await notificationSystem.markAsRead(notificationId)
        if (!success) {
          return NextResponse.json({ 
            error: 'Failed to mark notification as read' 
          }, { status: 500 })
        }
        
        return NextResponse.json({
          success: true,
          message: 'Notification marked as read'
        })

      case 'mark_all_read':
        const allSuccess = await notificationSystem.markAllAsRead()
        if (!allSuccess) {
          return NextResponse.json({ 
            error: 'Failed to mark all notifications as read' 
          }, { status: 500 })
        }
        
        return NextResponse.json({
          success: true,
          message: 'All notifications marked as read'
        })

      case 'delete':
        if (!notificationId) {
          return NextResponse.json({ 
            error: 'Notification ID is required for delete action' 
          }, { status: 400 })
        }
        
        const deleteSuccess = await notificationSystem.deleteNotification(notificationId)
        if (!deleteSuccess) {
          return NextResponse.json({ 
            error: 'Failed to delete notification' 
          }, { status: 500 })
        }
        
        return NextResponse.json({
          success: true,
          message: 'Notification deleted'
        })

      default:
        return NextResponse.json({ 
          error: 'Invalid action. Must be one of: mark_read, mark_all_read, delete' 
        }, { status: 400 })
    }

  } catch (error) {
    console.error('Error updating notification:', error)
    return NextResponse.json(
      { error: 'Failed to update notification' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const { type, title, message, severity, metadata } = await request.json()
    
    if (!type || !title || !message) {
      return NextResponse.json({ 
        error: 'Type, title, and message are required' 
      }, { status: 400 })
    }

    const validTypes = ['THREAT_ALERT', 'SYSTEM_STATUS', 'SCAN_COMPLETE', 'IP_BLOCKED', 'ANOMALY_DETECTED']
    const validSeverities = ['INFO', 'WARNING', 'ERROR', 'CRITICAL']

    if (!validTypes.includes(type)) {
      return NextResponse.json({ 
        error: `Invalid type. Must be one of: ${validTypes.join(', ')}` 
      }, { status: 400 })
    }

    if (severity && !validSeverities.includes(severity)) {
      return NextResponse.json({ 
        error: `Invalid severity. Must be one of: ${validSeverities.join(', ')}` 
      }, { status: 400 })
    }

    const notificationSystem = NotificationSystem.getInstance()
    const notificationId = await notificationSystem.createNotification(
      type as any,
      title,
      message,
      severity as any || 'INFO',
      metadata
    )

    return NextResponse.json({
      success: true,
      data: {
        notificationId,
        message: 'Notification created successfully'
      }
    })

  } catch (error) {
    console.error('Error creating notification:', error)
    return NextResponse.json(
      { error: 'Failed to create notification' },
      { status: 500 }
    )
  }
}