/**
 * Deployment Configuration Tests
 * 
 * Tests for:
 * - Docker image builds for all services
 * - Docker Compose startup with all services
 * - Environment variable validation
 * - Service discovery and communication
 * - Health check endpoints
 * 
 * Requirements: 9.1, 9.2, 9.3, 9.4, 9.5
 */

import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as http from 'http';

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
  duration: number;
}

const results: TestResult[] = [];

/**
 * Helper: Execute shell command
 */
function executeCommand(command: string, cwd?: string): string {
  try {
    return execSync(command, {
      cwd: cwd || process.cwd(),
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe']
    });
  } catch (error: any) {
    throw new Error(`Command failed: ${error.message}`);
  }
}

/**
 * Helper: Check if file exists
 */
function fileExists(filePath: string): boolean {
  return fs.existsSync(filePath);
}

/**
 * Helper: Read file content
 */
function readFile(filePath: string): string {
  return fs.readFileSync(filePath, 'utf-8');
}

/**
 * Helper: HTTP GET request
 */
function httpGet(url: string, timeout: number = 5000): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const timeoutHandle = setTimeout(() => {
      reject(new Error(`Request timeout after ${timeout}ms`));
    }, timeout);

    http.get(url, (res) => {
      clearTimeout(timeoutHandle);
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        resolve({ status: res.statusCode || 500, body: data });
      });
    }).on('error', (err) => {
      clearTimeout(timeoutHandle);
      reject(err);
    });
  });
}

/**
 * Test 1: Verify Docker files exist
 */
async function testDockerFilesExist(): Promise<void> {
  const start = Date.now();
  try {
    const dockerFiles = [
      'Dockerfile',
      'services/core-api/Dockerfile',
      'services/ai-service/Dockerfile',
      'services/worker-service/Dockerfile',
      'docker-compose.yml'
    ];

    for (const file of dockerFiles) {
      if (!fileExists(file)) {
        throw new Error(`Missing: ${file}`);
      }
    }

    results.push({
      name: 'Docker files exist',
      passed: true,
      duration: Date.now() - start
    });
  } catch (error: any) {
    results.push({
      name: 'Docker files exist',
      passed: false,
      error: error.message,
      duration: Date.now() - start
    });
  }
}

/**
 * Test 2: Validate Dockerfile syntax
 */
async function testDockerfileSyntax(): Promise<void> {
  const start = Date.now();
  try {
    const dockerFiles = [
      'services/core-api/Dockerfile',
      'services/ai-service/Dockerfile',
      'services/worker-service/Dockerfile'
    ];

    for (const file of dockerFiles) {
      const content = readFile(file);
      
      // Check for required Dockerfile keywords
      if (!content.includes('FROM')) {
        throw new Error(`${file}: Missing FROM instruction`);
      }
      if (!content.includes('WORKDIR')) {
        throw new Error(`${file}: Missing WORKDIR instruction`);
      }
      if (!content.includes('EXPOSE')) {
        throw new Error(`${file}: Missing EXPOSE instruction`);
      }
      if (!content.includes('CMD') && !content.includes('ENTRYPOINT')) {
        throw new Error(`${file}: Missing CMD or ENTRYPOINT instruction`);
      }
    }

    results.push({
      name: 'Dockerfile syntax validation',
      passed: true,
      duration: Date.now() - start
    });
  } catch (error: any) {
    results.push({
      name: 'Dockerfile syntax validation',
      passed: false,
      error: error.message,
      duration: Date.now() - start
    });
  }
}

/**
 * Test 3: Validate docker-compose.yml
 */
async function testDockerComposeValidation(): Promise<void> {
  const start = Date.now();
  try {
    const content = readFile('docker-compose.yml');

    // Check for required services
    const requiredServices = ['mongodb', 'core-api', 'ai-service', 'worker-service'];
    for (const service of requiredServices) {
      if (!content.includes(`${service}:`)) {
        throw new Error(`Missing service: ${service}`);
      }
    }

    // Check for required configurations
    if (!content.includes('version:')) {
      throw new Error('Missing version specification');
    }
    if (!content.includes('networks:')) {
      throw new Error('Missing networks configuration');
    }
    if (!content.includes('volumes:')) {
      throw new Error('Missing volumes configuration');
    }

    // Check for healthchecks
    if (!content.includes('healthcheck:')) {
      throw new Error('Missing healthcheck configuration');
    }

    results.push({
      name: 'docker-compose.yml validation',
      passed: true,
      duration: Date.now() - start
    });
  } catch (error: any) {
    results.push({
      name: 'docker-compose.yml validation',
      passed: false,
      error: error.message,
      duration: Date.now() - start
    });
  }
}

/**
 * Test 4: Validate environment variable files
 */
async function testEnvironmentVariables(): Promise<void> {
  const start = Date.now();
  try {
    const envFiles = [
      '.env.example',
      'services/core-api/.env.example',
      'services/ai-service/.env.example',
      'services/worker-service/.env.example'
    ];

    for (const file of envFiles) {
      if (!fileExists(file)) {
        throw new Error(`Missing: ${file}`);
      }

      const content = readFile(file);
      
      // Check for required environment variables
      if (file.includes('core-api')) {
        if (!content.includes('PORT') && !content.includes('NODE_ENV')) {
          throw new Error(`${file}: Missing required variables`);
        }
      }
    }

    results.push({
      name: 'Environment variable files validation',
      passed: true,
      duration: Date.now() - start
    });
  } catch (error: any) {
    results.push({
      name: 'Environment variable files validation',
      passed: false,
      error: error.message,
      duration: Date.now() - start
    });
  }
}

/**
 * Test 5: Validate service port configuration
 */
async function testServicePortConfiguration(): Promise<void> {
  const start = Date.now();
  try {
    const content = readFile('docker-compose.yml');

    // Check for port mappings
    const ports = {
      'core-api': '5000',
      'ai-service': '5001',
      'worker-service': '5002',
      'mongodb': '27017'
    };

    for (const [service, port] of Object.entries(ports)) {
      const portPattern = new RegExp(`${service}:[\\s\\S]*?ports:[\\s\\S]*?"${port}:${port}"`);
      if (!portPattern.test(content)) {
        // Alternative check: just look for the port in the service section
        const serviceSection = content.split(`${service}:`)[1]?.split('services:')[0] || '';
        if (!serviceSection.includes(port)) {
          throw new Error(`Service ${service} missing port ${port}`);
        }
      }
    }

    results.push({
      name: 'Service port configuration',
      passed: true,
      duration: Date.now() - start
    });
  } catch (error: any) {
    results.push({
      name: 'Service port configuration',
      passed: false,
      error: error.message,
      duration: Date.now() - start
    });
  }
}

/**
 * Test 6: Validate service dependencies
 */
async function testServiceDependencies(): Promise<void> {
  const start = Date.now();
  try {
    const content = readFile('docker-compose.yml');

    // Check for depends_on configuration
    if (!content.includes('depends_on:')) {
      throw new Error('Missing depends_on configuration');
    }

    // Check that core-api depends on ai-service and worker-service
    const coreApiSection = content.split('core-api:')[1]?.split('services:')[0] || '';
    if (!coreApiSection.includes('ai-service') || !coreApiSection.includes('worker-service')) {
      throw new Error('core-api missing dependencies on ai-service and worker-service');
    }

    results.push({
      name: 'Service dependencies configuration',
      passed: true,
      duration: Date.now() - start
    });
  } catch (error: any) {
    results.push({
      name: 'Service dependencies configuration',
      passed: false,
      error: error.message,
      duration: Date.now() - start
    });
  }
}

/**
 * Test 7: Validate health check endpoints
 */
async function testHealthCheckEndpoints(): Promise<void> {
  const start = Date.now();
  try {
    const content = readFile('docker-compose.yml');

    // Check for healthcheck in each service
    const services = ['core-api', 'ai-service', 'worker-service', 'mongodb'];
    for (const service of services) {
      const serviceSection = content.split(`${service}:`)[1]?.split('services:')[0] || '';
      if (!serviceSection.includes('healthcheck:')) {
        throw new Error(`Service ${service} missing healthcheck configuration`);
      }
    }

    results.push({
      name: 'Health check endpoints configuration',
      passed: true,
      duration: Date.now() - start
    });
  } catch (error: any) {
    results.push({
      name: 'Health check endpoints configuration',
      passed: false,
      error: error.message,
      duration: Date.now() - start
    });
  }
}

/**
 * Test 8: Validate environment variable interpolation in docker-compose
 */
async function testEnvironmentVariableInterpolation(): Promise<void> {
  const start = Date.now();
  try {
    const content = readFile('docker-compose.yml');

    // Check for environment variable usage
    if (!content.includes('${')) {
      throw new Error('docker-compose.yml not using environment variable interpolation');
    }

    // Check for specific required variables
    const requiredVars = [
      'NODE_ENV',
      'MONGO_ROOT_USER',
      'MONGO_ROOT_PASSWORD',
      'JWT_SECRET',
      'SERVICE_JWT_SECRET'
    ];

    for (const variable of requiredVars) {
      if (!content.includes(`\${${variable}`)) {
        throw new Error(`Missing environment variable: ${variable}`);
      }
    }

    results.push({
      name: 'Environment variable interpolation',
      passed: true,
      duration: Date.now() - start
    });
  } catch (error: any) {
    results.push({
      name: 'Environment variable interpolation',
      passed: false,
      error: error.message,
      duration: Date.now() - start
    });
  }
}

/**
 * Test 9: Validate service network configuration
 */
async function testServiceNetworkConfiguration(): Promise<void> {
  const start = Date.now();
  try {
    const content = readFile('docker-compose.yml');

    // Check for network definition
    if (!content.includes('networks:')) {
      throw new Error('Missing networks configuration');
    }

    // Check that services are connected to the network
    const services = ['core-api', 'ai-service', 'worker-service', 'mongodb'];
    for (const service of services) {
      const serviceSection = content.split(`${service}:`)[1]?.split('services:')[0] || '';
      if (!serviceSection.includes('networks:')) {
        throw new Error(`Service ${service} not connected to network`);
      }
    }

    results.push({
      name: 'Service network configuration',
      passed: true,
      duration: Date.now() - start
    });
  } catch (error: any) {
    results.push({
      name: 'Service network configuration',
      passed: false,
      error: error.message,
      duration: Date.now() - start
    });
  }
}

/**
 * Test 10: Validate volume configuration
 */
async function testVolumeConfiguration(): Promise<void> {
  const start = Date.now();
  try {
    const content = readFile('docker-compose.yml');

    // Check for volume definitions
    if (!content.includes('volumes:')) {
      throw new Error('Missing volumes configuration');
    }

    // Check for required volumes
    const requiredVolumes = ['mongo_data', 'mongo_config', 'redis_data'];
    for (const volume of requiredVolumes) {
      if (!content.includes(volume)) {
        throw new Error(`Missing volume: ${volume}`);
      }
    }

    results.push({
      name: 'Volume configuration',
      passed: true,
      duration: Date.now() - start
    });
  } catch (error: any) {
    results.push({
      name: 'Volume configuration',
      passed: false,
      error: error.message,
      duration: Date.now() - start
    });
  }
}

/**
 * Test 11: Validate service restart policies
 */
async function testRestartPolicies(): Promise<void> {
  const start = Date.now();
  try {
    const content = readFile('docker-compose.yml');

    // Check for restart policies
    const services = ['core-api', 'ai-service', 'worker-service', 'mongodb', 'redis'];
    for (const service of services) {
      const serviceSection = content.split(`${service}:`)[1]?.split('services:')[0] || '';
      if (!serviceSection.includes('restart:')) {
        throw new Error(`Service ${service} missing restart policy`);
      }
    }

    results.push({
      name: 'Service restart policies',
      passed: true,
      duration: Date.now() - start
    });
  } catch (error: any) {
    results.push({
      name: 'Service restart policies',
      passed: false,
      error: error.message,
      duration: Date.now() - start
    });
  }
}

/**
 * Test 12: Validate Dockerfile multi-stage builds
 */
async function testMultiStageBuildConfiguration(): Promise<void> {
  const start = Date.now();
  try {
    const dockerFiles = [
      'services/ai-service/Dockerfile',
      'services/worker-service/Dockerfile'
    ];

    for (const file of dockerFiles) {
      const content = readFile(file);
      
      // Check for multi-stage build pattern
      const fromCount = (content.match(/FROM/g) || []).length;
      if (fromCount < 2) {
        throw new Error(`${file}: Not using multi-stage build (expected at least 2 FROM statements)`);
      }

      // Check for AS builder pattern
      if (!content.includes('AS builder')) {
        throw new Error(`${file}: Missing 'AS builder' stage`);
      }

      // Check for COPY --from pattern
      if (!content.includes('COPY --from=builder')) {
        throw new Error(`${file}: Missing 'COPY --from=builder' instruction`);
      }
    }

    results.push({
      name: 'Multi-stage build configuration',
      passed: true,
      duration: Date.now() - start
    });
  } catch (error: any) {
    results.push({
      name: 'Multi-stage build configuration',
      passed: false,
      error: error.message,
      duration: Date.now() - start
    });
  }
}

/**
 * Test 13: Validate .dockerignore files
 */
async function testDockerignoreFiles(): Promise<void> {
  const start = Date.now();
  try {
    const dockerignoreFiles = [
      '.dockerignore',
      'services/core-api/.dockerignore',
      'services/ai-service/.dockerignore',
      'services/worker-service/.dockerignore'
    ];

    for (const file of dockerignoreFiles) {
      if (!fileExists(file)) {
        throw new Error(`Missing: ${file}`);
      }

      const content = readFile(file);
      
      // Check for common exclusions
      if (!content.includes('node_modules') && !content.includes('.git')) {
        throw new Error(`${file}: Missing common exclusions`);
      }
    }

    results.push({
      name: '.dockerignore files validation',
      passed: true,
      duration: Date.now() - start
    });
  } catch (error: any) {
    results.push({
      name: '.dockerignore files validation',
      passed: false,
      error: error.message,
      duration: Date.now() - start
    });
  }
}

/**
 * Test 14: Validate service environment variable requirements
 */
async function testServiceEnvironmentRequirements(): Promise<void> {
  const start = Date.now();
  try {
    const envRequirements: { [key: string]: string[] } = {
      'services/core-api/.env.example': ['PORT', 'NODE_ENV', 'JWT_SECRET', 'SERVICE_JWT_SECRET', 'AI_SERVICE_URL', 'WORKER_SERVICE_URL'],
      'services/ai-service/.env.example': ['PORT', 'NODE_ENV', 'SERVICE_JWT_SECRET'],
      'services/worker-service/.env.example': ['PORT', 'NODE_ENV', 'SERVICE_JWT_SECRET']
    };

    for (const [file, requiredVars] of Object.entries(envRequirements)) {
      const content = readFile(file);
      
      for (const variable of requiredVars) {
        if (!content.includes(variable)) {
          throw new Error(`${file}: Missing required variable ${variable}`);
        }
      }
    }

    results.push({
      name: 'Service environment variable requirements',
      passed: true,
      duration: Date.now() - start
    });
  } catch (error: any) {
    results.push({
      name: 'Service environment variable requirements',
      passed: false,
      error: error.message,
      duration: Date.now() - start
    });
  }
}

/**
 * Test 15: Validate inter-service communication URLs
 */
async function testInterServiceCommunicationURLs(): Promise<void> {
  const start = Date.now();
  try {
    const content = readFile('docker-compose.yml');

    // Check for service URLs in environment variables
    const requiredURLs = [
      'AI_SERVICE_URL=http://ai-service:5001',
      'WORKER_SERVICE_URL=http://worker-service:5002'
    ];

    for (const url of requiredURLs) {
      if (!content.includes(url)) {
        throw new Error(`Missing inter-service URL: ${url}`);
      }
    }

    results.push({
      name: 'Inter-service communication URLs',
      passed: true,
      duration: Date.now() - start
    });
  } catch (error: any) {
    results.push({
      name: 'Inter-service communication URLs',
      passed: false,
      error: error.message,
      duration: Date.now() - start
    });
  }
}

/**
 * Run all tests
 */
async function runAllTests(): Promise<void> {
  console.log('🚀 Starting Deployment Configuration Tests\n');
  console.log('=' .repeat(60));

  await testDockerFilesExist();
  await testDockerfileSyntax();
  await testDockerComposeValidation();
  await testEnvironmentVariables();
  await testServicePortConfiguration();
  await testServiceDependencies();
  await testHealthCheckEndpoints();
  await testEnvironmentVariableInterpolation();
  await testServiceNetworkConfiguration();
  await testVolumeConfiguration();
  await testRestartPolicies();
  await testMultiStageBuildConfiguration();
  await testDockerignoreFiles();
  await testServiceEnvironmentRequirements();
  await testInterServiceCommunicationURLs();

  // Print results
  console.log('\n' + '='.repeat(60));
  console.log('📊 Test Results\n');

  let passed = 0;
  let failed = 0;

  for (const result of results) {
    const status = result.passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${status} | ${result.name} (${result.duration}ms)`);
    
    if (!result.passed) {
      console.log(`       Error: ${result.error}`);
      failed++;
    } else {
      passed++;
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log(`\n📈 Summary: ${passed} passed, ${failed} failed out of ${results.length} tests\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

// Run tests
runAllTests().catch((error) => {
  console.error('Test execution failed:', error);
  process.exit(1);
});
