'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Suspense } from 'react';

interface LogEntry {
  id: number;
  fullRegNo: string;
  name: string;
  branch: string | null;
  year: string | null;
  email: string | null;
  entryDate: string;
  entryTime: string;
  exitDate: string | null;
  exitTime: string | null;
  role: string;
}

function UserHistoryContent() {
  const params = useParams();
  const regNo = params.regNo as string;
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState('');

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/user_history/${encodeURIComponent(regNo)}`);
      if (res.ok) {
        const data = await res.json();
        setLogs(data);
        if (data.length > 0) {
          setUserName(data[0].name);
        }
      }
    } catch (e) {
      console.error('Failed to fetch history:', e);
    } finally {
      setLoading(false);
    }
  }, [regNo]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchHistory();
  }, [fetchHistory]);

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatTime = (timeStr: string) => {
    return new Date(timeStr).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-4">
              <Link href="/admin/dashboard" className="text-blue-600 hover:text-blue-800">← Back</Link>
              <h1 className="text-xl font-bold text-gray-800">User History</h1>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-500">Poornima University</span>
              <Link href="/api/auth/signout" className="text-sm text-blue-600 hover:text-blue-800">Sign Out</Link>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-xl shadow p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold text-gray-800">{userName}</p>
              <p className="text-gray-500 font-mono">{regNo}</p>
            </div>
            <Link
              href="/api/admin/export/range?start=2020-01-01&end=2030-12-31"
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Export All Logs
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow overflow-hidden">
          {loading ? (
            <div className="p-12 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent mx-auto"></div>
            </div>
          ) : logs.length === 0 ? (
            <div className="p-12 text-center text-gray-500">No history found</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Entry Date</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Entry Time</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Exit Date</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Exit Time</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 text-sm text-gray-900">{formatDate(log.entryDate)}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">{formatTime(log.entryTime)}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {log.exitDate ? formatDate(log.exitDate) : '-'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {log.exitTime ? formatTime(log.exitTime) : '-'}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          log.role === 'Student' ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'
                        }`}>
                          {log.role}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm">
                        {log.exitDate ? (
                          <span className="text-green-600 font-medium">Completed</span>
                        ) : (
                          <span className="text-blue-600 font-medium">Inside</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function UserHistoryPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50 flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent"></div></div>}>
      <UserHistoryContent />
    </Suspense>
  );
}