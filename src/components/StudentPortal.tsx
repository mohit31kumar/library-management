'use client';

import { useState, useEffect, useCallback } from 'react';

interface User {
  fullRegNo: string;
  name: string;
  branch?: string;
  year?: string;
  email?: string;
}

interface CheckStatusResponse {
  success: boolean;
  user?: User;
  isInside?: boolean;
  currentDate?: string;
  currentTime?: string;
  message?: string;
}

interface CheckResponse {
  success: boolean;
  action?: 'entry' | 'exit';
  message?: string;
  user?: { fullRegNo: string; name: string };
  timestamp?: { date: string; time: string };
}

export default function StudentPortal() {
  const [role, setRole] = useState<'Student' | 'Faculty'>('Student');
  const [regCode, setRegCode] = useState('');
  const [status, setStatus] = useState<'idle' | 'checking' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [userInfo, setUserInfo] = useState<{ name: string; isInside: boolean } | null>(null);
  const [liveStats, setLiveStats] = useState({ currentlyInside: 0, todayEntries: 0 });

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch('/api/stats');
      const data = await res.json();
      setLiveStats(data);
    } catch (e) {
      console.error('Failed to fetch stats:', e);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchStats();
    const interval = setInterval(fetchStats, 10000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  const handleCheckStatus = async () => {
    if (!regCode.trim()) return;
    setStatus('checking');
    setMessage('Checking...');

    try {
      const res = await fetch('/api/check-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ regCode: regCode.trim(), role }),
      });
      const data: CheckStatusResponse = await res.json();

      if (data.success && data.user) {
        setUserInfo({ name: data.user.name, isInside: data.isInside || false });
        setMessage(data.isInside ? 'Currently inside - tap to exit' : 'Not inside - tap to enter');
        setStatus('success');
      } else {
        setUserInfo(null);
        setMessage(data.message || 'Error checking status');
        setStatus('error');
      }
    } catch {
      setMessage('Network error');
      setStatus('error');
    }
  };

  const handleCheck = async () => {
    if (!regCode.trim()) return;
    setStatus('checking');
    setMessage('Processing...');

    try {
      const res = await fetch('/api/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ regCode: regCode.trim(), role }),
      });
      const data: CheckResponse = await res.json();

      if (data.success) {
        setUserInfo({ name: data.user?.name || '', isInside: data.action === 'entry' });
        setMessage(data.message || 'Done');
        setStatus('success');
        fetchStats();
      } else {
        setMessage(data.message || 'Error');
        setStatus('error');
      }
    } catch {
      setMessage('Network error');
      setStatus('error');
    }
  };

  const maxLength = role === 'Student' ? 5 : 4;
  const placeholder = role === 'Student' ? 'Enter last 5 digits' : 'Enter 4-digit code';

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-lg p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800">Library Management</h1>
          <p className="text-gray-500 mt-1">Poornima University</p>
        </div>

        <div className="mb-6 p-4 bg-gray-50 rounded-lg">
          <div className="flex justify-between text-sm">
            <span>Inside: <span className="font-bold text-blue-600">{liveStats.currentlyInside}</span></span>
            <span>Today: <span className="font-bold text-green-600">{liveStats.todayEntries}</span></span>
          </div>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">Select Role</label>
          <div className="flex gap-4">
            <button
              onClick={() => setRole('Student')}
              className={`flex-1 py-3 px-4 rounded-lg font-medium transition-colors ${
                role === 'Student'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              Student
            </button>
            <button
              onClick={() => setRole('Faculty')}
              className={`flex-1 py-3 px-4 rounded-lg font-medium transition-colors ${
                role === 'Faculty'
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              Faculty
            </button>
          </div>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">Registration Code</label>
          <input
            type="text"
            value={regCode}
            onChange={(e) => setRegCode(e.target.value.replace(/\D/g, '').slice(0, maxLength))}
            placeholder={placeholder}
            maxLength={maxLength}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg text-center text-2xl font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            autoComplete="off"
            autoFocus
          />
        </div>

        <div className="space-y-3">
          {userInfo ? (
            <>
              <div className={`p-4 rounded-lg text-center ${
                userInfo.isInside ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'
              }`}>
                <p className="font-medium">{userInfo.name}</p>
                <p className="text-sm mt-1">
                  {userInfo.isInside ? 'Currently inside the library' : 'Ready to enter'}
                </p>
              </div>
              <button
                onClick={handleCheck}
                disabled={status === 'checking'}
                className={`w-full py-4 px-6 rounded-lg text-lg font-semibold transition-colors ${
                  userInfo.isInside
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-green-600 text-white hover:bg-green-700'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {status === 'checking' ? 'Processing...' : userInfo.isInside ? 'Exit Library' : 'Enter Library'}
              </button>
            </>
          ) : (
            <button
              onClick={handleCheckStatus}
              disabled={status === 'checking' || !regCode.trim() || regCode.length < maxLength}
              className="w-full py-4 px-6 rounded-lg bg-blue-600 text-white text-lg font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {status === 'checking' ? 'Checking...' : 'Check Status'}
            </button>
          )}

          {message && (
            <p className={`text-center text-sm ${status === 'error' ? 'text-red-600' : 'text-gray-600'}`}>
              {message}
            </p>
          )}
        </div>

        <div className="mt-8 pt-6 border-t border-gray-200">
          <p className="text-xs text-gray-500 text-center">
            Library Hours: 7:00 AM - 8:00 PM IST | Auto-exit at 4:30 PM
          </p>
        </div>
      </div>
    </div>
  );
}