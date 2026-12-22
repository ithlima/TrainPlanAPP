import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();

describe('Configuração Web/PWA e Cloudflare Pages', () => {
  it('possui manifest.json válido com nome, standalone e ícones existentes', () => {
    const manifestPath = join(ROOT, 'public', 'manifest.json');
    expect(existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      name: string;
      short_name: string;
      display: string;
      icons: readonly { src: string; sizes: string; purpose?: string }[];
    };

    expect(manifest.name).toBe('AcadMarjor');
    expect(manifest.short_name).toBe('AcadMarjor');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);

    for (const icon of manifest.icons) {
      const relative = icon.src.replace(/^\//, '');
      expect(existsSync(join(ROOT, 'public', relative))).toBe(true);
    }
    expect(existsSync(join(ROOT, 'public', 'apple-touch-icon.png'))).toBe(true);
  });

  it('possui cabeçalhos COOP/COEP/CORP e Content-Type WASM para Cloudflare Pages', () => {
    const headers = readFileSync(join(ROOT, 'public', '_headers'), 'utf8');
    expect(headers).toContain('Cross-Origin-Opener-Policy: same-origin');
    expect(headers).toContain('Cross-Origin-Embedder-Policy: require-corp');
    expect(headers).toContain('Cross-Origin-Resource-Policy: same-origin');
    expect(headers).toContain('Content-Type: application/wasm');

    expect(existsSync(join(ROOT, 'public', '_redirects'))).toBe(false);

    const wranglerRaw = readFileSync(join(ROOT, 'wrangler.jsonc'), 'utf8').replace(
      /,(\s*[}\]])/g,
      '$1',
    );
    const wrangler = JSON.parse(wranglerRaw) as {
      assets: { directory: string; not_found_handling: string };
    };
    expect(wrangler.assets.directory).toBe('dist');
    expect(wrangler.assets.not_found_handling).toBe('single-page-application');
  });

  it('configura Service Worker offline-first (WASM + fontes) e Metro com extensão wasm', () => {
    const sw = readFileSync(join(ROOT, 'public', 'sw.js'), 'utf8');
    expect(sw).toContain('acadmarjor-pwa-v1.1.0');
    expect(sw).toContain("pathname.endsWith('.wasm')");
    expect(sw).toContain("pathname.endsWith('.ttf')");
    expect(sw).toContain("caches.match('/index.html')");
    expect(sw).toContain("if (url.pathname === '/sw.js')");

    const metro = readFileSync(join(ROOT, 'metro.config.js'), 'utf8');
    expect(metro).toContain("'wasm'");
    expect(metro).toContain('Cross-Origin-Embedder-Policy');
    expect(metro).toContain('Cross-Origin-Opener-Policy');
  });
});
