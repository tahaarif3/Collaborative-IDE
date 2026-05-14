import { useState, useRef, useCallback, useEffect } from 'react'
import { 
  Files, 
  Play, 
  Share2, 
  Settings, 
  Search, 
  GitBranch, 
  Blocks,
  FileJson,
  FileCode,
  FileText,
  ChevronRight,
  Terminal,
  Loader2,
  Plus,
  FolderOpen,
  CheckCircle2,
  RotateCcw,
  Database
} from 'lucide-react'
import Editor from './components/Editor'
import socket from './socket'

import ErrorBoundary from './components/ErrorBoundary'

interface User {
  name: string;
  color: string;
}

interface File {
  id: string;
  name: string;
  language: string;
  handle?: FileSystemFileHandle;
}

function App() {
  const [users, setUsers] = useState<User[]>([]);
  const [status, setStatus] = useState<'connected' | 'disconnected'>('disconnected');
  const [dbStatus, setDbStatus] = useState<'online' | 'offline'>('offline');
  const [output, setOutput] = useState<string>('Run code to see output...');
  const [isRunning, setIsRunning] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [activeFileId, setActiveFileId] = useState<string>('');
  const [isCreatingFile, setIsCreatingFile] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [isSaved, setIsSaved] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [editorContent, setEditorContent] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const editorRef = useRef<any>(null);

  const activeFile = files.find(f => f.id === activeFileId);

  const fetchFiles = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await fetch(`http://${window.location.hostname}:3001/api/files`);

      if (!response.ok) {
        if (response.status === 503) {
          throw new Error('Server is up, but Database is unreachable');
        }
        throw new Error('Database connection failed');
      }

      const data = await response.json();
      console.log('Database Response:', data);
      
      setFiles(data.map((f: any) => ({
        id: f._id,
        name: f.name,
        language: f.language
      })));
      setDbStatus('online');
    } catch (err) {
      console.error('Failed to fetch files:', err);
      setDbStatus('offline');
      if (err instanceof Error && err.message === 'Server is up, but Database is unreachable') {
        setError(err.message);
      } else {
        setError('Could not connect to Database');
      }
    } finally {
      setIsLoading(false);
      setIsInitialLoad(false);
    }
  }, []);

  useEffect(() => {
    fetchFiles();
    
    socket.on('connect_error', (err) => {
      console.error('Socket.io connection error:', err.message);
    });

    socket.on('files-updated', (updatedFiles: File[]) => {
      // Also strictly update from socket events
      setFiles(updatedFiles);
    });

    return () => {
      socket.off('files-updated');
    };
  }, [fetchFiles]);

  useEffect(() => {
    if (files.length > 0 && !activeFileId) {
      setActiveFileId(files[0].id);
    }
  }, [files, activeFileId]);

  const setUsersCallback = useCallback((newUsers: User[]) => {
    setUsers(newUsers);
  }, []);

  const setStatusCallback = useCallback((newStatus: 'connected' | 'disconnected') => {
    setStatus(newStatus);
  }, []);

  const getLanguageFromExtension = (fileName: string) => {
    if (fileName.endsWith('.py')) return 'python';
    if (fileName.endsWith('.js')) return 'javascript';
    if (fileName.endsWith('.ts') || fileName.endsWith('.tsx')) return 'typescript';
    if (fileName.endsWith('.json')) return 'json';
    return 'plaintext';
  };

  const handleSave = async () => {
    if (!activeFileId || !editorRef.current) return;

    try {
      const content = editorRef.current.getValue();
      const response = await fetch(`http://${window.location.hostname}:3001/api/files/${activeFileId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content })
      });
      
      if (response.ok) {
        setIsSaved(true);
        setTimeout(() => setIsSaved(false), 2000);
      }
    } catch (err) {
      console.error('Failed to save file:', err);
    }
  };

  const handleRun = async () => {
    if (!editorRef.current || !activeFile) return;
    
    setIsRunning(true);
    setOutput('Executing code...');
    
    const code = editorRef.current.getValue();
    
    try {
      const response = await fetch(`http://${window.location.hostname}:3001/api/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code,
          language: activeFile.language
        }),
      });
      
      const data = await response.json();
      setOutput(data.output);
    } catch (error) {
      setOutput(`Error: ${error instanceof Error ? error.message : 'Failed to connect to execution server'}`);
    } finally {
      setIsRunning(false);
    }
    };

    const handleCreateFile = async (e: React.KeyboardEvent) => {    if (e.key === 'Enter' && newFileName.trim()) {
      try {
        const response = await fetch(`http://${window.location.hostname}:3001/api/files`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            name: newFileName.trim(),
            language: getLanguageFromExtension(newFileName.trim())
          })
        });
        
        if (response.ok) {
          const newFile = await response.json();
          const mappedFile = {
            id: newFile._id,
            name: newFile.name,
            language: newFile.language
          };
          setFiles(prev => [...prev, mappedFile]);
          setActiveFileId(mappedFile.id);
          setNewFileName('');
          setIsCreatingFile(false);
        }
      } catch (err) {
        console.error('Failed to create file:', err);
      }
    } else if (e.key === 'Escape') {
      setIsCreatingFile(false);
      setNewFileName('');
    }
  };

  const getFileIcon = (fileName: string) => {
    if (fileName.endsWith('.json')) return <FileJson className="w-4 h-4 text-yellow-400" />;
    if (fileName.endsWith('.tsx') || fileName.endsWith('.ts') || fileName.endsWith('.js')) 
      return <FileCode className="w-4 h-4 text-blue-400" />;
    return <FileText className="w-4 h-4 text-slate-400" />;
  };

  const handleFileClick = (fileId: string) => {
    console.log('File Clicked:', fileId);
    setActiveFileId(fileId);
  };

  useEffect(() => {
    if (!activeFileId) return;

    const fetchFileContent = async () => {
      try {
        setIsLoading(true);
        const response = await fetch(`http://${window.location.hostname}:3001/api/files/${activeFileId}`);
        if (!response.ok) throw new Error('Failed to fetch file content');
        
        const data = await response.json();
        setEditorContent(data.content);
        setIsLoading(false);
        console.log('Successfully fetched content for:', activeFileId);
      } catch (err) {
        console.error('Error fetching file content:', err);
        setIsLoading(false);
      }
    };

    fetchFileContent();
  }, [activeFileId]);

  return (
    <div className="flex h-screen w-full bg-[#1e1e1e] text-slate-300 overflow-hidden font-sans">
      {/* Activity Bar */}
      <div className="w-12 bg-[#333333] flex flex-col items-center py-4 gap-4 border-r border-slate-800">
        <Files className="w-6 h-6 text-slate-100 cursor-pointer" />
        <Search className="w-6 h-6 hover:text-slate-100 cursor-pointer transition-colors" />
        <GitBranch className="w-6 h-6 hover:text-slate-100 cursor-pointer transition-colors" />
        <Blocks className="w-6 h-6 hover:text-slate-100 cursor-pointer transition-colors" />
        <div className="flex-1" />
        <Settings className="w-6 h-6 hover:text-slate-100 cursor-pointer transition-colors" />
      </div>

      {/* Side Bar */}
      <div className="w-64 bg-[#252526] flex flex-col border-r border-slate-800">
        <div className="p-3 text-[11px] uppercase tracking-wider font-bold text-slate-500 flex justify-between items-center">
          Explorer
          <div className="flex items-center gap-2">
            <Plus 
              className="w-4 h-4 cursor-pointer hover:text-slate-100 transition-colors" 
              onClick={() => setIsCreatingFile(true)}
              title="New File"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          <div className="flex items-center gap-1 px-4 py-1 text-slate-100 font-bold text-xs bg-slate-800/30">
            <ChevronRight className="w-3 h-3 rotate-90" />
            COLLABORATIVE-EDITOR
          </div>
          <div className="pl-6 pt-1">
            {isInitialLoad ? (
              <div className="flex items-center gap-2 px-4 py-2 text-[10px] text-slate-500 italic animate-pulse">
                <Loader2 className="w-3 h-3 animate-spin" />
                Connecting...
              </div>
            ) : error ? (
              <div className="px-4 py-2 text-rose-400 text-[10px] bg-rose-500/10 border border-rose-500/20 rounded mx-2 mb-4 flex flex-col gap-2">
                <span>{error}</span>
                <button 
                  onClick={fetchFiles}
                  disabled={isLoading}
                  className="flex items-center justify-center gap-1 bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-50 transition-colors py-1 rounded border border-rose-500/30 w-full"
                >
                  {isLoading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <RotateCcw className="w-3 h-3" />
                  )}
                  Retry Connection
                </button>
              </div>
            ) : (
              <>
                {files.length === 0 && !isCreatingFile && (
                  <button 
                    onClick={() => setIsCreatingFile(true)}
                    className="flex items-center gap-2 px-4 py-2 mt-2 mx-2 text-xs text-blue-400 hover:bg-blue-500/10 border border-blue-500/20 rounded transition-colors w-[calc(100%-1rem)]"
                  >
                    <Plus className="w-3 h-3" />
                    Create New File
                  </button>
                )}
                {files.map(file => (
                  <FileItem 
                    key={file.id}
                    icon={getFileIcon(file.name)} 
                    name={file.name} 
                    active={activeFileId === file.id} 
                    onClick={() => handleFileClick(file.id)}
                  />
                ))}
              </>
            )}
            {isCreatingFile && (
              <div className="flex items-center gap-2 px-2 py-1 text-xs">
                <FileText className="w-4 h-4 text-slate-400" />
                <input 
                  autoFocus
                  className="bg-slate-800 text-slate-100 outline-none border border-blue-500 rounded px-1 w-full"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  onKeyDown={handleCreateFile}
                  onBlur={() => setIsCreatingFile(false)}
                />
              </div>
            )}
          </div>
          
          <div className="mt-8 px-4">
            <h3 className="text-[11px] uppercase tracking-wider font-bold text-slate-500 mb-2">Collaborators</h3>
            <ul className="space-y-1">
              {users.map((user, index) => (
                <li key={index} className="flex items-center gap-2 text-xs">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: user.color }}></span>
                  {user.name}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        <header className="h-12 bg-[#2d2d2d] flex justify-between items-center px-4 border-b border-slate-800 select-none">
          <div className="flex items-center gap-4 h-full">
            {activeFile && (
              <div className="flex items-center gap-2 h-full border-b-2 border-blue-500 px-3 bg-[#1e1e1e]">
                {getFileIcon(activeFile.name)}
                <span className="text-xs text-slate-100">{activeFile.name}</span>
              </div>
            )}
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-[10px] ${status === 'connected' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${status === 'connected' ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`}></span>
              {status.toUpperCase()}
            </div>
            {isSaved && (
              <div className="flex items-center gap-1 text-[10px] text-emerald-500 animate-in fade-in slide-in-from-left-2">
                <CheckCircle2 className="w-3 h-3" />
                SAVED TO DISK
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={handleRun}
              disabled={isRunning || !activeFile}
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:hover:bg-emerald-600 text-white px-3 py-1 rounded text-xs font-medium transition-colors"
            >
              {isRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 fill-current" />}
              Run
            </button>
            <button className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-white px-3 py-1 rounded text-xs font-medium transition-colors">
              <Share2 className="w-3 h-3" />
              Share
            </button>
          </div>
        </header>

        {/* Editor and Terminal Split */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0">
            {!activeFileId ? (
              <div className="flex flex-col items-center justify-center h-full bg-[#1e1e1e] text-slate-400 p-8 text-center">
                <div className="w-16 h-16 bg-blue-500/10 rounded-2xl flex items-center justify-center mb-6">
                  <FileCode className="w-8 h-8 text-blue-500" />
                </div>
                <h1 className="text-2xl font-bold text-slate-100 mb-2">Welcome to Collaborative IDE</h1>
                <p className="text-sm max-w-md mb-8">
                  Get started by creating a new file in the collaborative workspace.
                </p>
                <div className="flex gap-4">
                  <button 
                    onClick={() => setIsCreatingFile(true)}
                    className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-6 py-2.5 rounded-lg text-sm font-medium transition-all shadow-lg shadow-blue-600/20"
                  >
                    <Plus className="w-4 h-4" />
                    New Collaborative File
                  </button>
                </div>
              </div>
            ) : (
              <ErrorBoundary key={activeFileId}>
                <Editor 
                  onUsersUpdate={setUsersCallback} 
                  onStatusUpdate={setStatusCallback} 
                  editorRef={editorRef}
                  roomId={activeFileId}
                  language={activeFile?.language}
                  onSave={handleSave}
                  value={editorContent}
                />
              </ErrorBoundary>
            )}
          </div>
          
          {/* Terminal / Output Pane */}
          <div className="h-48 bg-[#1e1e1e] border-t border-slate-800 flex flex-col">
            <div className="flex items-center gap-2 px-4 py-1.5 bg-[#252526] text-[11px] uppercase tracking-wider font-bold text-slate-400 border-b border-slate-800">
              <Terminal className="w-3 h-3" />
              Output
            </div>
            <div className="flex-1 p-4 font-mono text-xs overflow-auto whitespace-pre-wrap text-slate-300">
              {output}
            </div>
          </div>
        </div>

        {/* Status Bar */}
        <footer className="h-6 bg-blue-600 text-white flex justify-between items-center px-3 text-[11px] font-medium">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <GitBranch className="w-3 h-3" />
              main*
            </div>
            <div className="flex items-center gap-1.5 border-l border-white/20 pl-4">
              <Database className="w-3 h-3" />
              <span>DB:</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${dbStatus === 'online' ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'}`}>
                {dbStatus === 'online' ? 'Online' : 'Offline'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div>Ln 1, Col 1</div>
            <div>Spaces: 2</div>
            <div>UTF-8</div>
            <div className="capitalize">{activeFile?.language || 'Plain Text'}</div>
          </div>
        </footer>
      </div>
    </div>
  )
}

function FileItem({ icon, name, active = false, onClick }: { icon: React.ReactNode, name: string, active?: boolean, onClick: () => void }) {
  return (
    <div 
      onClick={onClick}
      className={`flex items-center gap-2 px-2 py-1 cursor-pointer transition-colors text-xs ${active ? 'bg-blue-500/20 text-blue-400' : 'hover:bg-slate-800'}`}
    >
      {icon}
      <span>{name}</span>
    </div>
  )
}

export default App
