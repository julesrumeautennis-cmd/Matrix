import { publicLab } from './lab';
declare const MATRIX_WORKER_SOURCE: string;
declare const MATRIX_MODEL_SETUP: string;
export default {
  fetch: (request: Request) => publicLab(request, MATRIX_WORKER_SOURCE, MATRIX_MODEL_SETUP),
};
