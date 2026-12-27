import { Router } from 'express';
import contentFilterAdminRoutes from './contentFilterAdmin';
import contentFilterMonitoringRoutes from './contentFilterMonitoring';

const router = Router();

// Content filter administration routes
router.use('/content-filter', contentFilterAdminRoutes);

// Content filter monitoring routes  
router.use('/content-filter/monitoring', contentFilterMonitoringRoutes);

export default router;