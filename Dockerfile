FROM node:20-slim

ENV MALLOC_ARENA_MAX=2
ENV UV_THREADPOOL_SIZE=2

RUN apt-get update && apt-get install -y --no-install-recommends \
    fontconfig \
    fonts-liberation \
    fonts-dejavu-core \
    && fc-cache -fv \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

CMD ["node", "launcher.js"]
