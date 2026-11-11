FROM node:22-alpine

# Install OpenClaw globally + peer deps required for HTTP handlers
RUN npm install -g openclaw@latest @slack/web-api

# Create config directory
RUN mkdir -p /root/.openclaw/workspace

# Copy entrypoint
COPY workspaces/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

# Gateway port
EXPOSE 18789

ENTRYPOINT ["/entrypoint.sh"]
