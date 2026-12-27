# Content Filter Administrative Tools and Monitoring

This directory contains the administrative tools and monitoring system for the AI-powered content filtering service.

## Overview

The administrative system provides comprehensive tools for managing filter configurations, monitoring system performance, and handling alerts in real-time.

## Components

### 1. Configuration Management (`ConfigurationManager.ts`)

Manages filter configurations with support for:
- **Dynamic Pattern Management**: Add, update, and remove patterns without code deployment
- **A/B Testing**: Test different filtering strategies with traffic splitting
- **Version Control**: Track configuration changes and rollback capabilities
- **Real-time Updates**: Apply configuration changes without service restart

#### Key Features:
- Pattern management for intent, contact, and obfuscation detection
- Risk scoring configuration with customizable thresholds
- Performance tuning parameters
- A/B testing framework with statistical analysis

### 2. Admin Interface (`AdminInterface.ts`)

RESTful API interface for administrative operations:
- Configuration CRUD operations
- Pattern management endpoints
- A/B test management
- Configuration statistics and analytics

### 3. Monitoring System (`MonitoringService.ts`)

Real-time monitoring and metrics collection:
- **Performance Metrics**: Processing times, throughput, error rates
- **User Risk Analysis**: Track high-risk users and behavior patterns
- **System Health**: Monitor service availability and performance
- **Dashboard Data**: Real-time metrics for administrative dashboard

#### Monitored Metrics:
- Message processing times by tier (1, 2, 3)
- Block rates and false positive rates
- User risk scores and violation patterns
- System resource utilization
- Cache hit rates and database performance

### 4. Alerting System (`AlertingSystem.ts`)

Multi-channel alerting with intelligent filtering:
- **Alert Channels**: Email, Webhook, Slack, SMS support
- **Smart Filtering**: Route alerts based on severity and type
- **Retry Logic**: Automatic retry with exponential backoff
- **Alert Management**: Acknowledge and resolve alerts

#### Alert Types:
- High-risk user detection
- System performance degradation
- Pattern detection spikes
- False positive rate increases
- Service health issues

### 5. Dashboard Interface (`DashboardInterface.ts`)

Real-time dashboard API with Server-Sent Events:
- Live metrics streaming
- Alert management interface
- User risk analysis tools
- Performance monitoring charts
- Data export capabilities

## API Endpoints

### Configuration Management
```
GET    /admin/content-filter/configurations
POST   /admin/content-filter/configurations
PUT    /admin/content-filter/configurations/:id
POST   /admin/content-filter/configurations/:id/activate

POST   /admin/content-filter/patterns/:type
PUT    /admin/content-filter/patterns/:type/:id
DELETE /admin/content-filter/patterns/:type/:id

POST   /admin/content-filter/ab-tests
POST   /admin/content-filter/ab-tests/:name/end
GET    /admin/content-filter/ab-tests
```

### Monitoring and Alerts
```
GET    /admin/content-filter/monitoring/dashboard
GET    /admin/content-filter/monitoring/metrics/stream
GET    /admin/content-filter/monitoring/alerts
POST   /admin/content-filter/monitoring/alerts/:id/acknowledge
POST   /admin/content-filter/monitoring/alerts/:id/resolve

GET    /admin/content-filter/monitoring/users/high-risk
GET    /admin/content-filter/monitoring/users/:id/risk-analysis
GET    /admin/content-filter/monitoring/export
```

## Usage Examples

### Creating a New Configuration
```typescript
const config = {
  name: "Strict Filtering v2.0",
  version: "2.0.0",
  active: false,
  patterns: {
    intent: [...],
    contact: [...],
    obfuscation: [...]
  },
  riskScoring: {
    patternWeight: 0.7,
    mlWeight: 0.3,
    thresholds: {
      monitor: 15,
      warn: 35,
      block: 55,
      flag: 75
    }
  }
};

const response = await fetch('/admin/content-filter/configurations', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(config)
});
```

### Starting an A/B Test
```typescript
const abTest = {
  testName: "Strict vs Lenient Filtering",
  configAId: "current-config-id",
  configBId: "new-config-id", 
  trafficSplit: 50
};

await fetch('/admin/content-filter/ab-tests', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(abTest)
});
```

### Setting Up Real-time Monitoring
```javascript
const eventSource = new EventSource('/admin/content-filter/monitoring/metrics/stream');

eventSource.addEventListener('messageAnalyzed', (event) => {
  const data = JSON.parse(event.data);
  updateDashboard(data);
});

eventSource.addEventListener('alertCreated', (event) => {
  const alert = JSON.parse(event.data);
  showAlert(alert);
});
```

### Configuring Alert Channels
```typescript
const emailChannel = {
  id: 'critical-alerts-email',
  name: 'Critical Alerts Email',
  type: 'email',
  enabled: true,
  config: {
    recipients: ['admin@company.com', 'security@company.com'],
    subject: 'CRITICAL: Content Filter Alert - {{alertType}}',
    template: 'custom-email-template'
  },
  filters: [
    { field: 'severity', operator: 'in', value: ['HIGH', 'CRITICAL'] }
  ]
};

alertingSystem.addChannel(emailChannel);
```

## Security Considerations

- All admin endpoints require authentication and admin privileges
- Configuration changes are logged with user attribution
- Sensitive data is masked in logs and exports
- Rate limiting applied to prevent abuse
- Audit trail maintained for all administrative actions

## Performance Optimization

- Configuration caching with 24-hour expiry
- Asynchronous alert processing
- Batch metrics collection
- Database query optimization with proper indexing
- Real-time streaming with connection management

## Monitoring Best Practices

1. **Set Appropriate Thresholds**: Configure alert thresholds based on your traffic patterns
2. **Monitor Trends**: Look for gradual changes in metrics over time
3. **Regular Health Checks**: Automated monitoring of service health
4. **Capacity Planning**: Monitor resource usage for scaling decisions
5. **Alert Fatigue Prevention**: Use intelligent filtering to reduce noise

## Troubleshooting

### Common Issues

1. **High False Positive Rate**: Adjust pattern confidence scores or ML model thresholds
2. **Performance Degradation**: Check database indexes and cache hit rates
3. **Alert Spam**: Review alert filters and thresholds
4. **Configuration Not Applied**: Verify configuration activation and cache refresh

### Debug Tools

- Configuration validation endpoint
- Pattern testing interface
- Performance profiling tools
- Alert simulation capabilities
- Health check diagnostics

## Integration with Existing Systems

The administrative tools integrate seamlessly with:
- Existing authentication system
- Database infrastructure
- Logging and monitoring stack
- Notification systems (email, Slack, etc.)
- Analytics and reporting tools

## Future Enhancements

- Machine learning model management interface
- Advanced analytics and reporting
- Automated configuration optimization
- Integration with external security tools
- Multi-tenant configuration support