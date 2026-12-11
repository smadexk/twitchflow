import { detectPageType } from './pageType';
import { createLogger } from '@/logging/logger';

// Stage 1: only page detection. DOM adapters (bonus claim, drops inventory, balance) arrive in stage 3.
const log = createLogger('content');
log.debug('content script loaded', { page: detectPageType(location.pathname) });
