// 注释掉所有 Supabase 相关导入和代码
// import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { execSync } from 'child_process';
import { Pool } from 'pg'; // 引入 Postgres 客户端

let envLoaded = false;

// 【新增】Postgres 连接池（核心替换 Supabase）
let pool: Pool | null = null;

// 保留原 loadEnv 函数（但移除 Python 加载逻辑，Vercel 环境变量已手动配置）
function loadEnv(): void {
  if (envLoaded) {
    return;
  }

  try {
    // 仅保留 dotenv 加载（本地开发用，Vercel 会自动加载环境变量）
    try {
      require('dotenv').config();
    } catch {
      // dotenv not available (Vercel 无需处理)
    }
    envLoaded = true;
  } catch {
    // Silently fail
  }
}

// 【新增】获取 Postgres 连接池（替换原 getSupabaseCredentials）
function getPostgresPool() {
  loadEnv();

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not set (Vercel Postgres 地址未配置)');
  }

  if (!pool) {
    pool = new Pool({
      connectionString: databaseUrl,
      ssl: { rejectUnauthorized: false }, // 适配 Vercel Postgres 安全策略
      timeout: 60000, // 超时时间和原 Supabase 保持一致
    });
  }

  return pool;
}

// 【新增】封装 Postgres 查询方法（模拟 Supabase 常用操作）
async function query(sql: string, params: any[] = []) {
  const pool = getPostgresPool();
  try {
    const res = await pool.query(sql, params);
    return res.rows;
  } catch (err) {
    console.error('Postgres 查询失败:', err);
    throw err;
  }
}

// 导出新的 Postgres 方法（替换原 Supabase 方法）
export { loadEnv, getPostgresPool, query };
// 注释掉原 Supabase 导出
// export { loadEnv, getSupabaseCredentials, getSupabaseClient };
