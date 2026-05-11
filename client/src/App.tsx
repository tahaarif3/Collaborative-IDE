import { useState } from 'react'
import './App.css'
import Editor from './components/Editor'

interface User {
  name: string;
  color: string;
}

function App() {
  const [users, setUsers] = useState<User[]>([]);
  const [status, setStatus] = useState<'connected' | 'disconnected'>('disconnected');

  return (
    <div className="App">
      <header className="App-header">
        <div className="header-content">
          <h1>Collaborative Editor</h1>
          <div className="status-badge">
            <span className={`status-dot ${status}`}></span>
            {status.charAt(0).toUpperCase() + status.slice(1)}
          </div>
        </div>
      </header>
      
      <div className="main-content">
        <aside className="sidebar">
          <h3>Active Users</h3>
          <ul className="user-list">
            {users.map((user, index) => (
              <li key={index} style={{ borderLeft: `4px solid ${user.color}` }}>
                {user.name}
              </li>
            ))}
          </ul>
        </aside>

        <main className="editor-wrapper">
          <Editor 
            onUsersUpdate={setUsers} 
            onStatusUpdate={setStatus} 
          />
        </main>
      </div>
    </div>
  )
}

export default App
