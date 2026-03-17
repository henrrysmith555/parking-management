import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// 获取车辆记录列表
export async function GET(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const plateNumber = searchParams.get('plateNumber');
    const lotId = searchParams.get('lotId');
    const userId = searchParams.get('userId');
    const limit = parseInt(searchParams.get('limit') || '50');

    let query = client
      .from('vehicle_records')
      .select(`
        *,
        parking_spots (
          spot_number,
          zone,
          floor
        )
      `)
      .order('entry_time', { ascending: false })
      .limit(limit);

    if (status) {
      query = query.eq('status', status);
    }
    if (plateNumber) {
      query = query.ilike('plate_number', `%${plateNumber}%`);
    }
    if (lotId) {
      query = query.eq('lot_id', lotId);
    }
    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Vehicle records query error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // 手动获取用户信息
    if (data && data.length > 0) {
      const userIds = [...new Set(data.map(r => r.user_id).filter(Boolean))];
      
      if (userIds.length > 0) {
        const { data: usersData } = await client
          .from('users')
          .select('id, name, username, phone')
          .in('id', userIds);
        
        const userMap = new Map(usersData?.map(u => [u.id, u]) || []);
        
        // 合并用户信息到记录中
        const recordsWithUsers = data.map(record => ({
          ...record,
          users: record.user_id ? userMap.get(record.user_id) || null : null
        }));
        
        return NextResponse.json({ data: recordsWithUsers });
      }
    }

    return NextResponse.json({ data: data || [] });
  } catch (error) {
    console.error('Error fetching vehicle records:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
