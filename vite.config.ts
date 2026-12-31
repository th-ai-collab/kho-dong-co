import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run dev` chỉ chạy giao diện; dữ liệu lấy từ máy chủ kho (`npm start`) ở cổng 4000.
export default defineConfig({ plugins: [react()], server: { proxy: { '/api': 'http://127.0.0.1:4000' } } });
