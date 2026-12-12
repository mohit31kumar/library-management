'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface LiveStats {
  currentlyInside: number;
  todayEntries: number;
}

interface ActiveUser {
  fullRegNo: string;
  name: string;
  role: string;
  entryDate: string;
  entryTime: string;
}

interface ChartData {
  labels: string[];
  data: number[];
}

export default function AdminDashboard() {
  const [liveStats, setLiveStats] = useState<LiveStats>({ currentlyInside: 0, todayEntries: 0 });
  const [activeUsers, setActiveUsers] = useState<ActiveUser[]>([]);
  const [peakHours, setPeakHours] = useState<ChartData>({ labels: [], data: [] });
  const [dailyEntries, setDailyEntries] = useState<ChartData>({ labels: [], data: [] });
  const [weeklyEntries, setWeeklyEntries] = useState<ChartData>({ labels: [], data: [] });
  const [monthlyEntries, setMonthlyEntries] = useState<ChartData>({ labels: [], data: [] });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'analytics' | 'users'>('overview');

  const fetchAllData = useCallback(async () => {
    try {
      const [statsRes, usersRes, peakRes, dailyRes, weeklyRes, monthlyRes] = await Promise.all([
        fetch('/api/admin/live_stats'),
        fetch('/api/admin/active_users'),
        fetch('/api/admin/peak_hours_week'),
        fetch('/api/admin/daily_entries'),
        fetch('/api/admin/weekly_entries'),
        fetch('/api/admin/monthly_entries'),
      ]);

      const [stats, users, peak, daily, weekly, monthly] = await Promise.all([
        statsRes.json(),
        usersRes.json(),
        peakRes.json(),
        dailyRes.json(),
        weeklyRes.json(),
        monthlyRes.json(),
      ]);

      setLiveStats(stats);
      setActiveUsers(users);
      setPeakHours({ labels: peak.map((p: { hour: number }) => `${p.hour}:00`), data: peak.map((p: { count: number }) => p.count) });
      setDailyEntries(daily);
      setWeeklyEntries(weekly);
      setMonthlyEntries(monthly);
    } catch (e) {
      console.error('Failed to fetch dashboard data:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAllData();
    const interval = setInterval(fetchAllData, 15000);
    return () => clearInterval(interval);
  }, [fetchAllData]);

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } },
      x: { grid: { display: false } },
    },
  };

  const lineOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } },
      x: { grid: { display: false } },
    },
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom' as const } },
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <h1 className="text-xl font-bold text-gray-800">Library Admin Dashboard</h1>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-500">Poornima University</span>
              <Link href="/api/auth/signout" className="text-sm text-blue-600 hover:text-blue-800">Sign Out</Link>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8 flex border-b border-gray-200">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'analytics', label: 'Analytics' },
            { id: 'users', label: 'Active Users' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-white rounded-xl shadow p-6">
                <p className="text-sm text-gray-500">Currently Inside</p>
                <p className="text-4xl font-bold text-blue-600 mt-1">{liveStats.currentlyInside}</p>
              </div>
              <div className="bg-white rounded-xl shadow p-6">
                <p className="text-sm text-gray-500">Today&apos;s Entries</p>
                <p className="text-4xl font-bold text-green-600 mt-1">{liveStats.todayEntries}</p>
              </div>
              <div className="bg-white rounded-xl shadow p-6">
                <p className="text-sm text-gray-500">Peak Hour (Week)</p>
                <p className="text-4xl font-bold text-purple-600 mt-1">
                  {peakHours.data.length > 0
                    ? `${peakHours.labels[peakHours.data.indexOf(Math.max(...peakHours.data))]}`
                    : '-'}
                </p>
              </div>
              <div className="bg-white rounded-xl shadow p-6">
                <p className="text-sm text-gray-500">Avg Daily (7 days)</p>
                <p className="text-4xl font-bold text-orange-600 mt-1">
                  {dailyEntries.data.length > 0
                    ? Math.round(dailyEntries.data.reduce((a, b) => a + b, 0) / dailyEntries.data.length)
                    : 0}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl shadow p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Daily Entries (Last 7 Days)</h3>
                <div className="h-64">
                  <Bar
                    data={{
                      labels: dailyEntries.labels,
                      datasets: [
                        {
                          label: 'Entries',
                          data: dailyEntries.data,
                          backgroundColor: 'rgba(59, 130, 246, 0.8)',
                          borderRadius: 4,
                        },
                      ],
                    }}
                    options={barOptions}
                  />
                </div>
              </div>

              <div className="bg-white rounded-xl shadow p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Peak Hours (Week)</h3>
                <div className="h-64">
                  <Bar
                    data={{
                      labels: peakHours.labels,
                      datasets: [
                        {
                          label: 'Entries',
                          data: peakHours.data,
                          backgroundColor: 'rgba(139, 92, 246, 0.8)',
                          borderRadius: 4,
                        },
                      ],
                    }}
                    options={barOptions}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl shadow p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Weekly Entries (8 Weeks)</h3>
                <div className="h-72">
                  <Line
                    data={{
                      labels: weeklyEntries.labels,
                      datasets: [
                        {
                          label: 'Entries',
                          data: weeklyEntries.data,
                          borderColor: 'rgb(59, 130, 246)',
                          backgroundColor: 'rgba(59, 130, 246, 0.1)',
                          fill: true,
                          tension: 0.3,
                        },
                      ],
                    }}
                    options={lineOptions}
                  />
                </div>
              </div>

              <div className="bg-white rounded-xl shadow p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Monthly Entries (12 Months)</h3>
                <div className="h-72">
                  <Line
                    data={{
                      labels: monthlyEntries.labels,
                      datasets: [
                        {
                          label: 'Entries',
                          data: monthlyEntries.data,
                          borderColor: 'rgb(16, 185, 129)',
                          backgroundColor: 'rgba(16, 185, 129, 0.1)',
                          fill: true,
                          tension: 0.3,
                        },
                      ],
                    }}
                    options={lineOptions}
                  />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow p-6">
              <h3 className="text-lg font-semibold text-gray-800 mb-4">Role Distribution (Active)</h3>
              <div className="h-64 flex items-center justify-center">
                {activeUsers.length > 0 ? (
                  <Doughnut
                    data={{
                      labels: ['Students', 'Faculty'],
                      datasets: [
                        {
                          data: [
                            activeUsers.filter((u) => u.role === 'Student').length,
                            activeUsers.filter((u) => u.role === 'Faculty').length,
                          ],
                          backgroundColor: ['rgba(59, 130, 246, 0.8)', 'rgba(16, 185, 129, 0.8)'],
                        },
                      ],
                    }}
                    options={doughnutOptions}
                  />
                ) : (
                  <p className="text-gray-500">No active users</p>
                )}
              </div>
            </div>

            <div className="flex gap-4">
              <Link
                href="/api/admin/export/students"
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Export Students
              </Link>
              <Link
                href="/api/admin/export/faculties"
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                Export Faculties
              </Link>
              <Link
                href="/api/admin/export/daily"
                className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
              >
                Export Today&apos;s Logs
              </Link>
            </div>
          </div>
        )}

        {activeTab === 'users' && (
          <div className="bg-white rounded-xl shadow overflow-hidden">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-800">Currently Inside ({activeUsers.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Reg No</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Entry Time</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {activeUsers.map((user) => (
                    <tr key={user.fullRegNo} className="hover:bg-gray-50">
                      <td className="px-6 py-4 text-sm font-mono text-gray-900">{user.fullRegNo}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">{user.name}</td>
                      <td className="px-6 py-4 text-sm">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          user.role === 'Student' ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'
                        }`}>
                          {user.role}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {new Date(user.entryTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <Link
                          href={`/admin/user-history/${encodeURIComponent(user.fullRegNo)}`}
                          className="text-blue-600 hover:text-blue-800"
                        >
                          View History
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {activeUsers.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                        No users currently inside
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}