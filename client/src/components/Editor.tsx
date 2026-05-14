import React, { useEffect, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import type { OnMount } from '@monaco-editor/react';
import socket from '../socket';
import * as Y from 'yjs';
import { MonacoBinding } from 'y-monaco';
import {
  Awareness,
  applyAwarenessUpdate,
  encodeAwarenessUpdate,
} from 'y-protocols/awareness';
import { Loader2 } from 'lucide-react';

interface User {
  name: string;
  color: string;
}

interface EditorProps {
  onUsersUpdate?: (users: User[]) => void;
  onStatusUpdate?: (status: 'connected' | 'disconnected') => void;
  editorRef?: React.MutableRefObject<any>;
  roomId: string;
  language?: string;
  onSave?: () => void;
  value?: string;
}

const IDEEditor: React.FC<EditorProps> = ({ 
  onUsersUpdate, 
  onStatusUpdate, 
  editorRef, 
  roomId, 
  language = 'typescript',
  onSave,
  value
}) => {
  const [isEditorReady, setIsEditorReady] = useState(false);
  const [isContentLoading, setIsContentLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const internalEditorRef = useRef<any>(null);
  const bindingRef = useRef<MonacoBinding | null>(null);

  const handleEditorDidMount: OnMount = (editor) => {
    console.log('Monaco Editor mounted');
    internalEditorRef.current = editor;
    if (editorRef) editorRef.current = editor;
    
    // Bind Ctrl+S
    editor.addCommand(window.monaco.KeyMod.CtrlCmd | window.monaco.KeyCode.KeyS, () => {
      onSave?.();
    });

    setIsEditorReady(true);
  };

  useEffect(() => {
    if (!isEditorReady || !internalEditorRef.current) return;

    let cleanup: (() => void) | undefined;

    const initialize = async () => {
      try {
        console.log(`Initializing Yjs for room: ${roomId}`);
        const ydoc = new Y.Doc();
        const ytext = ydoc.getText('monaco');
        const awareness = new Awareness(ydoc);

        // Initial content sync from props if Yjs is empty
        if (ytext.length === 0 && value) {
          ytext.insert(0, value);
        }

        awareness.setLocalStateField('user', {
        name: 'User ' + Math.floor(Math.random() * 100),
        color: '#' + Math.floor(Math.random()*16777215).toString(16)
      });

      const handleConnect = () => {
        socket.emit('join-room', roomId);
        onStatusUpdate?.('connected');
      };
      const handleDisconnect = () => onStatusUpdate?.('disconnected');
      const handleInit = (state: ArrayBuffer) => Y.applyUpdate(ydoc, new Uint8Array(state));
      const handleUpdate = (update: ArrayBuffer) => Y.applyUpdate(ydoc, new Uint8Array(update));
      const handleAwareness = (update: ArrayBuffer) =>
        applyAwarenessUpdate(awareness, new Uint8Array(update), socket.id);

      socket.on('connect', handleConnect);
      socket.on('disconnect', handleDisconnect);
      socket.on('init', handleInit);
      socket.on('update', handleUpdate);
      socket.on('awareness', handleAwareness);

      if (socket.connected) handleConnect();

      ydoc.on('update', (update) => {
        socket.emit('update', { roomId, update });
      });

      const awarenessHandler = ({ added, updated, removed }: any) => {
        const changedClients = added.concat(updated).concat(removed);
        const update = encodeAwarenessUpdate(awareness, changedClients);
        socket.emit('awareness', { roomId, update });

        const states = awareness.getStates();
        const userList: User[] = [];
        states.forEach((state) => {
          if (state.user) userList.push(state.user as User);
        });
        onUsersUpdate?.(userList);
      };

      awareness.on('update', awarenessHandler);

      const model = internalEditorRef.current?.getModel();
      if (model) {
        bindingRef.current = new MonacoBinding(ytext, model, new Set([internalEditorRef.current]), awareness);
      }

      cleanup = () => {
        console.log(`Cleaning up room: ${roomId}`);
        socket.off('connect', handleConnect);
        socket.off('disconnect', handleDisconnect);
        socket.off('init', handleInit);
        socket.off('update', handleUpdate);
        socket.off('awareness', handleAwareness);
        if (bindingRef.current) {
          bindingRef.current.destroy();
          bindingRef.current = null;
        }
        ydoc.destroy();
        awareness.off('update', awarenessHandler);
      };
    } catch (err) {
      console.error('Initialization error:', err);
    }
  };

  initialize();

  return () => {
    if (cleanup) cleanup();
  };
}, [isEditorReady, roomId]);

return (
  <div className="h-full w-full bg-[#1e1e1e]">
    {error ? (
      <div className="flex flex-col items-center justify-center h-full text-slate-400 font-mono p-8 text-center">
        <div className="text-rose-500 mb-4 font-bold">Error Loading File</div>
        <div className="text-xs mb-6 max-w-xs">{error}</div>
        <button 
          onClick={() => window.location.reload()}
          className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-4 py-2 rounded text-xs border border-slate-700 transition-colors"
        >
          Try Again
        </button>
      </div>
    ) : isContentLoading ? (
      <div className="flex flex-col items-center justify-center h-full text-slate-400 font-mono gap-4">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
        <div className="text-sm">Fetching document content...</div>
      </div>
    ) : (
      <Editor
        height="100%"
        width="100%"
        language={language}
        value={value}
        defaultValue="// Start collaborating..."
        theme="vs-dark"
        onMount={handleEditorDidMount}
        loading={<div className="flex items-center justify-center h-full text-slate-400 font-mono">Loading Monaco Editor...</div>}
        options={{
          minimap: { enabled: true },
          fontSize: 14,
          automaticLayout: true,
          padding: { top: 16 },
          scrollBeyondLastLine: false,
        }}
      />
    )}
  </div>
);
};

export default IDEEditor;
