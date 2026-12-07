# LifeOS — single-service image (Express serves client/dist + /api)
FROM node:22-alpine AS build
WORKDIR /app

# Install and build the client first (dev deps needed for Vite).
COPY client/package*.json client/
RUN npm --prefix client ci || npm --prefix client install
COPY client/ client/
RUN npm --prefix client run build

# Install server production deps only.
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY server/package*.json server/
RUN npm --prefix server ci --omit=dev || npm --prefix server install --omit=dev
COPY server/ server/
COPY --from=build /app/client/dist client/dist

# uploads must survive restarts when a volume is attached here.
RUN mkdir -p server/uploads
EXPOSE 4000
CMD ["node", "server/src/server.js"]
