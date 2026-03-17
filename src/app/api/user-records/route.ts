import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// 获取用户停车统计数据
export async function GET(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    
    if (!userId) {
      return NextResponse.json({ error: '缺少用户ID' }, { status: 400 });
    }

    // 1. 获取用户的停车记录（从 reservations 表）
    const { data: reservations, error: resError } = await client
      .from('reservations')
      .select(`
        id,
        plate_number,
        start_time,
        end_time,
        status,
        parking_lots ( name, location ),
        parking_spots ( spot_number, floor, zone )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (resError) {
      console.error('Fetch reservations error:', resError);
    }

    // 2. 获取用户的缴费记录（从 payment_records 表）
    const { data: payments, error: payError } = await client
      .from('payment_records')
      .select('amount, created_at')
      .eq('user_id', userId)
      .eq('status', 'completed');

    if (payError) {
      console.error('Fetch payments error:', payError);
    }

    // 3. 计算统计数据
    const completedReservations = (reservations || []).filter(r => r.status === 'completed');
    
    // 停车次数（已完成的预约）
    const parkingCount = completedReservations.length;
    
    // 累计停车时长（小时）
    let totalDurationMinutes = 0;
    completedReservations.forEach(r => {
      if (r.start_time && r.end_time) {
        const start = new Date(r.start_time);
        const end = new Date(r.end_time);
        totalDurationMinutes += Math.ceil((end.getTime() - start.getTime()) / (1000 * 60));
      }
    });
    
    // 累计消费
    const totalFee = (payments || []).reduce((sum, p) => sum + parseFloat(p.amount || '0'), 0);

    // 4. 格式化停车记录
    const records = (reservations || []).map(r => {
      let duration = null;
      let fee = null;
      
      if (r.start_time && r.end_time) {
        const start = new Date(r.start_time);
        const end = new Date(r.end_time);
        duration = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60));
        
        // 计算费用：每小时10元，不足1小时按1小时计算
        const hours = Math.ceil(duration / 60);
        fee = hours * 10;
      }
      
      return {
        id: r.id,
        plate_number: r.plate_number,
        entry_time: r.start_time,
        exit_time: r.end_time,
        duration,
        fee,
        status: r.status,
        parking_lots: r.parking_lots,
        parking_spots: r.parking_spots,
      };
    });

    return NextResponse.json({
      data: {
        stats: {
          parkingCount,
          totalDurationMinutes,
          totalFee,
        },
        records,
      }
    });
  } catch (error) {
    console.error('Error fetching user records:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
