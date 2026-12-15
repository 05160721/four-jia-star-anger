// Shared paths for the optional CDP regression tests.
// Launch Chrome with --remote-debugging-port=9226 before running a cdp_* script.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..');
export const TEST_OUT_DIR = HERE;
export const CDP_PORT = Number(process.env.CDP_PORT) || 9226;
export const FILE_URL = process.env.SIM_FILE_URL
  || pathToFileURL(path.join(ROOT, '卫戍协议规程_ban位模拟器.html')).href;
export const DATA_JSON_PATH = path.join(ROOT, '卫戍协议规程_全干员盟约.json');
