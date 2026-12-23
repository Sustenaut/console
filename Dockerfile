# console.sustenaut.eu: built here, so the image holds the server as one bundled file
# (dist/server.mjs), the page with its script, style and fonts, and nothing else: no node_modules,
# no secret. The instance's sites come from its environment at run time (k8s/app.yaml).
FROM docker.io/library/node:22-slim AS build
WORKDIR /src
COPY package.json package-lock.json ./
COPY packages/ packages/
RUN npm ci --ignore-scripts
COPY scripts/build.mjs scripts/
COPY server/ server/
COPY app/ app/
RUN npm run build

FROM docker.io/library/node:22-slim
ENV NODE_ENV=production PORT=8080
WORKDIR /app
COPY --from=build /src/dist/ ./
USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
