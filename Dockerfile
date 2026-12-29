# Headless lobby server that also serves the browser version. Build for both CPUs:
#   docker buildx build --platform linux/amd64,linux/arm64 -t rubble-republic .
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
COPY --from=build /app/dist/server ./server
COPY --from=build /app/dist/web ./web
# A checkout with a restrictive umask may give the copied assets mode 0600.
RUN chmod -R a+rX ./web
USER node
ENV RR_PORT=7777 NODE_ENV=production
EXPOSE 7777
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- "http://127.0.0.1:${RR_PORT}/healthz" || exit 1
CMD ["node", "server/server.mjs"]
