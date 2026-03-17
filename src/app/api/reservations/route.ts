import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export async function GET(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const status = searchParams.get('status');
    
    let query = client
      .from('reservations')
      .select(`
        *,
        parking_lots (
          id,
          name,
          location
        ),
        parking_spots (
          id,
          spot_number,
          floor,
          zone,
          status
        )
      `)
      .order('created_at', { ascending: false });
    
    if (userId) {
      query = query.eq('user_id', userId);
    }
    
    if (status) {
      query = query.eq('status', status);
    }
    
    const { data, error } = await query;
    
    if (error) {
      console.error('Fetch reservations error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    
    return NextResponse.json({ data: data || [] });
  } catch (error) {
    console.error('Error fetching reservations:', error);
    return NextResponse.json(
      { error: 'Failed to fetch reservations' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const body = await request.json();
    const { userId, plateNumber, lotId, spotId, startTime } = body;

    if (!userId || !plateNumber || !lotId) {
      return NextResponse.json(
        { error: 'Missing required fields: userId, plateNumber, lotId are required' },
        { status: 400 }
      );
    }

    // 检查是否已有未完成的预约（该用户）
    const { data: existingUser } = await client
      .from('reservations')
      .select('*')
      .eq('user_id', userId)
      .in('status', ['pending', 'confirmed']);

    if (existingUser && existingUser.length > 0) {
      return NextResponse.json(
        { error: '您已有未完成的预约，请先结束当前停车' },
        { status: 400 }
      );
    }

    // 检查该车牌是否有未完成的预约
    const { data: existingPlate } = await client
      .from('reservations')
      .select('*')
      .eq('plate_number', plateNumber)
      .in('status', ['pending', 'confirmed']);

    if (existingPlate && existingPlate.length > 0) {
      return NextResponse.json(
        { error: '该车牌已有未完成的预约' },
        { status: 400 }
      );
    }

    // 如果选择了车位，检查车位状态
    if (spotId) {
      const { data: spot } = await client
        .from('parking_spots')
        .select('*')
        .eq('id', spotId)
        .single();
      
      if (!spot) {
        return NextResponse.json(
          { error: '车位不存在' },
          { status: 400 }
        );
      }
      
      if (spot.status !== 'available') {
        return NextResponse.json(
          { error: '该车位已被占用或正在维护' },
          { status: 400 }
        );
      }
      
      // 更新车位状态为占用
      await client
        .from('parking_spots')
        .update({ status: 'occupied' })
        .eq('id', spotId);
    }

    const now = new Date();
    const entryTime = startTime || now.toISOString();
    
    // 创建预约 - 直接确认为 confirmed 状态
    const { data: reservation, error: resError } = await client
      .from('reservations')
      .insert({
        user_id: userId,
        plate_number: plateNumber,
        lot_id: lotId,
        spot_id: spotId || null,
        reservation_time: now.toISOString(),
        start_time: entryTime,
        status: 'confirmed',
      })
      .select()
      .single();

    if (resError) {
      console.error('Reservation error:', resError);
      return NextResponse.json({ error: resError.message }, { status: 500 });
    }

    // 同时创建车辆入场记录
    if (spotId) {
      await client
        .from('vehicle_records')
        .insert({
          user_id: userId,
          plate_number: plateNumber,
          spot_id: spotId,
          lot_id: lotId,
          vehicle_type: 'sedan',
          entry_time: entryTime,
          status: 'parked',
          reservation_id: reservation.id,
        });
    }

    // 记录操作日志
    await client.from('operation_logs').insert({
      user_id: userId,
      action: 'create',
      module: 'reservation',
      description: `用户预约车位：${plateNumber} -> 车位${spotId || '未指定'}`,
      details: JSON.stringify({ reservationId: reservation.id, plateNumber, lotId, spotId }),
    });

    // 返回完整信息
    const { data: fullReservation } = await client
      .from('reservations')
      .select(`
        *,
        parking_lots (
          id,
          name,
          location
        ),
        parking_spots (
          id,
          spot_number,
          floor,
          zone,
          status
        )
      `)
      .eq('id', reservation.id)
      .single();

    return NextResponse.json({ data: fullReservation, success: true });
  } catch (error) {
    console.error('Error creating reservation:', error);
    return NextResponse.json(
      { error: 'Failed to create reservation' },
      { status: 500 }
    );
  }
}
