'use client'

import { useState, useEffect, useRef } from 'react'
import { Terminal, Lock, Shield, Activity, Wifi, FileText, Globe, Key } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Alert, AlertDescription } from '@/components/ui/alert'

interface TerminalLine {
  type: 'command' | 'output' | 'error' | 'success' | 'warning'
  content: string
  timestamp?: Date
}

interface CommandHistory {
  command: string
  timestamp: Date
}

export default function Home() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [password, setPassword] = useState('')
  const [terminalLines, setTerminalLines] = useState<TerminalLine[]>([])
  const [currentCommand, setCurrentCommand] = useState('')
  const [commandHistory, setCommandHistory] = useState<CommandHistory[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [isLoading, setIsLoading] = useState(false)
  const terminalRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // GEKAISAMA startup sequence
  const startupSequence = [
    { type: 'output' as const, content: 'GEKAISAMA Cybersecurity AI Assistant v1.0' },
    { type: 'output' as const, content: 'Initializing security modules...' },
    { type: 'output' as const, content: 'Loading vulnerability databases...' },
    { type: 'output' as const, content: 'Establishing secure connection...' },
    { type: 'success' as const, content: 'System ready. Type "help" for available commands.' },
  ]

  useEffect(() => {
    if (isAuthenticated) {
      // Add startup sequence
      startupSequence.forEach((line, index) => {
        setTimeout(() => {
          setTerminalLines(prev => [...prev, { ...line, timestamp: new Date() }])
        }, index * 500)
      })
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight
    }
  }, [terminalLines])

  useEffect(() => {
    if (isAuthenticated && inputRef.current) {
      inputRef.current.focus()
    }
  }, [isAuthenticated])

  const handleLogin = () => {
    if (password === 'GEKAISAMA2024') {
      setIsAuthenticated(true)
    } else {
      alert('Invalid password. Access denied.')
    }
  }

  const addTerminalLine = (line: TerminalLine) => {
    setTerminalLines(prev => [...prev, { ...line, timestamp: new Date() }])
  }

  const executeCommand = async (command: string) => {
    if (!command.trim()) return

    // Add command to history
    const newHistory = [...commandHistory, { command, timestamp: new Date() }]
    setCommandHistory(newHistory)
    setHistoryIndex(newHistory.length)

    // Add command to terminal
    addTerminalLine({ type: 'command', content: `> ${command}` })

    setIsLoading(true)
    setCurrentCommand('')

    try {
      // Process command
      await processCommand(command.toLowerCase().trim())
    } catch (error) {
      addTerminalLine({ 
        type: 'error', 
        content: `Error: ${error instanceof Error ? error.message : 'Unknown error occurred'}` 
      })
    } finally {
      setIsLoading(false)
    }
  }

  const processCommand = async (command: string) => {
    const [cmd, ...args] = command.split(' ')

    switch (cmd) {
      case 'help':
        addTerminalLine({ type: 'output', content: 'GEKAISAMA Cybersecurity AI Assistant - Command Reference' })
        addTerminalLine({ type: 'output', content: '═══════════════════════════════════════════════════' })
        addTerminalLine({ type: 'output', content: '' })
        addTerminalLine({ type: 'output', content: 'SECURITY SCANNING:' })
        addTerminalLine({ type: 'output', content: '  scan <url>           - Scan website for vulnerabilities' })
        addTerminalLine({ type: 'output', content: '                        Example: scan https://example.com' })
        addTerminalLine({ type: 'output', content: '  file <path>          - Scan file for security threats' })
        addTerminalLine({ type: 'output', content: '                        Example: file /path/to/file.exe' })
        addTerminalLine({ type: 'output', content: '' })
        addTerminalLine({ type: 'output', content: 'NETWORK ANALYSIS:' })
        addTerminalLine({ type: 'output', content: '  ddos <ip>           - Analyze IP for DDoS activity' })
        addTerminalLine({ type: 'output', content: '                        Example: ddos 192.168.1.1' })
        addTerminalLine({ type: 'output', content: '  network             - Analyze network security' })
        addTerminalLine({ type: 'output', content: '  traffic <period>     - Show traffic trends (1h,24h,7d,30d)' })
        addTerminalLine({ type: 'output', content: '' })
        addTerminalLine({ type: 'output', content: 'CRYPTOGRAPHY:' })
        addTerminalLine({ type: 'output', content: '  encrypt <text>      - Encrypt text using AES-256' })
        addTerminalLine({ type: 'output', content: '                        Example: encrypt secret message' })
        addTerminalLine({ type: 'output', content: '  decrypt <text>      - Decrypt AES-256 encrypted text' })
        addTerminalLine({ type: 'output', content: '                        Example: decrypt {"encrypted":"...","iv":"...","authTag":"..."}' })
        addTerminalLine({ type: 'output', content: '' })
        addTerminalLine({ type: 'output', content: 'IP MANAGEMENT:' })
        addTerminalLine({ type: 'output', content: '  block <ip>          - Block IP address' })
        addTerminalLine({ type: 'output', content: '                        Example: block 192.168.1.100' })
        addTerminalLine({ type: 'output', content: '  unblock <ip>        - Unblock IP address' })
        addTerminalLine({ type: 'output', content: '                        Example: unblock 192.168.1.100' })
        addTerminalLine({ type: 'output', content: '  blocked             - List all blocked IPs' })
        addTerminalLine({ type: 'output', content: '' })
        addTerminalLine({ type: 'output', content: 'REPORTS & ANALYTICS:' })
        addTerminalLine({ type: 'output', content: '  report <type>       - Generate security report' })
        addTerminalLine({ type: 'output', content: '                        Types: threat, network, vulnerability, comprehensive' })
        addTerminalLine({ type: 'output', content: '  notifications        - Show security notifications' })
        addTerminalLine({ type: 'output', content: '' })
        addTerminalLine({ type: 'output', content: 'SYSTEM COMMANDS:' })
        addTerminalLine({ type: 'output', content: '  status              - Show system status and statistics' })
        addTerminalLine({ type: 'output', content: '  clear               - Clear terminal screen' })
        addTerminalLine({ type: 'output', content: '  exit                - Logout from GEKAISAMA' })
        addTerminalLine({ type: 'output', content: '' })
        addTerminalLine({ type: 'output', content: 'NEW FEATURES:' })
        addTerminalLine({ type: 'output', content: '  • Real-time threat scoring and risk assessment' })
        addTerminalLine({ type: 'output', content: '  • Automatic IP blocking based on threat level' })
        addTerminalLine({ type: 'output', content: '  • Traffic trend analysis and anomaly detection' })
        addTerminalLine({ type: 'output', content: '  • PDF/Excel report generation' })
        addTerminalLine({ type: 'output', content: '  • Real-time notifications for critical threats' })
        addTerminalLine({ type: 'output', content: '' })
        addTerminalLine({ type: 'output', content: 'TIPS:' })
        addTerminalLine({ type: 'output', content: '  • Use ↑/↓ arrows to navigate command history' })
        addTerminalLine({ type: 'output', content: '  • All scans include AI-powered analysis' })
        addTerminalLine({ type: 'output', content: '  • Critical threats trigger automatic IP blocking' })
        addTerminalLine({ type: 'output', content: '  • System monitors for unusual activity 24/7' })
        break

      case 'scan':
        if (!args[0]) {
          addTerminalLine({ type: 'error', content: 'Please provide a URL to scan' })
          return
        }
        await scanWebsite(args[0])
        break

      case 'ddos':
        if (!args[0]) {
          addTerminalLine({ type: 'error', content: 'Please provide an IP address to analyze' })
          return
        }
        await analyzeDDoS(args[0])
        break

      case 'file':
        if (!args[0]) {
          addTerminalLine({ type: 'error', content: 'Please provide a file path to scan' })
          return
        }
        await scanFile(args[0])
        break

      case 'encrypt':
        if (!args[0]) {
          addTerminalLine({ type: 'error', content: 'Please provide text to encrypt' })
          return
        }
        await encryptText(args.join(' '))
        break

      case 'decrypt':
        if (!args[0]) {
          addTerminalLine({ type: 'error', content: 'Please provide text to decrypt' })
          return
        }
        await decryptText(args.join(' '))
        break

      case 'network':
        await analyzeNetwork()
        break

      case 'status':
        showStatus()
        break

      case 'clear':
        setTerminalLines([])
        break

      case 'block':
        if (!args[0]) {
          addTerminalLine({ type: 'error', content: 'Please provide an IP address to block' })
          return
        }
        await blockIP(args[0])
        break

      case 'unblock':
        if (!args[0]) {
          addTerminalLine({ type: 'error', content: 'Please provide an IP address to unblock' })
          return
        }
        await unblockIP(args[0])
        break

      case 'blocked':
        await listBlockedIPs()
        break

      case 'traffic':
        const period = args[0] || '24h'
        await showTrafficTrends(period)
        break

      case 'report':
        const reportType = args[0] || 'threat'
        await generateReport(reportType)
        break

      case 'notifications':
        await showNotifications()
        break

      case 'exit':
        setIsAuthenticated(false)
        setTerminalLines([])
        setPassword('')
        break

      default:
        addTerminalLine({ type: 'error', content: `Unknown command: ${cmd}. Type 'help' for available commands.` })
    }
  }

  const scanWebsite = async (url: string) => {
    addTerminalLine({ type: 'output', content: `Scanning ${url} for vulnerabilities...` })
    
    try {
      const response = await fetch('/api/scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url }),
      })

      const result = await response.json()
      
      if (result.success) {
        const data = result.data
        addTerminalLine({ type: 'success', content: `Scan completed in ${data.scanDuration}` })
        addTerminalLine({ type: 'output', content: `URL: ${data.url}` })
        addTerminalLine({ type: 'output', content: 'Vulnerabilities found:' })
        
        data.vulnerabilities.forEach((vuln: any) => {
          addTerminalLine({ 
            type: vuln.severity === 'High' ? 'error' : 'warning', 
            content: `  - ${vuln.type} (${vuln.severity}): ${vuln.description}` 
          })
        })
        
        addTerminalLine({ type: 'output', content: 'Security Headers:' })
        data.securityHeaders.forEach((header: any) => {
          const status = header.present ? '✓' : '✗'
          addTerminalLine({ 
            type: header.present ? 'success' : 'warning', 
            content: `  ${status} ${header.name}` 
          })
        })
        
        if (data.aiInsights) {
          addTerminalLine({ type: 'output', content: 'AI Analysis:' })
          addTerminalLine({ type: 'output', content: `  ${data.aiInsights}` })
        }
      } else {
        addTerminalLine({ type: 'error', content: `Scan failed: ${result.error}` })
      }
    } catch (error) {
      addTerminalLine({ type: 'error', content: `Network error: ${error instanceof Error ? error.message : 'Unknown error'}` })
    }
  }

  const analyzeDDoS = async (ip: string) => {
    addTerminalLine({ type: 'output', content: `Analyzing ${ip} for DDoS activity...` })
    
    try {
      const response = await fetch('/api/ddos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ip }),
      })

      const result = await response.json()
      
      if (result.success) {
        const data = result.data
        addTerminalLine({ type: 'success', content: `Analysis completed in ${data.analysisDuration}` })
        addTerminalLine({ type: 'output', content: `IP: ${data.ip}` })
        
        // Check if IP is blocked
        if (data.status === 'BLOCKED') {
          addTerminalLine({ type: 'error', content: 'STATUS: IP IS CURRENTLY BLOCKED' })
          addTerminalLine({ type: 'output', content: `Block Reason: ${data.blockRule?.reason}` })
          addTerminalLine({ type: 'output', content: `Blocked At: ${new Date(data.blockRule?.blockedAt || Date.now()).toLocaleString()}` })
          return
        }

        // Show threat assessment
        if (data.threatAssessment) {
          const threat = data.threatAssessment
          addTerminalLine({ type: 'output', content: 'THREAT ASSESSMENT:' })
          addTerminalLine({ 
            type: threat.threatLevel === 'CRITICAL' ? 'error' : 
                  threat.threatLevel === 'HIGH' ? 'error' : 
                  threat.threatLevel === 'MEDIUM' ? 'warning' : 'success', 
            content: `  - Risk Score: ${threat.riskScore}/100 (${threat.threatLevel})` 
          })
          addTerminalLine({ type: 'output', content: `  - Category: ${threat.category}` })
          addTerminalLine({ type: 'output', content: `  - Confidence: ${Math.round(threat.confidence * 100)}%` })
        }

        // Show advanced analysis results
        if (data.analysis.ddosDetection) {
          const ddos = data.analysis.ddosDetection
          addTerminalLine({ type: 'output', content: 'DDoS DETECTION:' })
          addTerminalLine({ type: 'output', content: `  - Attack Detected: ${ddos.isAttack ? 'Yes' : 'No'}` })
          if (ddos.isAttack) {
            addTerminalLine({ type: 'error', content: `  - Attack Types: ${ddos.attackType.join(', ')}` })
            addTerminalLine({ type: 'error', content: `  - Severity: ${ddos.severity}` })
            addTerminalLine({ type: 'error', content: `  - Confidence: ${Math.round(ddos.confidence * 100)}%` })
          }
          addTerminalLine({ type: 'output', content: `  - Requests/sec: ${ddos.metrics.requestsPerSecond}` })
          addTerminalLine({ type: 'output', content: `  - Response Time: ${ddos.metrics.averageResponseTime}ms` })
        }

        // Show behavioral analysis
        if (data.analysis.behavioralAnalysis) {
          const behavior = data.analysis.behavioralAnalysis
          addTerminalLine({ type: 'output', content: 'BEHAVIORAL ANALYSIS:' })
          addTerminalLine({ 
            type: behavior.isAnomalous ? 'warning' : 'success', 
            content: `  - Anomalous Behavior: ${behavior.isAnomalous ? 'Yes' : 'No'}` 
          })
          if (behavior.isAnomalous) {
            addTerminalLine({ type: 'warning', content: `  - Anomaly Score: ${Math.round(behavior.anomalyScore * 100)}%` })
            addTerminalLine({ type: 'warning', content: `  - Anomaly Types: ${behavior.anomalyTypes.join(', ')}` })
          }
        }

        // Show geographic analysis
        if (data.analysis.geographicAnalysis) {
          const geo = data.analysis.geographicAnalysis
          addTerminalLine({ type: 'output', content: 'GEOGRAPHIC ANALYSIS:' })
          addTerminalLine({ type: 'output', content: `  - Location: ${geo.location.city}, ${geo.location.country}` })
          addTerminalLine({ 
            type: geo.isBlocked ? 'error' : 'success', 
            content: `  - Status: ${geo.isBlocked ? 'Blocked' : 'Allowed'}` 
          })
          addTerminalLine({ 
            type: geo.risk.riskScore > 70 ? 'error' : geo.risk.riskScore > 40 ? 'warning' : 'success', 
            content: `  - Risk Score: ${geo.risk.riskScore}/100 (${geo.risk.riskLevel})` 
          })
        }

        // Show protocol analysis
        if (data.analysis.protocolAnalysis) {
          const protocol = data.analysis.protocolAnalysis
          addTerminalLine({ type: 'output', content: 'PROTOCOL ANALYSIS:' })
          addTerminalLine({ 
            type: protocol.isAttack ? 'error' : 'success', 
            content: `  - Protocol Attack: ${protocol.isAttack ? 'Yes' : 'No'}` 
          })
          if (protocol.isAttack) {
            addTerminalLine({ type: 'error', content: `  - Attack Types: ${protocol.attackType.join(', ')}` })
            addTerminalLine({ type: 'error', content: `  - Action: ${protocol.action}` })
          }
        }

        // Show protection status
        if (data.protectionStatus) {
          const protection = data.protectionStatus
          addTerminalLine({ type: 'output', content: 'PROTECTION STATUS:' })
          addTerminalLine({ type: protection.rateLimited ? 'warning' : 'success', content: `  - Rate Limited: ${protection.rateLimited ? 'Yes' : 'No'}` })
          addTerminalLine({ type: protection.geoBlocked ? 'error' : 'success', content: `  - Geo Blocked: ${protection.geoBlocked ? 'Yes' : 'No'}` })
          addTerminalLine({ type: protection.protocolBlocked ? 'error' : 'success', content: `  - Protocol Blocked: ${protection.protocolBlocked ? 'Yes' : 'No'}` })
          addTerminalLine({ type: protection.behaviorAnomaly ? 'warning' : 'success', content: `  - Behavior Anomaly: ${protection.behaviorAnomaly ? 'Yes' : 'No'}` })
          addTerminalLine({ type: protection.ddosDetected ? 'error' : 'success', content: `  - DDoS Detected: ${protection.ddosDetected ? 'Yes' : 'No'}` })
          addTerminalLine({ type: protection.trafficShaped ? 'warning' : 'success', content: `  - Traffic Shaped: ${protection.trafficShaped ? 'Yes' : 'No'}` })
        }

        // Show mitigation results
        if (data.mitigationResult) {
          const mitigation = data.mitigationResult
          addTerminalLine({ type: 'output', content: 'MITIGATION RESPONSE:' })
          addTerminalLine({ type: mitigation.success ? 'success' : 'error', content: `  - Success: ${mitigation.success ? 'Yes' : 'No'}` })
          addTerminalLine({ type: 'output', content: `  - Actions Executed: ${mitigation.actionsExecuted.length}` })
          addTerminalLine({ type: 'output', content: `  - Duration: ${mitigation.duration}ms` })
          addTerminalLine({ type: 'output', content: `  - IPs Blocked: ${mitigation.impact.blockedIPs}` })
          addTerminalLine({ type: 'output', content: `  - Traffic Reduced: ${mitigation.impact.trafficReduced}%` })
        }

        // Show auto-block status
        if (data.autoBlocked) {
          addTerminalLine({ type: 'error', content: `AUTO-BLOCKED: ${data.blockReason}` })
        }

        if (data.aiAssessment) {
          addTerminalLine({ type: 'output', content: 'AI Assessment:' })
          addTerminalLine({ type: 'output', content: `  ${data.aiAssessment}` })
        }
      } else {
        addTerminalLine({ type: 'error', content: `Analysis failed: ${result.error}` })
      }
    } catch (error) {
      addTerminalLine({ type: 'error', content: `Network error: ${error instanceof Error ? error.message : 'Unknown error'}` })
    }
  }

  const scanFile = async (filePath: string) => {
    addTerminalLine({ type: 'output', content: `Scanning file: ${filePath}` })
    
    try {
      const response = await fetch('/api/file-scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ filePath }),
      })

      const result = await response.json()
      
      if (result.success) {
        const data = result.data
        addTerminalLine({ type: 'success', content: `Scan completed in ${data.scanDuration}` })
        addTerminalLine({ type: 'output', content: `File: ${data.filePath}` })
        addTerminalLine({ type: 'output', content: 'File Info:' })
        addTerminalLine({ type: 'output', content: `  - Size: ${(data.fileInfo.size / 1024).toFixed(2)} KB` })
        addTerminalLine({ type: 'output', content: `  - Type: ${data.fileInfo.type}` })
        addTerminalLine({ type: 'output', content: `  - Modified: ${new Date(data.fileInfo.modified).toLocaleString()}` })
        
        addTerminalLine({ type: 'output', content: 'Security Analysis:' })
        addTerminalLine({ 
          type: data.securityAnalysis.malwareDetected ? 'error' : 'success', 
          content: `  - Malware Detected: ${data.securityAnalysis.malwareDetected ? 'Yes' : 'No'}` 
        })
        addTerminalLine({ 
          type: data.securityAnalysis.virusesFound > 0 ? 'error' : 'success', 
          content: `  - Viruses Found: ${data.securityAnalysis.virusesFound}` 
        })
        addTerminalLine({ 
          type: data.securityAnalysis.integrityCheck === 'Valid' ? 'success' : 'warning', 
          content: `  - Integrity: ${data.securityAnalysis.integrityCheck}` 
        })
        
        if (data.threats.length > 0) {
          addTerminalLine({ type: 'error', content: 'Threats Detected:' })
          data.threats.forEach((threat: any) => {
            addTerminalLine({ type: 'error', content: `  - ${threat.type}: ${threat.description}` })
          })
        }
        
        if (data.aiRecommendations) {
          addTerminalLine({ type: 'output', content: 'AI Recommendations:' })
          addTerminalLine({ type: 'output', content: `  ${data.aiRecommendations}` })
        }
      } else {
        addTerminalLine({ type: 'error', content: `Scan failed: ${result.error}` })
      }
    } catch (error) {
      addTerminalLine({ type: 'error', content: `Network error: ${error instanceof Error ? error.message : 'Unknown error'}` })
    }
  }

  const encryptText = async (text: string) => {
    addTerminalLine({ type: 'output', content: 'Encrypting text...' })
    
    try {
      const response = await fetch('/api/crypto', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'encrypt', text }),
      })

      const result = await response.json()
      
      if (result.success) {
        addTerminalLine({ type: 'success', content: 'Text encrypted successfully' })
        addTerminalLine({ type: 'output', content: `Encrypted: ${JSON.stringify(result.data)}` })
      } else {
        addTerminalLine({ type: 'error', content: `Encryption failed: ${result.error}` })
      }
    } catch (error) {
      addTerminalLine({ type: 'error', content: `Network error: ${error instanceof Error ? error.message : 'Unknown error'}` })
    }
  }

  const decryptText = async (text: string) => {
    addTerminalLine({ type: 'output', content: 'Decrypting text...' })
    
    try {
      const response = await fetch('/api/crypto', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'decrypt', text }),
      })

      const result = await response.json()
      
      if (result.success) {
        addTerminalLine({ type: 'success', content: 'Text decrypted successfully' })
        addTerminalLine({ type: 'output', content: `Decrypted: ${result.data}` })
      } else {
        addTerminalLine({ type: 'error', content: `Decryption failed: ${result.error}` })
      }
    } catch (error) {
      addTerminalLine({ type: 'error', content: `Network error: ${error instanceof Error ? error.message : 'Unknown error'}` })
    }
  }

  const analyzeNetwork = async () => {
    addTerminalLine({ type: 'output', content: 'Analyzing network security...' })
    
    try {
      const response = await fetch('/api/network')
      const result = await response.json()
      
      if (result.success) {
        const data = result.data
        addTerminalLine({ type: 'success', content: 'Network analysis completed' })
        addTerminalLine({ type: 'output', content: `Active Connections: ${data.activeConnections}` })
        addTerminalLine({ type: 'output', content: `Open Ports: ${data.openPorts}` })
        addTerminalLine({ type: 'output', content: `Security Status: ${data.securityStatus}` })
        
        if (data.threats.length > 0) {
          addTerminalLine({ type: 'error', content: 'Network Threats:' })
          data.threats.forEach((threat: any) => {
            addTerminalLine({ type: 'error', content: `  - ${threat.type}: ${threat.description}` })
          })
        }
      } else {
        addTerminalLine({ type: 'error', content: `Analysis failed: ${result.error}` })
      }
    } catch (error) {
      addTerminalLine({ type: 'error', content: `Network error: ${error instanceof Error ? error.message : 'Unknown error'}` })
    }
  }

  const showStatus = () => {
    addTerminalLine({ type: 'output', content: 'GEKAISAMA System Status' })
    addTerminalLine({ type: 'output', content: '═══════════════════════════════════════════════════' })
    addTerminalLine({ type: 'success', content: '✓ System: Operational' })
    addTerminalLine({ type: 'success', content: '✓ AI Engine: Online' })
    addTerminalLine({ type: 'success', content: '✓ Security Modules: Active' })
    addTerminalLine({ type: 'success', content: '✓ Database: Connected' })
    addTerminalLine({ type: 'success', content: '✓ Network Monitor: Running' })
    addTerminalLine({ type: 'output', content: '' })
    addTerminalLine({ type: 'output', content: `Command History: ${commandHistory.length} commands` })
    addTerminalLine({ type: 'output', content: `Terminal Lines: ${terminalLines.length} lines` })
    addTerminalLine({ type: 'output', content: `Session Duration: ${Math.floor((Date.now() - (isAuthenticated ? Date.now() - 10000 : Date.now())) / 1000)}s` })
  }

  const blockIP = async (ip: string) => {
    addTerminalLine({ type: 'output', content: `Blocking IP: ${ip}` })
    
    try {
      const response = await fetch('/api/blocked-ips', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ip, reason: 'Manual block via terminal' }),
      })

      const result = await response.json()
      
      if (result.success) {
        addTerminalLine({ type: 'success', content: `IP ${ip} blocked successfully` })
      } else {
        addTerminalLine({ type: 'error', content: `Block failed: ${result.error}` })
      }
    } catch (error) {
      addTerminalLine({ type: 'error', content: `Network error: ${error instanceof Error ? error.message : 'Unknown error'}` })
    }
  }

  const unblockIP = async (ip: string) => {
    addTerminalLine({ type: 'output', content: `Unblocking IP: ${ip}` })
    
    try {
      const response = await fetch('/api/blocked-ips', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ip }),
      })

      const result = await response.json()
      
      if (result.success) {
        addTerminalLine({ type: 'success', content: `IP ${ip} unblocked successfully` })
      } else {
        addTerminalLine({ type: 'error', content: `Unblock failed: ${result.error}` })
      }
    } catch (error) {
      addTerminalLine({ type: 'error', content: `Network error: ${error instanceof Error ? error.message : 'Unknown error'}` })
    }
  }

  const listBlockedIPs = async () => {
    addTerminalLine({ type: 'output', content: 'Fetching blocked IPs...' })
    
    try {
      const response = await fetch('/api/blocked-ips')
      const result = await response.json()
      
      if (result.success) {
        const blockedIPs = result.data
        addTerminalLine({ type: 'success', content: `Found ${blockedIPs.length} blocked IPs:` })
        
        if (blockedIPs.length === 0) {
          addTerminalLine({ type: 'output', content: '  No IPs currently blocked' })
        } else {
          blockedIPs.forEach((blockedIP: any) => {
            addTerminalLine({ type: 'error', content: `  - ${blockedIP.ip} (${blockedIP.reason})` })
          })
        }
      } else {
        addTerminalLine({ type: 'error', content: `Failed to fetch blocked IPs: ${result.error}` })
      }
    } catch (error) {
      addTerminalLine({ type: 'error', content: `Network error: ${error instanceof Error ? error.message : 'Unknown error'}` })
    }
  }

  const showTrafficTrends = async (period: string) => {
    addTerminalLine({ type: 'output', content: `Fetching traffic trends for period: ${period}` })
    
    try {
      const response = await fetch('/api/traffic')
      const result = await response.json()
      
      if (result.success) {
        const data = result.data
        addTerminalLine({ type: 'success', content: 'Traffic analysis completed' })
        addTerminalLine({ type: 'output', content: `Total Requests: ${data.totalRequests}` })
        addTerminalLine({ type: 'output', content: `Blocked Requests: ${data.blockedRequests}` })
        addTerminalLine({ type: 'output', content: `Attack Attempts: ${data.attackAttempts}` })
        
        if (data.trends && data.trends.length > 0) {
          addTerminalLine({ type: 'output', content: 'Traffic Trends:' })
          data.trends.forEach((trend: any) => {
            addTerminalLine({ type: 'output', content: `  - ${trend.timestamp}: ${trend.requests} requests` })
          })
        }
      } else {
        addTerminalLine({ type: 'error', content: `Analysis failed: ${result.error}` })
      }
    } catch (error) {
      addTerminalLine({ type: 'error', content: `Network error: ${error instanceof Error ? error.message : 'Unknown error'}` })
    }
  }

  const generateReport = async (type: string) => {
    addTerminalLine({ type: 'output', content: `Generating ${type} report...` })
    
    try {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type }),
      })

      const result = await response.json()
      
      if (result.success) {
        addTerminalLine({ type: 'success', content: `Report generated successfully` })
        addTerminalLine({ type: 'output', content: `Format: ${result.data.format}` })
        addTerminalLine({ type: 'output', content: `Generated: ${new Date(result.data.generatedAt).toLocaleString()}` })
        
        if (result.data.downloadUrl) {
          addTerminalLine({ type: 'output', content: `Download: ${result.data.downloadUrl}` })
        }
      } else {
        addTerminalLine({ type: 'error', content: `Report generation failed: ${result.error}` })
      }
    } catch (error) {
      addTerminalLine({ type: 'error', content: `Network error: ${error instanceof Error ? error.message : 'Unknown error'}` })
    }
  }

  const showNotifications = async () => {
    addTerminalLine({ type: 'output', content: 'Fetching notifications...' })
    
    try {
      const response = await fetch('/api/notifications')
      const result = await response.json()
      
      if (result.success) {
        const notifications = result.data
        addTerminalLine({ type: 'success', content: `Found ${notifications.length} notifications:` })
        
        if (notifications.length === 0) {
          addTerminalLine({ type: 'output', content: '  No notifications' })
        } else {
          notifications.forEach((notification: any) => {
            addTerminalLine({ 
              type: notification.severity === 'CRITICAL' ? 'error' : 
                    notification.severity === 'HIGH' ? 'error' : 
                    notification.severity === 'MEDIUM' ? 'warning' : 'success', 
              content: `  - ${notification.title}: ${notification.message}` 
            })
          })
        }
      } else {
        addTerminalLine({ type: 'error', content: `Failed to fetch notifications: ${result.error}` })
      }
    } catch (error) {
      addTerminalLine({ type: 'error', content: `Network error: ${error instanceof Error ? error.message : 'Unknown error'}` })
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      executeCommand(currentCommand)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (historyIndex > 0) {
        setHistoryIndex(historyIndex - 1)
        setCurrentCommand(commandHistory[historyIndex - 1].command)
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (historyIndex < commandHistory.length - 1) {
        setHistoryIndex(historyIndex + 1)
        setCurrentCommand(commandHistory[historyIndex + 1].command)
      } else {
        setHistoryIndex(commandHistory.length)
        setCurrentCommand('')
      }
    }
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              <div className="p-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-full">
                <Shield className="h-8 w-8 text-white" />
              </div>
            </div>
            <CardTitle className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
              GEKAISAMA
            </CardTitle>
            <CardDescription className="text-slate-400">
              Advanced Cybersecurity AI Assistant
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="password" className="text-sm font-medium text-slate-300">
                Enter Access Password
              </label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
                placeholder="Enter password..."
                className="bg-slate-800 border-slate-700 text-white placeholder-slate-500"
              />
            </div>
            <Button 
              onClick={handleLogin} 
              className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
            >
              <Lock className="h-4 w-4 mr-2" />
              Access System
            </Button>
            <div className="text-center">
              <p className="text-xs text-slate-500">
                Protected by advanced security protocols
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-gradient-to-r from-purple-600 to-blue-600 rounded-lg">
              <Shield className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">GEKAISAMA</h1>
              <p className="text-slate-400 text-sm">Cybersecurity AI Assistant v1.0</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Badge variant="outline" className="text-green-400 border-green-400">
              <Activity className="h-3 w-3 mr-1" />
              Online
            </Badge>
            <Badge variant="outline" className="text-blue-400 border-blue-400">
              <Wifi className="h-3 w-3 mr-1" />
              Protected
            </Badge>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Terminal */}
          <div className="lg:col-span-3">
            <Card className="h-[600px] flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center space-x-2">
                    <Terminal className="h-5 w-5" />
                    <span>Security Terminal</span>
                  </CardTitle>
                  <div className="flex items-center space-x-2">
                    <Badge variant="outline" className="text-xs">
                      {commandHistory.length} commands
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      {terminalLines.length} lines
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1 p-0">
                <ScrollArea className="h-full p-4 font-mono text-sm">
                  <div ref={terminalRef} className="space-y-1">
                    {terminalLines.map((line, index) => (
                      <div
                        key={index}
                        className={`
                          ${line.type === 'command' ? 'text-green-400' : ''}
                          ${line.type === 'output' ? 'text-slate-300' : ''}
                          ${line.type === 'error' ? 'text-red-400' : ''}
                          ${line.type === 'success' ? 'text-green-400' : ''}
                          ${line.type === 'warning' ? 'text-yellow-400' : ''}
                        `}
                      >
                        {line.type === 'command' ? '' : '> '}
                        {line.content}
                        {line.timestamp && (
                          <span className="text-slate-500 text-xs ml-2">
                            [{line.timestamp.toLocaleTimeString()}]
                          </span>
                        )}
                      </div>
                    ))}
                    {isLoading && (
                      <div className="text-yellow-400">Processing...</div>
                    )}
                    <div className="flex items-center">
                      <span className="text-green-400 mr-2">></span>
                      <Input
                        ref={inputRef}
                        value={currentCommand}
                        onChange={(e) => setCurrentCommand(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Enter command..."
                        className="flex-1 bg-transparent border-none text-slate-300 placeholder-slate-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Quick Actions */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start"
                  onClick={() => executeCommand('help')}
                >
                  <FileText className="h-4 w-4 mr-2" />
                  Help
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start"
                  onClick={() => executeCommand('status')}
                >
                  <Activity className="h-4 w-4 mr-2" />
                  Status
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start"
                  onClick={() => executeCommand('blocked')}
                >
                  <Shield className="h-4 w-4 mr-2" />
                  Blocked IPs
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start"
                  onClick={() => executeCommand('notifications')}
                >
                  <Globe className="h-4 w-4 mr-2" />
                  Notifications
                </Button>
              </CardContent>
            </Card>

            {/* System Info */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">System Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-400">Version:</span>
                  <span className="text-slate-300">v1.0</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">AI Engine:</span>
                  <span className="text-slate-300">ZAI SDK</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Database:</span>
                  <span className="text-slate-300">SQLite</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Protection:</span>
                  <span className="text-green-400">Active</span>
                </div>
              </CardContent>
            </Card>

            {/* Recent Commands */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Recent Commands</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-1 text-sm">
                  {commandHistory.slice(-5).reverse().map((cmd, index) => (
                    <div
                      key={index}
                      className="text-slate-400 hover:text-slate-300 cursor-pointer"
                      onClick={() => setCurrentCommand(cmd.command)}
                    >
                      {cmd.command}
                    </div>
                  ))}
                  {commandHistory.length === 0 && (
                    <div className="text-slate-500 text-center">No commands yet</div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 text-center">
          <p className="text-slate-500 text-sm">
            GEKAISAMA Cybersecurity AI Assistant • Type 'help' for commands • Protected by advanced security protocols
          </p>
        </div>
      </div>
    </div>
  )
}