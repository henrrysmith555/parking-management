import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export async function GET() {
  try {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('blacklist_vehicles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data });
  } catch (error) {
    console.error('Error fetching blacklist:', error);
    return NextResponse.json({ error: 'Failed to fetch blacklist' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const body = await request.json();
    const { plateNumber, reason, reportedBy } = body;

    if (!plateNumber || !reason) {
      return NextResponse.json({ error: '车牌号和原因不能为空' }, { status: 400 });
    }

    // 检查是否已存在
    const { data: existing } = await client
      .from('blacklist_vehicles')
      .select('id')
      .eq('plate_number', plateNumber.toUpperCase())
      .single();

    if (existing) {
      return NextResponse.json({ error: '该车牌已在黑名单中' }, { status: 400 });
    }

    const { data, error } = await client
      .from('blacklist_vehicles')
      .insert({
        plate_number: plateNumber.toUpperCase(),
        reason,
        reported_by: reportedBy || null,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Error adding to blacklist:', error);
    return NextResponse.json({ error: 'Failed to add to blacklist' }, { status: 500 });
  }
}
