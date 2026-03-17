'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapPin, Navigation, Layers, ZoomIn, ZoomOut, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface ParkingSpot {
  id: string;
  spot_number: string;
  floor: string;
  zone: string;
  status: string;
  type: string;
}

interface ParkingLot {
  id: string;
  name: string;
  location: string;
  total_spots: number;
  available_spots: number;
}

interface User {
  id: string;
  name: string;
  plate_number: string | null;
}

export default function UserMap() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [lots, setLots] = useState<ParkingLot[]>([]);
  const [spots, setSpots] = useState<ParkingSpot[]>([]);
  const [selectedLot, setSelectedLot] = useState<string>('');
  const [selectedFloor, setSelectedFloor] = useState<string>('B1');
  const [selectedSpot, setSelectedSpot] = useState<ParkingSpot | null>(null);
  const [loading, setLoading] = useState(true);
  const [mapScale, setMapScale] = useState(1);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const userData = JSON.parse(userStr);
        setUser(userData);
      } catch {
        router.push('/login');
      }
    } else {
      router.push('/login');
    }
  }, [router]);

  useEffect(() => {
    fetchLots();
  }, []);

  const fetchLots = async () => {
    try {
      const response = await fetch('/api/parking-lots?isActive=true');
      const result = await response.json();
      setLots(result.data || []);
      if (result.data?.length > 0) {
        setSelectedLot(result.data[0].id);
        fetchSpots(result.data[0].id);
      }
    } catch (error) {
      console.error('Failed to fetch lots:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSpots = async (lotId: string) => {
    try {
      const response = await fetch(`/api/parking-spots?lotId=${lotId}`);
      const result = await response.json();
      setSpots(result.data || []);
    } catch (error) {
      console.error('Failed to fetch spots:', error);
    }
  };

  useEffect(() => {
    if (selectedLot) {
      fetchSpots(selectedLot);
    }
  }, [selectedLot]);

  const filteredSpots = spots.filter(s => s.floor === selectedFloor);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'available': return 'bg-green-500 hover:bg-green-600 cursor-pointer';
      case 'occupied': return 'bg-red-500 cursor-not-allowed';
      case 'maintenance': return 'bg-gray-500 cursor-not-allowed';
      default: return 'bg-gray-400 cursor-not-allowed';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'available': return '空闲';
      case 'occupied': return '占用';
      case 'maintenance': return '维护';
      default: return status;
    }
  };

  const getTypeText = (type: string) => {
    switch (type) {
      case 'charging': return '充电车位';
      case 'disabled': return '无障碍车位';
      default: return '普通车位';
    }
  };

  // 根据车位类型获取颜色
  const getSpotTypeColor = (type: string, status: string) => {
    if (status === 'maintenance') return 'bg-gray-500 cursor-not-allowed';
    if (status === 'occupied') return 'bg-red-500 cursor-not-allowed';
    
    // 空闲状态下，根据类型显示不同颜色
    switch (type) {
      case 'charging': return 'bg-green-400 hover:bg-green-500 cursor-pointer';
      case 'disabled': return 'bg-blue-400 hover:bg-blue-500 cursor-pointer';
      default: return 'bg-green-500 hover:bg-green-600 cursor-pointer';
    }
  };

  // 获取车位边框颜色（根据类型）
  const getSpotBorderColor = (type: string) => {
    switch (type) {
      case 'charging': return 'border-2 border-yellow-400';
      case 'disabled': return 'border-2 border-blue-500';
      default: return '';
    }
  };

  // 获取车位状态图标
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'available': return '✓';  // 空闲
      case 'occupied': return '🚗';   // 占用
      case 'maintenance': return '🔧'; // 维护
      default: return '';
    }
  };

  // 获取车位类型图标
  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'charging': return '⚡';   // 充电
      case 'disabled': return '♿';    // 无障碍
      default: return '';              // 普通无图标
    }
  };

  const handleReserve = () => {
    if (selectedSpot && selectedSpot.status === 'available') {
      router.push(`/user/reservation?spotId=${selectedSpot.id}&lotId=${selectedLot}`);
    }
  };

  const zones = ['A', 'B', 'C', 'D'];
  const floors = ['B1', 'B2', 'B3'];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-lg text-gray-500">加载中...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-900">酒店地图</h1>
        <Button variant="outline" onClick={() => { fetchLots(); }}>
          <RefreshCw className="h-4 w-4 mr-2" />
          刷新
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* 左侧：停车场选择和图例 */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                选择停车场
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {lots.map((lot) => (
                  <button
                    key={lot.id}
                    onClick={() => setSelectedLot(lot.id)}
                    className={`w-full text-left p-3 rounded-lg border-2 transition-colors ${
                      selectedLot === lot.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-medium">{lot.name}</span>
                      <Badge variant="outline">{lot.available_spots}空闲</Badge>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">{lot.location}</p>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Layers className="h-5 w-5" />
                选择楼层
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                {floors.map((floor) => (
                  <Button
                    key={floor}
                    variant={selectedFloor === floor ? 'default' : 'outline'}
                    onClick={() => setSelectedFloor(floor)}
                  >
                    {floor}层
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>图例说明</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="text-xs text-gray-500 font-medium">车位状态图标（左上角）</div>
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded bg-green-500 flex items-center justify-center text-xs">✓</div>
                  <span className="text-sm">空闲</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded bg-red-500 flex items-center justify-center text-xs">🚗</div>
                  <span className="text-sm">占用</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded bg-gray-500 flex items-center justify-center text-xs">🔧</div>
                  <span className="text-sm">维护</span>
                </div>
                
                <div className="text-xs text-gray-500 font-medium mt-4">车位类型图标（右上角）</div>
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded bg-green-500 flex items-center justify-center text-xs"></div>
                  <span className="text-sm">普通车位（无图标）</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded bg-green-400 border-2 border-yellow-400 flex items-center justify-center text-xs">⚡</div>
                  <span className="text-sm">充电车位</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded bg-blue-400 border-2 border-blue-500 flex items-center justify-center text-xs">♿</div>
                  <span className="text-sm">无障碍车位</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 选中车位信息 */}
          {selectedSpot && (
            <Card className="border-blue-500">
              <CardHeader>
                <CardTitle>车位详情</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-500">车位编号</span>
                    <span className="font-medium">{selectedSpot.spot_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">位置</span>
                    <span className="font-medium">{selectedSpot.floor}层 {selectedSpot.zone}区</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">状态</span>
                    <Badge>{getStatusText(selectedSpot.status)}</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">类型</span>
                    <span className="font-medium">{getTypeText(selectedSpot.type)}</span>
                  </div>

                  {selectedSpot.status === 'available' && (
                    <Button className="w-full mt-4" onClick={handleReserve}>
                      预约此车位
                    </Button>
                  )}

                  {selectedSpot.status !== 'available' && (
                    <div className="text-sm text-gray-500 mt-4 text-center">
                      该车位暂时无法预约
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* 右侧：地图视图 */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Navigation className="h-5 w-5" />
                  {selectedFloor}层平面图
                </CardTitle>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setMapScale(Math.min(mapScale + 0.1, 1.5))}
                  >
                    <ZoomIn className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setMapScale(Math.max(mapScale - 0.1, 0.7))}
                  >
                    <ZoomOut className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div 
                className="relative bg-gray-100 rounded-lg p-6 overflow-auto"
                style={{ minHeight: '500px' }}
              >
                {/* 酒店建筑轮廓 */}
                <div 
                  className="relative mx-auto border-2 border-gray-300 bg-gray-50 rounded-lg"
                  style={{ 
                    width: `${600 * mapScale}px`, 
                    height: `${450 * mapScale}px`,
                  }}
                >
                  {/* 入口标识 */}
                  <div 
                    className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium"
                    style={{ fontSize: `${12 * mapScale}px` }}
                  >
                    🚗 入口
                  </div>

                  {/* 出口标识 */}
                  <div 
                    className="absolute bottom-0 right-4 translate-y-1/2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium"
                    style={{ fontSize: `${12 * mapScale}px` }}
                  >
                    🚙 出口
                  </div>

                  {/* 电梯标识 */}
                  <div 
                    className="absolute top-4 right-4 bg-purple-600 text-white px-3 py-2 rounded text-xs"
                    style={{ fontSize: `${10 * mapScale}px` }}
                  >
                    🛗 电梯
                  </div>

                  {/* 区域划分 */}
                  {zones.map((zone, zoneIndex) => {
                    const zoneSpots = filteredSpots.filter(s => s.zone === zone);
                    const startX = 20 + zoneIndex * 140;

                    return (
                      <div 
                        key={zone}
                        className="absolute"
                        style={{ 
                          left: `${startX * mapScale}px`, 
                          top: `${40 * mapScale}px`,
                        }}
                      >
                        {/* 区域标题 */}
                        <div 
                          className="text-center font-bold text-gray-600 mb-2"
                          style={{ fontSize: `${14 * mapScale}px` }}
                        >
                          {zone}区
                        </div>

                        {/* 车位网格 */}
                        <div 
                          className="grid gap-1"
                          style={{ 
                            gridTemplateColumns: 'repeat(2, 1fr)',
                            width: `${120 * mapScale}px`,
                          }}
                        >
                          {zoneSpots.map((spot) => (
                            <button
                              key={spot.id}
                              onClick={() => setSelectedSpot(spot)}
                              disabled={spot.status !== 'available'}
                              className={`relative flex flex-col items-center justify-center rounded-md transition-all ${
                                getSpotTypeColor(spot.type, spot.status)
                              } ${getSpotBorderColor(spot.type)} ${selectedSpot?.id === spot.id ? 'ring-2 ring-blue-500 ring-offset-2' : ''}`}
                              style={{ 
                                width: `${55 * mapScale}px`, 
                                height: `${45 * mapScale}px`,
                              }}
                              title={`${spot.spot_number} - ${getStatusText(spot.status)} - ${getTypeText(spot.type)}`}
                            >
                              {/* 状态图标 - 左上角 */}
                              <span 
                                className="absolute top-0 left-1"
                                style={{ fontSize: `${10 * mapScale}px` }}
                              >
                                {getStatusIcon(spot.status)}
                              </span>
                              {/* 类型图标 - 右上角 */}
                              <span 
                                className="absolute top-0 right-1"
                                style={{ fontSize: `${10 * mapScale}px` }}
                              >
                                {getTypeIcon(spot.type)}
                              </span>
                              {/* 车位编号 - 中间 */}
                              <span 
                                className="text-white font-bold"
                                style={{ fontSize: `${11 * mapScale}px` }}
                              >
                                {spot.spot_number}
                              </span>
                            </button>
                          ))}

                          {zoneSpots.length === 0 && (
                            <div 
                              className="col-span-2 text-center text-gray-400 py-4"
                              style={{ fontSize: `${12 * mapScale}px` }}
                            >
                              暂无车位
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* 行车道标识 */}
                  <div 
                    className="absolute left-0 right-0 h-8 flex items-center justify-center"
                    style={{ top: `${380 * mapScale}px` }}
                  >
                    <div className="flex-1 border-t-2 border-dashed border-gray-300"></div>
                    <span 
                      className="px-4 text-gray-400"
                      style={{ fontSize: `${10 * mapScale}px` }}
                    >
                      ← 行车道 →
                    </span>
                    <div className="flex-1 border-t-2 border-dashed border-gray-300"></div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
