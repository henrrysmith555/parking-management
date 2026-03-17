import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// 获取总览统计数据
export async function GET(request: NextRequest) {
  try {
    const client = getSupabaseClient();

    // 获取所有停车场
    const { data: lots } = await client
      .from('parking_lots')
      .select('id, name, total_spots, available_spots')
      .eq('is_active', true);

    // 获取车位统计
    const { data: spots } = await client
      .from('parking_spots')
      .select('status');

    // 解析 PostgreSQL numeric 类型
    const parseNumeric = (value: any): number => {
      if (value === null || value === undefined) return 0;
      if (typeof value === 'number') return value;
      if (typeof value === 'string') return parseFloat(value) || 0;
      // PostgreSQL numeric 类型可能返回对象 {value, scale, ...}
      if (typeof value === 'object') {
        // 尝试从对象中提取值
        const str = String(value);
        const match = str.match(/\{(\d+)/);
        if (match) {
          return parseInt(match[1]) / 100; // 假设 scale 为 2
        }
      }
      return 0;
    };

    // 获取今日入场车辆数
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().split('T')[0];
    
    const { count: todayEntries } = await client
      .from('vehicle_records')
      .select('*', { count: 'exact', head: true })
      .gte('entry_time', todayStr);

    // 获取今日出场车辆数
    const { count: todayExits } = await client
      .from('vehicle_records')
      .select('*', { count: 'exact', head: true })
      .gte('exit_time', todayStr)
      .not('exit_time', 'is', null);

    // 获取当前在场车辆数
    const { count: currentParked } = await client
      .from('vehicle_records')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'parked');

    // 获取今日收入 - 从 payment_records 表获取当天完成的支付记录
    const { data: todayPayments } = await client
      .from('payment_records')
      .select('amount')
      .gte('created_at', todayStr)
      .eq('status', 'completed');

    const todayRevenue = todayPayments?.reduce((sum, record) => {
      const amount = parseNumeric(record.amount);
      return sum + amount;
    }, 0) || 0;

    const statistics = {
      parkingLots: {
        total: lots?.length || 0,
        list: lots || [],
      },
      parkingSpots: {
        total: spots?.length || 0,
        available: spots?.filter(s => s.status === 'available').length || 0,
        occupied: spots?.filter(s => s.status === 'occupied').length || 0,
        maintenance: spots?.filter(s => s.status === 'maintenance').length || 0,
      },
      today: {
        entries: todayEntries || 0,
        exits: todayExits || 0,
        revenue: todayRevenue,
      },
      current: {
        parked: currentParked || 0,
      },
    };

    return NextResponse.json({ data: statistics });
  } catch (error) {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
