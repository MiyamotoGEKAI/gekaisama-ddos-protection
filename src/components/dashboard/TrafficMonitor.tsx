'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell
} from 'recharts'
import { 
  Activity, 
  AlertTriangle, 
  Shield, 
  TrendingUp, 
  Globe, 
  Zap,
  RefreshCw,
  Download,
  Settings
} from 'lucide-react'

interface TrafficMetrics {
  timestamp: string
  requests: number
  attacks: number
  bytes: number
  blockedRequests: number
}

interface AttackStats {
  totalAttacks: number
  blockedIPs: number
  totalTraffic: number
  attackTypes: Record<string, number>
  severityDistribution: Record<string, number>
  topSourceIPs: Array<{ ip: string; count: number }>
  timeSeriesData: TrafficMetrics[]
}

interface GeoStats {
  totalCountries: number
  blockedCountries: number
  highRiskCountries: number
  topThreatCountries: Array<{ country: string; riskScore: number; threatCount: number }>
}

interface ProtocolStats {
  totalRules: number
  activeRules: number
  totalSignatures: number
  activeSignatures: number
  protocolDistribution: Record<string, number>
  recentAttacks: Array<{ protocol: string; attackType: string; severity: string; timestamp: Date }>
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D']

export default function TrafficMonitor() {
  const [attackStats, setAttackStats] = useState<AttackStats | null>(null)
  const [geoStats, setGeoStats] = useState<GeoStats | null>(null)
  const [protocolStats, setProtocolStats] = useState<ProtocolStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date())
  const [autoRefresh, setAutoRefresh] = useState(true)

  useEffect(() => {
    fetchAllStats()
    
    if (autoRefresh) {
      const interval = setInterval(fetchAllStats, 30000) // Refresh every 30 seconds
      return () => clearInterval(interval)
    }
  }, [autoRefresh])

  const fetchAllStats = async () => {
    try {
      const [attackRes, geoRes, protocolRes] = await Promise.all([
        fetch('/api/ddos/stats'),
        fetch('/api/geo/stats'),
        fetch('/api/protocol/stats')
      ])

      if (attackRes.ok) {
        const attackData = await attackRes.json()
        setAttackStats(attackData.data)
      }

      if (geoRes.ok) {
        const geoData = await geoRes.json()
        setGeoStats(geoData.data)
      }

      if (protocolRes.ok) {
        const protocolData = await protocolRes.json()
        setProtocolStats(protocolData.data)
      }

      setLastUpdate(new Date())
    } catch (error) {
      console.error('Error fetching stats:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'CRITICAL': return 'destructive'
      case 'HIGH': return 'destructive'
      case 'MEDIUM': return 'secondary'
      case 'LOW': return 'outline'
      default: return 'outline'
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="h-8 w-8 animate-spin" />
        <span className="ml-2">Loading traffic data...</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Real-time Traffic Monitor</h1>
          <p className="text-muted-foreground">
            Monitor DDoS attacks, geographic threats, and protocol security
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAutoRefresh(!autoRefresh)}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${autoRefresh ? 'animate-spin' : ''}`} />
            Auto Refresh {autoRefresh ? 'ON' : 'OFF'}
          </Button>
          <Button variant="outline" size="sm" onClick={fetchAllStats}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh Now
          </Button>
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export Report
          </Button>
        </div>
      </div>

      {/* Alert Banner */}
      {attackStats && attackStats.totalAttacks > 0 && (
        <Alert className="border-red-200 bg-red-50">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-800">
            <strong>Active Threats Detected:</strong> {attackStats.totalAttacks} attacks in progress. 
            {attackStats.severityDistribution.CRITICAL > 0 && (
              <span className="ml-2">
                <Badge variant="destructive" className="ml-1">
                  {attackStats.severityDistribution.CRITICAL} Critical
                </Badge>
              </span>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Attacks</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{attackStats?.totalAttacks || 0}</div>
            <p className="text-xs text-muted-foreground">
              {attackStats?.blockedIPs || 0} IPs blocked
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Traffic Volume</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatBytes(attackStats?.totalTraffic || 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              {attackStats?.totalTraffic || 0} total requests
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Countries Monitored</CardTitle>
            <Globe className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{geoStats?.totalCountries || 0}</div>
            <p className="text-xs text-muted-foreground">
              {geoStats?.blockedCountries || 0} countries blocked
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Protection Rules</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{protocolStats?.activeRules || 0}</div>
            <p className="text-xs text-muted-foreground">
              {protocolStats?.totalSignatures || 0} signatures active
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Traffic Over Time */}
        <Card>
          <CardHeader>
            <CardTitle>Traffic Over Time</CardTitle>
            <CardDescription>Requests and attacks over the last 24 hours</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={attackStats?.timeSeriesData || []}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="timestamp" 
                  tickFormatter={(value) => new Date(value).toLocaleTimeString()}
                />
                <YAxis />
                <Tooltip 
                  labelFormatter={(value) => new Date(value).toLocaleString()}
                />
                <Line 
                  type="monotone" 
                  dataKey="requests" 
                  stroke="#8884d8" 
                  strokeWidth={2}
                  name="Requests"
                />
                <Line 
                  type="monotone" 
                  dataKey="attacks" 
                  stroke="#ff7300" 
                  strokeWidth={2}
                  name="Attacks"
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Attack Types Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Attack Types</CardTitle>
            <CardDescription>Distribution of detected attack types</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={Object.entries(attackStats?.attackTypes || {}).map(([name, value]) => ({ name, value }))}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {Object.entries(attackStats?.attackTypes || {}).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Severity Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Severity Distribution</CardTitle>
            <CardDescription>Attack severity levels</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={Object.entries(attackStats?.severityDistribution || {}).map(([severity, count]) => ({ severity, count }))}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="severity" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#8884d8" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Top Source IPs */}
        <Card>
          <CardHeader>
            <CardTitle>Top Source IPs</CardTitle>
            <CardDescription>Most active source IPs</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {attackStats?.topSourceIPs?.slice(0, 10).map((ip, index) => (
                <div key={ip.ip} className="flex items-center justify-between p-2 border rounded">
                  <div className="flex items-center space-x-2">
                    <span className="text-sm font-medium">#{index + 1}</span>
                    <span className="font-mono text-sm">{ip.ip}</span>
                  </div>
                  <Badge variant={ip.count > 100 ? 'destructive' : ip.count > 50 ? 'secondary' : 'outline'}>
                    {ip.count} requests
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Attacks */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Attacks</CardTitle>
          <CardDescription>Latest detected security events</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {protocolStats?.recentAttacks?.slice(0, 5).map((attack, index) => (
              <div key={index} className="flex items-center justify-between p-3 border rounded">
                <div className="flex items-center space-x-3">
                  <Zap className="h-4 w-4 text-orange-500" />
                  <div>
                    <div className="font-medium">{attack.attackType}</div>
                    <div className="text-sm text-muted-foreground">
                      {attack.protocol} • {new Date(attack.timestamp).toLocaleString()}
                    </div>
                  </div>
                </div>
                <Badge variant={getSeverityColor(attack.severity)}>
                  {attack.severity}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Footer */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <div>
          Last updated: {lastUpdate.toLocaleString()}
        </div>
        <div className="flex items-center space-x-4">
          <span>GEKAISAMA DDoS Protection System</span>
          <Settings className="h-4 w-4" />
        </div>
      </div>
    </div>
  )
}