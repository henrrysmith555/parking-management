'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Car,
  ParkingSquare,
  CalendarCheck,
  BarChart3,
  Settings,
  LogOut,
  User,
  Map,
  Ban,
  Users,
  FileText,
} from 'lucide-react';
import { useEffect, useState } from 'react';

const navigation = [
  { name: '仪表盘', href: '/admin', icon: LayoutDashboard },
  { name: '车位管理', href: '/admin/parking-management', icon: ParkingSquare },
  { name: '车辆进出', href: '/admin/vehicles', icon: Car },
  { name: '用户管理', href: '/admin/users', icon: Users },
  { name: '黑名单管理', href: '/admin/blacklist', icon: Ban },
  { name: '预约管理', href: '/admin/reservations', icon: CalendarCheck },
  { name: '数据统计', href: '/admin/statistics', icon: BarChart3 },
  { name: '操作日志', href: '/admin/logs', icon: FileText },
  { name: '酒店地图', href: '/admin/map', icon: Map },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<{ name: string; username: string } | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const userData = JSON.parse(userStr);
        if (userData.role !== 'admin') {
          router.push('/login');
        } else {
          setUser(userData);
        }
      } catch {
        router.push('/login');
      }
    } else {
      router.push('/login');
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('user');
    router.push('/login');
  };

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">验证中...</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <div className="flex w-64 flex-col bg-gray-900 text-white">
        <div className="flex h-14 items-center justify-center border-b border-gray-800 px-2">
          <h1 className="text-sm font-semibold text-blue-400 tracking-wide leading-tight text-center">
            酒店停车场车位远程监测与管理系统
          </h1>
        </div>
        <div className="border-b border-gray-800 p-4">
          <div className="flex items-center gap-3 rounded-lg bg-gray-800 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600">
              <User className="h-5 w-5" />
            </div>
            <div>
              <p className="font-medium">{user.name}</p>
              <p className="text-xs text-gray-400">管理员</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {navigation.map((item) => {
            const isActive = pathname === item.href || 
              (item.href !== '/admin' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                )}
              >
                <item.icon className="h-5 w-5" />
                {item.name}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-gray-800 p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-300 hover:bg-red-600 hover:text-white transition-colors"
          >
            <LogOut className="h-5 w-5" />
            退出登录
          </button>
        </div>
      </div>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <div className="h-full p-6">{children}</div>
      </main>
    </div>
  );
}
