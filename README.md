# 🛡️ GEKAISAMA DDoS Protection System

Advanced AI-powered DDoS protection and cybersecurity system with real-time threat detection, automated mitigation, and comprehensive monitoring capabilities.

## ✨ Features

### 🎯 Core Protection
- **Advanced DDoS Detection Engine** - Real-time traffic analysis and pattern recognition
- **Rate Limiting & Traffic Shaping** - Multi-layer protection against abuse
- **Behavioral Analysis** - Machine learning-powered anomaly detection
- **Geographic Blocking** - Real-time geographic risk assessment
- **Protocol Protection** - Multi-protocol attack detection and mitigation

### 🚀 Advanced Capabilities
- **Automated Mitigation** - Scenario-based response automation
- **Real-time Dashboard** - Live traffic monitoring and visualization
- **AI-Powered Analysis** - Intelligent threat assessment using ZAI SDK
- **Comprehensive Logging** - Full audit trail and reporting
- **Multi-Layer Security** - Defense in depth architecture

### 📊 Monitoring & Analytics
- **Time Series Analysis** - Traffic trend monitoring
- **Attack Statistics** - Detailed threat intelligence
- **Geographic Mapping** - Global threat visualization
- **Protocol Distribution** - Attack vector analysis
- **Performance Metrics** - System health monitoring

## 🛠️ Technology Stack

- **Frontend**: Next.js 15, TypeScript, Tailwind CSS, shadcn/ui
- **Backend**: Next.js API Routes, Prisma ORM, SQLite
- **AI Integration**: ZAI Web Dev SDK
- **Visualization**: Recharts, Lucide React
- **Database**: SQLite with Prisma
- **Real-time**: WebSocket support

## 🚀 Quick Start

### Prerequisites
- Node.js 18.0 or higher
- npm 8.0 or higher
- Git

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/kullaniciadiniz/gekaisama-ddos-protection.git
   cd gekaisama-ddos-protection
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up the database**
   ```bash
   npm run db:push
   npx prisma generate
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

5. **Open your browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

## 🔐 Access

- **URL**: http://localhost:3000
- **Password**: `GEKAISAMA2024`

## 🎮 Usage

### Terminal Commands
- `ddos [IP]` - Perform DDoS analysis on IP address
- `block [IP]` - Block an IP address
- `unblock [IP]` - Unblock an IP address
- `traffic` - Show traffic statistics
- `report` - Generate security report
- `notifications` - View system notifications

### API Endpoints
- `POST /api/ddos` - Perform DDoS analysis
- `GET /api/ddos/stats` - Get DDoS statistics
- `GET /api/geo/stats` - Get geographic statistics
- `GET /api/protocol/stats` - Get protocol statistics

### Features Overview

#### DDoS Detection
- Real-time traffic pattern analysis
- Multi-vector attack detection
- Statistical anomaly detection
- Time series trend analysis
- Confidence scoring

#### Protection Layers
- Rate limiting and traffic shaping
- IP-based blocking
- Geographic filtering
- Protocol-specific rules
- Behavioral profiling

#### Automated Response
- Scenario-based mitigation
- Multi-action workflows
- Intelligent threat response
- Cooldown management
- Auto-scaling triggers

#### Monitoring & Analytics
- Real-time dashboard
- Attack visualization
- Geographic threat mapping
- Protocol distribution
- Performance metrics

## 📁 Project Structure

```
src/
├── app/                          # Next.js App Router
│   ├── api/                      # API routes
│   │   ├── ddos/                 # DDoS analysis endpoints
│   │   ├── geo/                  # Geographic analysis
│   │   ├── protocol/             # Protocol analysis
│   │   └── scan/                 # Vulnerability scanning
│   ├── page.tsx                 # Main application page
│   └── layout.tsx               # Root layout
├── components/                   # React components
│   ├── dashboard/               # Traffic monitoring dashboard
│   └── ui/                      # shadcn/ui components
├── lib/                         # Core libraries
│   ├── security/                # Security modules
│   │   ├── ddos/                # DDoS protection
│   │   ├── notifications/        # Notification system
│   │   ├── threat-scoring/      # Threat analysis
│   │   └── ip-blocker/          # IP management
│   ├── db.ts                    # Database connection
│   └── socket.ts                # WebSocket setup
├── prisma/                      # Database schema
│   └── schema.prisma            # Database definitions
└── hooks/                       # React hooks
```

## 🔧 Configuration

### Environment Variables

Create a `.env.local` file in the root directory:

```env
DATABASE_URL="file:./dev.db"
ZAI_API_KEY="your-zai-api-key"
```

### Database Setup

The system uses SQLite with Prisma ORM. To set up:

1. Install Prisma CLI: `npm install -g prisma`
2. Push schema: `npm run db:push`
3. Generate client: `npx prisma generate`

## 🧪 Testing

### API Testing
```bash
# Test DDoS analysis
curl -X POST http://localhost:3000/api/ddos \
  -H "Content-Type: application/json" \
  -d '{"ip": "8.8.8.8"}'

# Get statistics
curl http://localhost:3000/api/ddos/stats
```

### Load Testing
For testing DDoS protection capabilities:

```bash
# Install load testing tool
npm install -g artillery

# Run load test
artillery quick --count 100 -n 500 http://localhost:3000/api/ddos
```

## 📊 Monitoring

### Real-time Dashboard
- Access through main application
- Shows live traffic metrics
- Attack visualization
- Geographic threat mapping
- Performance indicators

### Logs
- Application logs: Console output
- Security events: Database storage
- System metrics: Dashboard display

## 🚀 Deployment

### Vercel (Recommended)
1. Connect repository to Vercel
2. Set environment variables
3. Deploy automatically

### Docker
```bash
# Build image
docker build -t gekaisama-ddos .

# Run container
docker run -p 3000:3000 gekaisama-ddos
```

### Manual Deployment
```bash
# Build application
npm run build

# Start production server
npm start
```

## 🔒 Security Features

### Protection Layers
1. **Rate Limiting** - Prevents abuse
2. **IP Blocking** - Blocks malicious sources
3. **Geographic Filtering** - Country-based restrictions
4. **Protocol Analysis** - Deep packet inspection
5. **Behavioral Analysis** - Anomaly detection

### Threat Detection
- Multi-vector attack detection
- Real-time pattern recognition
- Statistical analysis
- Machine learning integration
- AI-powered assessment

### Response Automation
- Scenario-based mitigation
- Multi-action workflows
- Intelligent decision making
- Cooldown management
- Auto-scaling

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- ZAI Web Dev SDK for AI integration
- Next.js team for the excellent framework
- Prisma team for the modern ORM
- shadcn/ui for beautiful components
- Open source community for inspiration

## 📞 Support

For support and questions:
- Create an issue on GitHub
- Check the documentation
- Review the code comments

---

🛡️ **GEKAISAMA** - Advanced DDoS Protection System  
*Protecting digital assets with intelligent cybersecurity solutions*