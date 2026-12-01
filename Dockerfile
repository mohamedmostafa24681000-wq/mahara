FROM node:22-slim
WORKDIR /app
COPY . .
ENV NODE_ENV=production PORT=3000 DB_FILE=/data/mehara.db
VOLUME /data
EXPOSE 3000
CMD ["node","server.js"]
