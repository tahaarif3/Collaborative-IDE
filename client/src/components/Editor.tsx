import React, { useEffect, useRef, useState } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { io, Socket } from 'socket.io-client';
import * as Y from 'yjs';
import { QuillBinding } from 'y-quill';
import { Awareness } from 'y-protocols/awareness';

const socket: Socket = io('http://localhost:3001');

interface User {
  name: string;
  color: string;
}

interface EditorProps {
  onUsersUpdate?: (users: User[]) => void;
  onStatusUpdate?: (status: 'connected' | 'disconnected') => void;
}

const Editor: React.FC<EditorProps> = ({ onUsersUpdate, onStatusUpdate }) => {
  const quillRef = useRef<ReactQuill>(null);
  const isInitialized = useRef(false);

  useEffect(() => {
    if (isInitialized.current) return;
    isInitialized.current = true;

    // 1. Initialize Yjs Doc & Awareness
    const ydoc = new Y.Doc();
    const ytext = ydoc.getText('quill');
    const awareness = new Awareness(ydoc);

    // Set local awareness state (user info)
    const colors = ['#f783ac', '#748ffc', '#3bc9db', '#69db7c', '#fcc419', '#ffa94d'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];
    const localUser = {
      name: 'User ' + Math.floor(Math.random() * 100),
      color: randomColor
    };
    awareness.setLocalStateField('user', localUser);

    // 2. Setup Socket.io synchronization
    socket.on('connect', () => {
      console.log('Connected to server');
      socket.emit('join-room', 'default-room');
      onStatusUpdate?.('connected');
    });

    socket.on('disconnect', () => {
      onStatusUpdate?.('disconnected');
    });

    // Handle initial state sync
    socket.on('init', (state: ArrayBuffer) => {
      Y.applyUpdate(ydoc, new Uint8Array(state));
    });

    // Handle document updates
    socket.on('update', (update: ArrayBuffer) => {
      Y.applyUpdate(ydoc, new Uint8Array(update));
    });

    // Handle awareness updates
    socket.on('awareness', (update: ArrayBuffer) => {
      Awareness.applyAwarenessUpdate(awareness, new Uint8Array(update), socket.id);
    });

    // Send local document updates
    ydoc.on('update', (update) => {
      socket.emit('update', { roomId: 'default-room', update });
    });

    // Send local awareness updates
    awareness.on('update', ({ added, updated, removed }) => {
      const changedClients = added.concat(updated).concat(removed);
      const update = Awareness.encodeAwarenessUpdate(awareness, changedClients);
      socket.emit('awareness', { roomId: 'default-room', update });

      // Update users list for UI
      const states = awareness.getStates();
      const userList: User[] = [];
      states.forEach((state) => {
        if (state.user) {
          userList.push(state.user as User);
        }
      });
      onUsersUpdate?.(userList);
    });

    // 3. Bind Yjs to Quill
    const editor = quillRef.current?.getEditor();
    if (editor) {
      new QuillBinding(ytext, editor, awareness);
    }

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('init');
      socket.off('update');
      socket.off('awareness');
      ydoc.destroy();
    };
  }, [onUsersUpdate, onStatusUpdate]);

  return (
    <div className="editor-container">
      <ReactQuill 
        ref={quillRef}
        theme="snow" 
        placeholder="Start collaborating..."
      />
    </div>
  );
};

export default Editor;
