import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// 系统初始化 - 仅创建默认管理员账户
// 数据库中的数据会持久化保存，不会重复创建
export async function GET(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const results: string[] = [];

    // 1. 检查并创建管理员账户（仅在不存在时创建）
    const { data: existingAdmin } = await client
      .from('users')
      .select('id, username, name, role')
      .eq('username', 'admin')
      .single();

    if (!existingAdmin) {
      const { error: adminError } = await client
        .from('users')
        .insert({
          username: 'admin',
          password: 'admin123',
          name: '系统管理员',
          role: 'admin',
          balance: 0,
          is_active: true,
        });

      if (adminError) {
        results.push(`创建管理员失败: ${adminError.message}`);
      } else {
        results.push('管理员账户创建成功');
      }
    } else {
      results.push('管理员账户已存在');
    }

    // 2. 检查数据库连接状态
    const { data: tablesCheck, error: tablesError } = await client
      .from('parking_lots')
      .select('id')
      .limit(1);

    if (tablesError) {
      results.push(`数据库连接检查: ${tablesError.message}`);
    } else {
      results.push('数据库连接正常');
    }

    // 3. 检查 operation_logs 表
    const { error: logsError } = await client
      .from('operation_logs')
      .select('id')
      .limit(1);

    if (logsError) {
      results.push(`操作日志表检查: ${logsError.message}`);
    } else {
      results.push('操作日志表正常');
    }

    return NextResponse.json({
      success: true,
      message: '系统初始化完成',
      results,
      login: {
        admin: { username: 'admin', password: 'admin123' },
        url: '/login'
      },
      note: '数据库数据会持久化保存，停车场等基础数据请通过管理后台添加'
    });
  } catch (error) {
    console.error('Init error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '初始化失败',
    }, { status: 500 });
  }
}
