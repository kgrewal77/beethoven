# Build the site, then run it with a slim Node server on Cloud Run.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Feature flags on for everyone (src/helpers/flags.ts), e.g. "my-flag,-other".
ARG VITE_FLAGS=""
ENV VITE_FLAGS=$VITE_FLAGS
RUN npm run build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server ./server
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8080
CMD ["node", "server/index.ts"]
