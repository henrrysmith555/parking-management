import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// 车辆入场
export async function POST(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const body = await request.json();

    // 检查黑名单
    const { data: blacklisted } = await client
      .from('blacklist_vehicles')
      .select('id, reason')
      .eq('plate_number', body.plateNumber.toUpperCase())
      .single();

    if (blacklisted) {
      return NextResponse.json(
        { error: `禁止入场：该车辆已被列入黑名单（原因：${blacklisted.reason}）` },
        { status: 403 }
      );
    }

    // 检查车牌是否已在场内
    const { data: existingRecord } = await client
      .from('vehicle_records')
      .select('id')
      .eq('plate_number', body.plateNumber)
      .eq('status', 'parked')
      .single();

    if (existingRecord) {
      return NextResponse.json(
        { error: '该车辆已在停车场内' },
        { status: 400 }
      );
    }

    // 检查车位是否可用
    const { data: spot } = await client
      .from('parking_spots')
      .select('*')
      .eq('id', body.spotId)
      .single();

    if (!spot || spot.status !== 'available') {
      return NextResponse.json(
        { error: '车位不可用' },
        { status: 400 }
      );
    }

    // 查找用户（通过车牌号匹配）
    let userId = null;
    const { data: user } = await client
      .from('users')
      .select('id')
      .eq('plate_number', body.plateNumber.toUpperCase())
      .single();
    
    if (user) {
      userId = user.id;
    }

    // 创建入场记录
    const { data: record, error: recordError } = await client
      .from('vehicle_records')
      .insert({
        user_id: userId,
        plate_number: body.plateNumber.toUpperCase(),
        spot_id: body.spotId,
        lot_id: body.lotId,
        vehicle_type: body.vehicleType || 'sedan',
        driver_name: body.driverName,
        driver_phone: body.driverPhone,
        video_url: body.videoUrl || null, // 支持预设视频URL
        notes: body.notes,
        status: 'parked',
      })
      .select()
      .single();

    if (recordError) {
      return NextResponse.json({ error: recordError.message }, { status: 500 });
    }

    // 更新车位状态
    await client
      .from('parking_spots')
      .update({
        status: 'occupied',
        vehicle_id: record.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', body.spotId);

    // 更新停车场可用车位
    const { data: lot } = await client
      .from('parking_lots')
      .select('available_spots')
      .eq('id', body.lotId)
      .single();

    if (lot && lot.available_spots > 0) {
      await client
        .from('parking_lots')
        .update({ available_spots: lot.available_spots - 1 })
        .eq('id', body.lotId);
    }

    return NextResponse.json({ 
      data: record,
      message: userId ? '入场成功，已关联用户账户' : '入场成功'
    });
  } catch (error) {
    console.error('Entry error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
