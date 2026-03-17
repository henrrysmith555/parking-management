'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  User,
  CalendarCheck,
  CreditCard,
  BarChart3,
  LogOut,
  Car,
  Map,
  Lock,
} from 'lucide-react';
import { useEffect, useState } from 'react';

const navigation = [
  { name: '个人中心', href: '/user', icon: User },
  { name: '预约停车', href: '/user/reservation', icon: CalendarCheck },
  { name: '充值缴费', href: '/user/payment', icon: CreditCard },
  { name: '停车记录', href: '/user/records', icon: BarChart3 },
  { name: '酒店地图', href: '/user/map', icon: Map },
  { name: '修改密码', href: '/user/change-password', icon: Lock },
];

export default function UserLayout({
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
        if (userData.role === 'admin') {
          router.push('/admin');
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
    <div className="flex min-h-screen bg-gray-50">
      {/* Sidebar */}
      <div className="flex w-64 flex-col bg-gradient-to-b from-blue-600 to-blue-800 text-white">
        <div className="flex h-16 items-center justify-center border-b border-blue-500">
          <div className="flex items-center gap-2">
            <Car className="h-6 w-6" />
            <h1 className="text-lg font-bold">智慧停车</h1>
          </div>
        </div>
        <div className="border-b border-blue-500 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-blue-600">
              <User className="h-6 w-6" />
            </div>
            <div>
              <p className="font-medium">{user.name}</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {navigation.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-white text-blue-600'
                    : 'text-white hover:bg-blue-500'
                )}
              >
                <item.icon className="h-5 w-5" />
                {item.name}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-blue-500 p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-white hover:bg-red-500 transition-colors"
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
