'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface FileItem {
  name: string;
  path: string;
  isDirectory: boolean;
  size?: number;
  modified?: string;
}

export default function DevFiles() {
  const router = useRouter();
  const [currentPath, setCurrentPath] = useState('');
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [terminalInput, setTerminalInput] = useState('');
  const [terminalOutput, setTerminalOutput] = useState('');
  const [showTerminal, setShowTerminal] = useState(false);

  const fetchFiles = useCallback(async (path = '') => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dev/files?path=${encodeURIComponent(path)}`, {
        credentials: 'include',
      });
      if (res.status === 401) {
        router.push('/dev/login');
        return;
      }
      const data = await res.json();
      setFiles(data);
    } catch (e) {
      console.error('Failed to fetch files:', e);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchFiles(currentPath);
  }, [currentPath, fetchFiles]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('path', currentPath);

      const res = await fetch('/api/dev/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (res.ok) {
        setSelectedFile(null);
        fetchFiles(currentPath);
      } else {
        const data = await res.json();
        alert(data.message || 'Upload failed');
      }
    } catch {
      alert('Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (path: string) => {
    if (!confirm('Are you sure you want to delete this?')) return;

    try {
      const res = await fetch('/api/dev/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path }),
        credentials: 'include',
      });

      if (res.ok) {
        fetchFiles(currentPath);
      } else {
        const data = await res.json();
        alert(data.message || 'Delete failed');
      }
    } catch {
      alert('Delete failed');
    }
  };

  const handleDownload = (path: string) => {
    window.open(`/api/dev/download?path=${encodeURIComponent(path)}`, '_blank');
  };

  const handleTerminal = async () => {
    if (!terminalInput.trim()) return;

    try {
      const res = await fetch('/api/dev/terminal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: terminalInput }),
        credentials: 'include',
      });

      const data = await res.json();
      setTerminalOutput((prev) => prev + `\n$ ${terminalInput}\n${data.output || data.message}`);
      setTerminalInput('');
    } catch {
      setTerminalOutput((prev) => prev + `\n$ ${terminalInput}\nError: Network error`);
      setTerminalInput('');
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const goUp = () => {
    if (currentPath) {
      const parts = currentPath.split('/').filter(Boolean);
      parts.pop();
      setCurrentPath(parts.join('/'));
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <h1 className="text-xl font-bold text-gray-800">Developer Panel</h1>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setShowTerminal(!showTerminal)}
                className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                  showTerminal ? 'bg-purple-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                {showTerminal ? 'Hide Terminal' : 'Show Terminal'}
              </button>
              <Link href="/api/auth/signout" className="text-sm text-blue-600 hover:text-blue-800">Sign Out</Link>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <div className="p-4 border-b border-gray-200 flex items-center gap-4">
            <button
              onClick={goUp}
              disabled={!currentPath}
              className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              ↑ Up
            </button>
            <span className="text-sm font-mono text-gray-600 flex-1 truncate">
              /{currentPath || 'root'}
            </span>
          </div>

          <div className="p-4 border-b border-gray-200">
            <form onSubmit={handleUpload} className="flex items-center gap-4">
              <input
                type="file"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="hidden"
                id="file-upload"
                ref={(el) => { if (el) el.click(); }}
              />
              <label
                htmlFor="file-upload"
                className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 cursor-pointer transition-colors"
              >
                Upload File
              </label>
              {selectedFile && (
                <span className="text-sm text-gray-600">{selectedFile.name}</span>
              )}
              <button
                type="submit"
                disabled={!selectedFile || uploading}
                className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
              >
                {uploading ? 'Uploading...' : 'Confirm'}
              </button>
            </form>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Size</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Modified</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent mx-auto"></div>
                    </td>
                  </tr>
                ) : files.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-gray-500">Directory is empty</td>
                  </tr>
                ) : (
                  files.map((file) => (
                    <tr key={file.path} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{file.isDirectory ? '📁' : '📄'}</span>
                          <span className="font-mono text-sm text-gray-900">{file.name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {file.isDirectory ? 'Directory' : 'File'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {file.size !== undefined ? formatSize(file.size) : '-'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {file.modified ? new Date(file.modified).toLocaleString() : '-'}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          {file.isDirectory ? (
                            <button
                              onClick={() => setCurrentPath(file.path)}
                              className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors"
                            >
                              Open
                            </button>
                          ) : (
                            <button
                              onClick={() => handleDownload(file.path)}
                              className="px-3 py-1 text-sm bg-green-100 text-green-700 rounded hover:bg-green-200 transition-colors"
                            >
                              Download
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(file.path)}
                            className="px-3 py-1 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {showTerminal && (
          <div className="mt-6 bg-gray-900 rounded-xl shadow overflow-hidden">
            <div className="p-4 border-b border-gray-700 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-100">Terminal</h3>
              <button
                onClick={() => setTerminalOutput('')}
                className="px-3 py-1 text-sm bg-gray-700 text-gray-300 rounded hover:bg-gray-600 transition-colors"
              >
                Clear
              </button>
            </div>
            <div className="h-96 overflow-y-auto p-4 font-mono text-sm text-green-300 bg-gray-950">
              <pre className="whitespace-pre-wrap">{terminalOutput || 'Terminal ready. Type a command below.'}</pre>
            </div>
            <div className="p-4 border-t border-gray-700 flex items-center gap-2">
              <span className="text-green-400">$</span>
              <input
                type="text"
                value={terminalInput}
                onChange={(e) => setTerminalInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleTerminal()}
                className="flex-1 bg-gray-800 border-none text-white text-sm px-3 py-2 rounded focus:outline-none"
                placeholder="Enter command..."
                autoFocus
              />
              <button
                onClick={handleTerminal}
                className="px-4 py-2 bg-purple-600 text-white text-sm rounded hover:bg-purple-700 transition-colors"
              >
                Run
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}