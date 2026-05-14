import { io, Socket } from 'socket.io-client';

const socket: Socket = io(`http://${window.location.hostname}:3001`);

export default socket;
