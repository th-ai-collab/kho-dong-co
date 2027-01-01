# Bước 1: đóng gói giao diện. Bước 2: chỉ giữ những gì máy chủ kho cần để chạy (máy chủ không dùng thư viện ngoài).
FROM node:24-slim AS giao-dien
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-slim
WORKDIR /app
COPY package.json ./
COPY mau mau
COPY scripts scripts
COPY server server
COPY src src
COPY --from=giao-dien /app/dist dist
EXPOSE 4000
# /may là thư mục data trên máy. Lần đầu chạy, kho trong Docker còn trống thì lấy dữ liệu đang có ở đó.
CMD ["sh", "-c", "if [ ! -f data/kho.db ] && [ -f /may/kho.db ]; then rm -rf data/tam && mkdir -p data/tam && cp /may/kho.db* data/tam/ && { mv data/tam/kho.db-* data/ 2>/dev/null; mv data/tam/kho.db data/; } || exit 1; fi; exec npm run -s start:lan"]
