process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/worker-service-test';
process.env.SERVICE_JWT_SECRET ||= 'worker-test-service-secret-32-characters';
process.env.NODE_ENV ||= 'test';
process.env.PORT ||= '5002';
