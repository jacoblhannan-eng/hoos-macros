import { defineManifest } from '@crxjs/vite-plugin';
import pkg from './package.json';

export default defineManifest({
  manifest_version: 3,
  name: 'Proofmark – Writing Assistant',
  short_name: 'Proofmark',
  version: pkg.version,
  description: 'Checks the text boxes on a page as soon as it loads: correctness, clarity, engagement, tone and consistency. Hover to preview a fix, click to apply.',
  // Phase 3 adds "offscreen" for the WebAssembly engine.
  permissions: ['storage', 'activeTab'],
  background: { service_worker: 'src/background/index.ts', type: 'module' },
  content_scripts: [
    {
      // Needed to check fields on every page as it loads. Sensitive fields and domains are skipped in code.
      matches: ['http://*/*', 'https://*/*'],
      js: ['src/content/index.ts'],
      run_at: 'document_idle',
      all_frames: true,
      match_about_blank: true
    }
  ],
  action: {
    default_popup: 'src/popup/index.html',
    default_title: 'Proofmark',
    default_icon: { 16: 'icons/icon16.png', 32: 'icons/icon32.png', 48: 'icons/icon48.png' }
  },
  options_page: 'src/options/index.html',
  icons: { 16: 'icons/icon16.png', 32: 'icons/icon32.png', 48: 'icons/icon48.png', 128: 'icons/icon128.png' }
});
