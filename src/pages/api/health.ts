import type { APIRoute } from 'astro';
import { handleHealth } from '../../server/api/health';
import { getDb } from '../../server/db/client';

export const GET: APIRoute = ({ locals }) => handleHealth(getDb(), locals.requestId);
