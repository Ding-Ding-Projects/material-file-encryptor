// Runs the type generator off the page's main thread. The engine is the application's own, bundled with the website;
// nothing is fetched and nothing leaves the browser.
import {createQuicktypeService} from '../../../src/features/quicktype/service.js';

const service = createQuicktypeService();
self.addEventListener('message', async event => {
  const {id, action, payload} = event.data || {};
  try { self.postMessage({id, ok: true, value: await service.dispatch(action, payload)}); }
  catch (error) { self.postMessage({id, ok: false, message: String(error?.message || error)}); }
});
