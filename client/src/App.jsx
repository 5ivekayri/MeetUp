import { useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { motion } from 'framer-motion';
import RoomSidebar from './components/RoomSidebar.jsx';
import Chat from './components/Chat.jsx';
import VoicePanel from './components/VoicePanel.jsx';
import EmojiConfetti from './components/EmojiConfetti.jsx';

const SOCKET_URL = 'http://localhost:4000';
const PRESET_ROOMS = ['lobby', 'coffee', 'romance', 'music', 'movies'];

export default function App() {
  const [socket, setSocket] = useState(null);
  const [status, setStatus] = useState('connecting');
  const [currentRoom, setCurrentRoom] = useState('lobby');
  const [messages, setMessages] = useState({});
  const [presence, setPresence] = useState({});
  const [matchStatus, setMatchStatus] = useState('idle');
  const confettiRef = useRef(null);

  useEffect(() => {
    const s = io(SOCKET_URL, { transports: ['websocket'] });
    setSocket(s);

    s.on('connect', () => {
      setStatus('connected');
      s.emit('room:join', { roomId: currentRoom });
    });

    s.on('disconnect', () => {
      setStatus('disconnected');
    });

    s.on('room:history', ({ roomId, history }) => {
      setMessages((prev) => ({ ...prev, [roomId]: history }));
    });

    s.on('msg:new', (msg) => {
      setMessages((prev) => {
        const existing = prev[msg.roomId] || [];
        return {
          ...prev,
          [msg.roomId]: [...existing, msg].slice(-200),
        };
      });
    });

    s.on('room:presence', ({ roomId, count, users }) => {
      setPresence((prev) => ({ ...prev, [roomId]: { count, users } }));
    });

    s.on('match:waiting', () => setMatchStatus('searching'));
    s.on('match:cancelled', () => setMatchStatus('idle'));
    s.on('match:paired', ({ roomId }) => {
      setMatchStatus('paired');
      setCurrentRoom(roomId);
      s.emit('room:join', { roomId });
      confettiRef.current?.burst();
    });

    return () => {
      s.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!socket || status !== 'connected') return;
    socket.emit('room:join', { roomId: currentRoom });
    return () => {
      socket.emit('room:leave', { roomId: currentRoom });
    };
  }, [socket, currentRoom, status]);

  const currentPresence = presence[currentRoom] || { count: 0, users: [] };
  const currentMessages = messages[currentRoom] || [];

  const floatingOrbs = useMemo(
    () =>
      Array.from({ length: 6 }).map((_, idx) => ({
        id: idx,
        size: 140 + Math.random() * 180,
        top: Math.random() * 80,
        left: Math.random() * 80,
        delay: Math.random() * 4,
      })),
    []
  );

  const handleSendMessage = (text) => {
    if (!socket) return;
    socket.emit('msg:send', { roomId: currentRoom, text });
  };

  const handleMatchFind = () => {
    if (!socket) return;
    socket.emit('match:find');
  };

  const handleMatchCancel = () => {
    if (!socket) return;
    socket.emit('match:cancel');
  };

  const presenceLabel = `${currentPresence.count} онлайн`;

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 -z-10 overflow-hidden">
        {floatingOrbs.map((orb) => (
          <motion.div
            key={orb.id}
            className="absolute rounded-full bg-white/20 blur-3xl"
            style={{ width: orb.size, height: orb.size, top: `${orb.top}%`, left: `${orb.left}%` }}
            animate={{
              y: [0, -20, 0],
              x: [0, 10, -10, 0],
              opacity: [0.4, 0.8, 0.4],
            }}
            transition={{
              duration: 12 + orb.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ))}
      </div>
      <div className="relative z-10 flex min-h-screen flex-col px-6 py-8 sm:px-10">
        <header className="glass mb-6 flex flex-col gap-4 px-6 py-4 text-rose4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">MeetUp</h1>
            <p className="text-sm text-rose3/80">Анонимные тексты и голоса, романтичные вибрации</p>
          </div>
          <div className="flex flex-col items-start gap-2 text-sm sm:items-end">
            <span className="rounded-full bg-white/50 px-3 py-1 font-semibold text-rose4 shadow-inner">
              Статус: {status === 'connected' ? 'онлайн' : 'офлайн'}
            </span>
            <span className="rounded-full bg-white/40 px-3 py-1 text-rose3">
              Комната: {currentRoom}
            </span>
            <span className="rounded-full bg-white/30 px-3 py-1 text-rose3/80">{presenceLabel}</span>
          </div>
        </header>
        <main className="grid flex-1 gap-6 lg:grid-cols-[320px_1fr]">
          <RoomSidebar
            className="glass"
            currentRoom={currentRoom}
            onJoinRoom={setCurrentRoom}
            presets={PRESET_ROOMS}
            onMatchFind={handleMatchFind}
            onMatchCancel={handleMatchCancel}
            matchStatus={matchStatus}
          />
          <div className="flex flex-col gap-6">
            <Chat
              className="glass flex-1"
              socketId={socket?.id}
              messages={currentMessages}
              onSend={handleSendMessage}
              onBurst={() => confettiRef.current?.burst()}
            />
            <VoicePanel
              className="glass"
              socket={socket}
              roomId={currentRoom}
              iceMode={import.meta.env.VITE_ICE_MODE || 'p2p'}
            />
          </div>
        </main>
      </div>
      <EmojiConfetti ref={confettiRef} />
    </div>
  );
}
