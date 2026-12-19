FROM node:24
WORKDIR /app

COPY server.js groups.mjs ./
COPY web ./web
COPY drizzle ./drizzle

ENV HOST=0.0.0.0
EXPOSE 4010

CMD ["node", "server.js"]

