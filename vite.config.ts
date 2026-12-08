import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { handleChatRequest } from './api/chat.ts';

type NextFn = (err?: unknown) => void;
type MiddlewareRegistrar = {
  middlewares: {
    use: (handler: (req: IncomingMessage, res: ServerResponse, next: NextFn) => void) => void;
  };
};

function attachChatMiddleware(
  target: MiddlewareRegistrar,
  resolveConfig: () => { apiKey: string; allowedOrigins: string },
) {
  target.middlewares.use(async (req, res, next) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname !== '/api/chat') {
      next();
      return;
    }

    const { apiKey, allowedOrigins } = resolveConfig();
    await handleChatRequest(req, res, { apiKey, allowedOrigins });
  });
}

function novaChatProxyPlugin(mode: string): Plugin {
  const resolveConfig = () => {
    const env = loadEnv(mode, process.cwd(), '');
    return {
      apiKey: (env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim(),
      allowedOrigins: (env.ALLOWED_ORIGINS || process.env.ALLOWED_ORIGINS || '').trim(),
    };
  };

  return {
    name: 'nova-chat-proxy',
    configureServer(server) {
      attachChatMiddleware(server, resolveConfig);
    },
    configurePreviewServer(server) {
      attachChatMiddleware(server, resolveConfig);
    },
  };
}

export default defineConfig(({ mode }) => {
  return {
    base: './',
    plugins: [react(), tailwindcss(), novaChatProxyPlugin(mode)],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
  };
});
