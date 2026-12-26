// Every /api request goes to the Hono app in apps/api, inside this Worker.
import { createApi } from '@energy-panel/api';
const api = createApi();
export const fallback = ({ request, platform }) => api.fetch(request, platform?.env, platform?.ctx);
