import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// 计算停车费用 - 每小时10元，不足1小时按1小时计算
function calculateFee(entryTime: string, exitTime: string): number {
  const entry = new Date(entryTime);
  const exit = new Date(exitTime);
  const durationMinutes = Math.ceil((exit.getTime() - entry.getTime()) / 60000);
  
  // 不足1小时按1小时计算，每小时10元
  const hours = Math.ceil(durationMinutes / 60);
  return hours * 10;
}

// 车辆出场
export async function POST(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const body = await request.json();

    // 获取入场记录
    const { data: record, error: recordError } = await client
      .from('vehicle_records')
      .select('*, parking_spots!inner(*)')
      .eq('id', body.recordId)
      .single();

    if (recordError || !record) {
      return NextResponse.json({ error: '未找到入场记录' }, { status: 404 });
    }

    if (record.status !== 'parked') {
      return NextResponse.json({ error: '该车辆已出场' }, { status: 400 });
    }

    const exitTime = new Date().toISOString();
    const fee = calculateFee(record.entry_time, exitTime);
    const durationMinutes = Math.ceil(
      (new Date(exitTime).getTime() - new Date(record.entry_time).getTime()) / 60000
    );

    // 更新出场记录
    const { data: updatedRecord, error: updateError } = await client
      .from('vehicle_records')
      .update({
        exit_time: exitTime,
        duration: durationMinutes,
        fee: fee.toString(),
        status: 'completed',
      })
      .eq('id', body.recordId)
      .select()
      .single();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    // 更新车位状态
    await client
      .from('parking_spots')
      .update({
        status: 'available',
        vehicle_id: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', record.spot_id);

    // 更新停车场可用车位
    await client.rpc('increment_available_spots', { lot_id: record.lot_id });

    return NextResponse.json({ 
      data: {
        ...updatedRecord,
        calculatedFee: fee,
        duration: durationMinutes,
      }
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
