import { Router } from 'express';
import healthRouterDefault from '../health';

describe('Health Check Route', () => {
  let healthRouter: Router;

  beforeAll(() => {
    healthRouter = healthRouterDefault;
  });

  it('should export a router', () => {
    expect(healthRouter).toBeDefined();
    // Router is a function in Express
    expect(typeof healthRouter).toBe('function');
  });

  it('should have the health route registered', () => {
    // Check that the router has the health route
    const stack = healthRouter.stack;
    expect(stack).toBeDefined();
    expect(Array.isArray(stack)).toBe(true);
    expect(stack.length).toBeGreaterThan(0);
    
    // Find the health route
    const healthRoute = stack.find((layer: any) => {
      return layer.route && layer.route.path === '/health';
    });
    
    expect(healthRoute).toBeDefined();
  });

  it('should have GET method for health endpoint', () => {
    const stack = healthRouter.stack;
    const healthRoute = stack.find((layer: any) => {
      return layer.route && layer.route.path === '/health';
    });
    
    expect(healthRoute).toBeDefined();
    if (healthRoute && healthRoute.route) {
      const methods = (healthRoute.route as any).methods;
      expect(methods.get).toBe(true);
    }
  });

  it('should have proper route structure', () => {
    const stack = healthRouter.stack;
    const healthRoute = stack.find((layer: any) => {
      return layer.route && layer.route.path === '/health';
    });
    
    expect(healthRoute).toBeDefined();
    if (healthRoute && healthRoute.route) {
      const routeStack = (healthRoute.route as any).stack;
      expect(routeStack).toBeDefined();
      expect(Array.isArray(routeStack)).toBe(true);
      expect(routeStack.length).toBeGreaterThan(0);
    }
  });

  it('should have a handler function', () => {
    const stack = healthRouter.stack;
    const healthRoute = stack.find((layer: any) => {
      return layer.route && layer.route.path === '/health';
    });
    
    expect(healthRoute).toBeDefined();
    if (healthRoute && healthRoute.route) {
      const routeStack = (healthRoute.route as any).stack;
      const handler = routeStack[0].handle;
      expect(handler).toBeDefined();
      expect(typeof handler).toBe('function');
    }
  });
});
