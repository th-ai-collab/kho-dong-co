# Bước 1: đóng gói giao diện. Bước 2: chỉ giữ những gì máy chủ kho cần để chạy.
FROM node:24-slim AS giao-dien
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY mau mau
COPY scripts scripts
COPY server server
COPY src src
COPY --from=giao-dien /app/dist dist
EXPOSE 4000
CMD ["npm", "run", "-s", "start:lan"]
