# Hosted testnet demo: five Fiber nodes (fnn v0.10.1) and the Clue split engine in one container.
FROM node:26.15.1-bookworm-slim

ARG FNN_VERSION=v0.10.1
ARG FNN_SHA256=a60206ba5f7056ba939cb889c9468f9892f9279c4e735ff3cdd555a692586bd7

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl openssl tini \
 && rm -rf /var/lib/apt/lists/*

RUN mkdir -p /opt/fnn \
 && curl -fsSL -o /tmp/fnn.tar.gz "https://github.com/nervosnetwork/fiber/releases/download/${FNN_VERSION}/fnn_${FNN_VERSION}-x86_64-linux-portable.tar.gz" \
 && echo "${FNN_SHA256}  /tmp/fnn.tar.gz" | sha256sum -c - \
 && tar -xzf /tmp/fnn.tar.gz -C /opt/fnn \
 && rm /tmp/fnn.tar.gz \
 && /opt/fnn/fnn --version

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY scripts ./scripts
COPY deploy ./deploy
RUN chmod +x deploy/start.sh

ENV NODE_ENV=production \
    DATA_DIR=/data \
    HOST=0.0.0.0 \
    PORT=8787 \
    TRUST_PROXY=true \
    DEMO_CUSTOMER_RPC=http://127.0.0.1:8227 \
    BUSINESS_RPC=http://127.0.0.1:8237 \
    MAX_SALE_CKB=20

EXPOSE 8787
ENTRYPOINT ["/usr/bin/tini", "-g", "--", "/app/deploy/start.sh"]
