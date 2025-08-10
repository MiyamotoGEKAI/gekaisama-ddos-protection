import { db } from '@/lib/db'

export interface NotificationData {
  id: string
  type: 'THREAT_ALERT' | 'SYSTEM_STATUS' | 'SCAN_COMPLETE' | 'IP_BLOCKED' | 'ANOMALY_DETECTED'
  title: string
  message: string
  severity: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL'
  isRead: boolean
  createdAt: Date
  metadata?: Record<string, any>
}

export interface NotificationPreferences {
  email: boolean
  websocket: boolean
  desktop: boolean
  severityFilter: ('INFO' | 'WARNING' | 'ERROR' | 'CRITICAL')[]
  quietHours: {
    enabled: boolean
    start: string // HH:mm format
    end: string   // HH:mm format
  }
}

export class NotificationSystem {
  private static instance: NotificationSystem
  private websocketClients: Set<any> = new Set()
  private notificationQueue: NotificationData[] = []
  private isProcessing = false

  static getInstance(): NotificationSystem {
    if (!NotificationSystem.instance) {
      NotificationSystem.instance = new NotificationSystem()
    }
    return NotificationSystem.instance
  }

  constructor() {
    this.startNotificationProcessor()
    this.setupSystemMonitoring()
  }

  // WebSocket client management
  addWebSocketClient(client: any): void {
    this.websocketClients.add(client)
    
    client.on('close', () => {
      this.websocketClients.delete(client)
    })

    client.on('error', () => {
      this.websocketClients.delete(client)
    })
  }

  removeWebSocketClient(client: any): void {
    this.websocketClients.delete(client)
  }

  // Main notification creation method
  async createNotification(
    type: NotificationData['type'],
    title: string,
    message: string,
    severity: NotificationData['severity'] = 'INFO',
    metadata?: Record<string, any>
  ): Promise<string> {
    try {
      const notification = await db.notification.create({
        data: {
          type,
          title,
          message,
          severity,
          metadata: metadata ? JSON.stringify(metadata) : null
        }
      })

      const notificationData: NotificationData = {
        id: notification.id,
        type,
        title,
        message,
        severity,
        isRead: notification.isRead,
        createdAt: notification.createdAt,
        metadata
      }

      // Add to processing queue
      this.notificationQueue.push(notificationData)

      // Process immediately if not already processing
      if (!this.isProcessing) {
        this.processNotificationQueue()
      }

      return notification.id
    } catch (error) {
      console.error('Error creating notification:', error)
      throw error
    }
  }

  // Process notification queue
  private async processNotificationQueue(): Promise<void> {
    if (this.isProcessing || this.notificationQueue.length === 0) {
      return
    }

    this.isProcessing = true

    try {
      while (this.notificationQueue.length > 0) {
        const notification = this.notificationQueue.shift()!
        await this.deliverNotification(notification)
        
        // Small delay to prevent overwhelming the system
        await new Promise(resolve => setTimeout(resolve, 100))
      }
    } catch (error) {
      console.error('Error processing notification queue:', error)
    } finally {
      this.isProcessing = false
    }
  }

  // Deliver notification through all configured channels
  private async deliverNotification(notification: NotificationData): Promise<void> {
    const preferences = await this.getNotificationPreferences()

    // Check quiet hours
    if (this.isQuietHours(preferences.quietHours) && notification.severity !== 'CRITICAL') {
      console.log(`Notification ${notification.id} deferred due to quiet hours`)
      return
    }

    // Check severity filter
    if (!preferences.severityFilter.includes(notification.severity)) {
      return
    }

    const deliveryPromises: Promise<void>[] = []

    // WebSocket notifications
    if (preferences.websocket) {
      deliveryPromises.push(this.deliverWebSocketNotification(notification))
    }

    // Email notifications (for critical alerts)
    if (preferences.email && (notification.severity === 'ERROR' || notification.severity === 'CRITICAL')) {
      deliveryPromises.push(this.deliverEmailNotification(notification))
    }

    // Desktop notifications
    if (preferences.desktop) {
      deliveryPromises.push(this.deliverDesktopNotification(notification))
    }

    await Promise.allSettled(deliveryPromises)
  }

  // WebSocket notification delivery
  private async deliverWebSocketNotification(notification: NotificationData): Promise<void> {
    const message = {
      type: 'notification',
      data: notification,
      timestamp: new Date().toISOString()
    }

    for (const client of this.websocketClients) {
      try {
        if (client.readyState === 1) { // WebSocket.OPEN
          client.send(JSON.stringify(message))
        }
      } catch (error) {
        console.error('Error sending WebSocket notification:', error)
        this.websocketClients.delete(client)
      }
    }
  }

  // Email notification delivery (simulated)
  private async deliverEmailNotification(notification: NotificationData): Promise<void> {
    try {
      // In a real implementation, this would integrate with an email service
      console.log(`Email notification sent: ${notification.title} - ${notification.message}`)
      
      // Log email delivery
      await this.logNotificationDelivery(notification.id, 'EMAIL', 'SENT')
    } catch (error) {
      console.error('Error sending email notification:', error)
      await this.logNotificationDelivery(notification.id, 'EMAIL', 'FAILED')
    }
  }

  // Desktop notification delivery
  private async deliverDesktopNotification(notification: NotificationData): Promise<void> {
    try {
      // For browser/desktop notifications, this would use the Notification API
      if (typeof window !== 'undefined' && 'Notification' in window) {
        // This would be implemented on the client side
        console.log(`Desktop notification: ${notification.title}`)
      }
      
      await this.logNotificationDelivery(notification.id, 'DESKTOP', 'SENT')
    } catch (error) {
      console.error('Error sending desktop notification:', error)
      await this.logNotificationDelivery(notification.id, 'DESKTOP', 'FAILED')
    }
  }

  // Log notification delivery
  private async logNotificationDelivery(notificationId: string, channel: string, status: string): Promise<void> {
    try {
      // In a real implementation, this would store delivery logs
      console.log(`Notification ${notificationId} delivered via ${channel}: ${status}`)
    } catch (error) {
      console.error('Error logging notification delivery:', error)
    }
  }

  // Get notification preferences (simulated)
  private async getNotificationPreferences(): Promise<NotificationPreferences> {
    // In a real implementation, this would fetch from user preferences
    return {
      email: true,
      websocket: true,
      desktop: true,
      severityFilter: ['WARNING', 'ERROR', 'CRITICAL'],
      quietHours: {
        enabled: false,
        start: '22:00',
        end: '06:00'
      }
    }
  }

  // Check if current time is within quiet hours
  private isQuietHours(quietHours: NotificationPreferences['quietHours']): boolean {
    if (!quietHours.enabled) {
      return false
    }

    const now = new Date()
    const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
    
    return currentTime >= quietHours.start && currentTime <= quietHours.end
  }

  // Start notification processor
  private startNotificationProcessor(): void {
    setInterval(() => {
      this.processNotificationQueue()
    }, 1000) // Process queue every second
  }

  // Setup system monitoring for automatic notifications
  private setupSystemMonitoring(): void {
    // Monitor for critical security events
    setInterval(async () => {
      await this.checkForCriticalEvents()
    }, 30000) // Check every 30 seconds

    // Monitor system metrics
    setInterval(async () => {
      await this.checkSystemHealth()
    }, 60000) // Check every minute
  }

  // Check for critical security events
  private async checkForCriticalEvents(): Promise<void> {
    try {
      const recentEvents = await db.securityEvent.findMany({
        where: {
          timestamp: {
            gte: new Date(Date.now() - 5 * 60 * 1000) // Last 5 minutes
          },
          severity: {
            in: ['HIGH', 'CRITICAL']
          }
        }
      })

      for (const event of recentEvents) {
        // Check if we've already notified about this event
        const existingNotification = await db.notification.findFirst({
          where: {
            type: 'THREAT_ALERT',
            createdAt: {
              gte: new Date(Date.now() - 10 * 60 * 1000) // Last 10 minutes
            }
          }
        })

        if (!existingNotification) {
          await this.createNotification(
            'THREAT_ALERT',
            `Critical Security Event: ${event.type}`,
            `${event.description} - Target: ${event.target}`,
            event.severity as any,
            {
              eventId: event.id,
              source: event.source,
              target: event.target,
              severity: event.severity
            }
          )
        }
      }
    } catch (error) {
      console.error('Error checking for critical events:', error)
    }
  }

  // Check system health
  private async checkSystemHealth(): Promise<void> {
    try {
      const recentMetrics = await db.systemMetrics.findFirst({
        orderBy: { timestamp: 'desc' }
      })

      if (recentMetrics) {
        // Check for high CPU usage
        if (recentMetrics.cpuUsage > 90) {
          await this.createNotification(
            'SYSTEM_STATUS',
            'High CPU Usage Detected',
            `CPU usage is at ${recentMetrics.cpuUsage.toFixed(1)}%`,
            'WARNING',
            {
              metric: 'cpu',
              value: recentMetrics.cpuUsage,
              threshold: 90
            }
          )
        }

        // Check for high memory usage
        if (recentMetrics.memoryUsage > 90) {
          await this.createNotification(
            'SYSTEM_STATUS',
            'High Memory Usage Detected',
            `Memory usage is at ${recentMetrics.memoryUsage.toFixed(1)}%`,
            'WARNING',
            {
              metric: 'memory',
              value: recentMetrics.memoryUsage,
              threshold: 90
            }
          )
        }

        // Check for high disk usage
        if (recentMetrics.diskUsage > 90) {
          await this.createNotification(
            'SYSTEM_STATUS',
            'High Disk Usage Detected',
            `Disk usage is at ${recentMetrics.diskUsage.toFixed(1)}%`,
            'WARNING',
            {
              metric: 'disk',
              value: recentMetrics.diskUsage,
              threshold: 90
            }
          )
        }
      }
    } catch (error) {
      console.error('Error checking system health:', error)
    }
  }

  // Public methods for managing notifications
  async getNotifications(limit: number = 50, offset: number = 0): Promise<NotificationData[]> {
    try {
      const notifications = await db.notification.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset
      })

      return notifications.map(notification => ({
        id: notification.id,
        type: notification.type as any,
        title: notification.title,
        message: notification.message,
        severity: notification.severity as any,
        isRead: notification.isRead,
        createdAt: notification.createdAt,
        metadata: notification.metadata ? JSON.parse(notification.metadata) : undefined
      }))
    } catch (error) {
      console.error('Error getting notifications:', error)
      return []
    }
  }

  async markAsRead(notificationId: string): Promise<boolean> {
    try {
      await db.notification.update({
        where: { id: notificationId },
        data: { isRead: true }
      })
      return true
    } catch (error) {
      console.error('Error marking notification as read:', error)
      return false
    }
  }

  async markAllAsRead(): Promise<boolean> {
    try {
      await db.notification.updateMany({
        where: { isRead: false },
        data: { isRead: true }
      })
      return true
    } catch (error) {
      console.error('Error marking all notifications as read:', error)
      return false
    }
  }

  async getUnreadCount(): Promise<number> {
    try {
      return await db.notification.count({
        where: { isRead: false }
      })
    } catch (error) {
      console.error('Error getting unread count:', error)
      return 0
    }
  }

  async deleteNotification(notificationId: string): Promise<boolean> {
    try {
      await db.notification.delete({
        where: { id: notificationId }
      })
      return true
    } catch (error) {
      console.error('Error deleting notification:', error)
      return false
    }
  }

  // Convenience methods for common notifications
  async notifyThreatDetected(ip: string, threatLevel: string, riskScore: number): Promise<void> {
    await this.createNotification(
      'THREAT_ALERT',
      'Threat Detected',
      `Threat detected from IP ${ip} - Level: ${threatLevel}, Score: ${riskScore}`,
      threatLevel === 'CRITICAL' ? 'CRITICAL' : threatLevel === 'HIGH' ? 'ERROR' : 'WARNING',
      { ip, threatLevel, riskScore }
    )
  }

  async notifyIPBlocked(ip: string, reason: string, severity: string): Promise<void> {
    await this.createNotification(
      'IP_BLOCKED',
      'IP Address Blocked',
      `IP ${ip} has been blocked - Reason: ${reason}`,
      severity === 'CRITICAL' ? 'CRITICAL' : 'ERROR',
      { ip, reason, severity }
    )
  }

  async notifyScanCompleted(target: string, scanType: string, vulnerabilitiesFound: number): Promise<void> {
    const severity = vulnerabilitiesFound > 0 ? 'WARNING' : 'INFO'
    await this.createNotification(
      'SCAN_COMPLETE',
      'Security Scan Completed',
      `${scanType} scan completed for ${target} - ${vulnerabilitiesFound} vulnerabilities found`,
      severity,
      { target, scanType, vulnerabilitiesFound }
    )
  }

  async notifyAnomalyDetected(type: string, description: string, severity: string): Promise<void> {
    await this.createNotification(
      'ANOMALY_DETECTED',
      'Anomaly Detected',
      `${type} anomaly detected: ${description}`,
      severity as any,
      { type, description }
    )
  }
}