import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv, type PluginOption } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';
import path from 'path';

export default defineConfig(async ({ isSsrBuild, command, mode }) => {
  // Local dev only: put .env and .env.local into process.env for server code
  // (Vite itself only exposes VITE_* to import.meta.env). Values already set
  // in the shell win. Vercel builds get their env from the project settings.
  if (command === 'serve') {
    const fileEnv = loadEnv(mode, __dirname, '');
    for (const [key, value] of Object.entries(fileEnv)) {
      process.env[key] ??= value;
    }
  }

  const plugins: PluginOption[] = [
    tailwindcss(),
    reactRouter(),
    tsconfigPaths(),
  ];

  if (process.env.ANALYZE === 'true' && !isSsrBuild) {
    const { visualizer } = await import('rollup-plugin-visualizer');
    plugins.push(
      visualizer({
        filename: 'build/client/stats.html',
        gzipSize: true,
        open: false,
      }),
    );
  }

  return {
    server: {
      fs: {
        // When running from a git worktree the node_modules live in the repo
        // root (one level up). Allow Vite to serve from there too.
        allow: [__dirname, path.resolve(__dirname, '../../')],
      },
    },
    build: {
      // Never mark Node builtins external on the client: deps that transitively
      // import `path` (e.g. postcss) would emit bare imports the browser cannot resolve.
      rollupOptions: {},
    },
    resolve: {
      alias: {
        '~': path.resolve(__dirname, './app'),
      },
      extensions: ['.js', '.jsx', '.ts', '.tsx'],
    },
    ssr: {
      // Bundle router packages so Vercel serverless handlers do not rely on
      // traced node_modules paths (pnpm + external imports often miss dist/index.js).
      noExternal:
        command === 'build' ? ['fs', 'path', 'url', 'react-router'] : undefined,
    },
    plugins,
    // Lets the group share image import resvg's wasm with `?inline`, so it ships
    // inside the server bundle instead of relying on Vercel's file tracing.
    assetsInclude: ['**/*.wasm'],
    optimizeDeps: {
      exclude: ['ioredis'],
    },
  };
});
