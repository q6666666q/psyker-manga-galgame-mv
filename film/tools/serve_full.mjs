// Adapt the template's mount for this nested film and its sibling assets.
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve as serveRoot, pageURL as urlFor } from '../../template/core/render/serve.mjs';

export const PROJECT = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
export const serve = (_root, port) => serveRoot(PROJECT, port);
export const pageURL = (_root, port, dir) => urlFor(PROJECT, port, dir);

const templatePage = new URL('../../template/core/render/page.mjs', import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === './serve.mjs' && context.parentURL === templatePage) {
      return { url: import.meta.url, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
