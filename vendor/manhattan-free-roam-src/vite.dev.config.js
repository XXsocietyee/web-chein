// dev only (the sandbox blocks file-system events, so poll): vite --config vite.dev.config.js
export default { server: { watch: { usePolling: true, interval: 300 } }, optimizeDeps: { force: true } }
