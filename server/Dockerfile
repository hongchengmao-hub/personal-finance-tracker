# Container image for the API.
#
# Two stages: the first installs everything and compiles TypeScript; the second starts
# from a clean Node image and copies in only what the API needs to run. The final image
# has no TypeScript compiler, test tools or source files, so it is smaller and has less
# that could be attacked.

# ---- Base: Node plus OpenSSL ----
# Prisma's migration engine needs OpenSSL (also for encrypted database connections), and
# the slim image leaves it out. Both stages start from here, so the engine Prisma
# downloads while building matches the one that runs. Removing apt's package lists
# afterwards keeps the image small.
FROM node:22-slim AS base
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# ---- Stage 1: build ----
FROM base AS build
WORKDIR /app

# Copy the package files first: Docker caches this layer, so `npm ci` only runs again
# when dependencies change, not on every code change.
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
# Prisma 7 reads DATABASE_URL from its config even to generate the client. It doesn't
# connect, so a placeholder is enough here; the real URL is given when the container runs.
ENV DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
# `npm ci` installs exactly what package-lock.json lists, then runs `prisma generate`.
RUN npm ci

COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

# Keep only production dependencies (the Prisma CLI is one: it runs the migrations).
RUN npm prune --omit=dev

# ---- Stage 2: run ----
FROM base
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma.config.ts ./
# The certificate authorities for Amazon RDS. AWS's Postgres only accepts encrypted
# connections, and the API checks the database's certificate against these, so nobody
# can pretend to be the database.
ADD --chmod=644 https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /app/certs/rds-global-bundle.pem
# ADD creates the folder readable by root only; the API runs as "node" and must read it.
RUN chmod 755 /app/certs

# Run as the unprivileged "node" user that the image provides, not as root.
USER node
EXPOSE 4000

# Start the API. Node is the main process, so it gets Docker's stop signal and shuts
# down cleanly. Migrations are a separate step, run before a new version starts:
#   docker run --rm <image> ./node_modules/.bin/prisma migrate deploy
# (infra/run-api.sh does this on the server.)
CMD ["node", "dist/server.js"]
