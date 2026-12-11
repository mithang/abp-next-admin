import path from "node:path";

import { vanillaExtractPlugin } from "@vanilla-extract/vite-plugin";
import react from "@vitejs/plugin-react";
import { visualizer } from "rollup-plugin-visualizer";
import { defineConfig, loadEnv } from "vite";
import { createSvgIconsPlugin } from "vite-plugin-svg-icons";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), "");
	const base = env.VITE_APP_BASE_PATH || "/";
	const isProduction = mode === "production";
	const proxyTarget = env.VITE_PROXY_API || "http://localhost:30001";

	return {
		base,
		resolve: { tsconfigPaths: true },
		plugins: [
			react(),
			vanillaExtractPlugin({
				identifiers: ({ debugId }) => `${debugId}`,
			}),
			createSvgIconsPlugin({
				iconDirs: [path.resolve(process.cwd(), "src/assets/icons")],
				symbolId: "icon-[dir]-[name]",
			}),
			isProduction &&
				visualizer({
					open: false,
					gzipSize: true,
					brotliSize: true,
				}),
		],
		server: {
			open: false,
			host: true,
			port: 3100,
			proxy: {
				"/.well-known": {
					changeOrigin: true,
					target: proxyTarget,
					ws: true,
				},
				"/api": {
					changeOrigin: true,
					target: proxyTarget,
					ws: true,
				},
				"/connect": {
					changeOrigin: true,
					target: proxyTarget,
					ws: true,
				},
				"/signalr-hubs": {
					changeOrigin: true,
					target: proxyTarget,
					ws: true,
				},
			},
		},
		optimizeDeps: {
			include: ["react", "react-dom", "react-router", "antd"],
		},
		esbuild: {
			drop: isProduction ? ["console", "debugger"] : [],
		},
		build: {
			target: "esnext",
			minify: "esbuild",
			sourcemap: false,
			cssCodeSplit: true,
			chunkSizeWarningLimit: 1000, // Tăng ngưỡng cảnh báo lên 1000 KB

			rollupOptions: {
				output: {
					manualChunks(id: string) {
						if (!id.includes("node_modules")) return undefined;
						if (/node_modules\/(react|react-dom|react-router)\//.test(id)) return "vendor-react";
						if (/node_modules\/(antd|@ant-design)\//.test(id)) return "vendor-antd";
						if (/node_modules\/(apexcharts|react-apexcharts)\//.test(id)) return "vendor-charts";
						if (/node_modules\/(axios|dayjs|i18next|zustand)\//.test(id)) return "vendor-utils";
						if (/node_modules\/(framer-motion|styled-components|@iconify)\//.test(id)) return "vendor-ui";
						return undefined;
					},
				},
			},
		},
	};
});
