/** Entry point for the sysadmin-toolkit page. Each tool starts on its own, so one failing can't take the rest down. */
import { initCopy, initExamples } from './dom.js';
import { initPage } from './page.js';
import { initSubnet } from './tools/subnet.js';
import { initHttp } from './tools/http.js';
import { initChmod } from './tools/chmod.js';
import { initBytes } from './tools/bytes.js';
import { initCron } from './tools/cron.js';
import { initEpoch } from './tools/epoch.js';
import { initEncode } from './tools/encode.js';
import { initHash } from './tools/hash.js';
import { initPassword } from './tools/password.js';
import { initUuid } from './tools/uuid.js';

document.documentElement.classList.add('js');

const start = (name: string, fn: () => void): void => {
  try {
    fn();
  } catch (e) {
    console.error(`[${name}]`, e);
  }
};

start('page', initPage);
start('copy', initCopy);
start('examples', initExamples);
for (const [name, fn] of Object.entries({
  subnet: initSubnet, http: initHttp, chmod: initChmod, bytes: initBytes, cron: initCron,
  epoch: initEpoch, encode: initEncode, hash: initHash, password: initPassword, uuid: initUuid,
})) start(name, fn);
