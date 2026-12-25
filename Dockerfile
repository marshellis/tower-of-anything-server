FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
# Every file server.js requires: pass.js and the shared game modules in game/.
COPY server.js pass.js safe-words.js ./
COPY game/ ./game/
ENV PORT=8080 NODE_ENV=production
EXPOSE 8080
CMD ["node", "server.js"]
