import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';

export default function RoomSidebar({
  className = '',
  currentRoom,
  onJoinRoom,
  presets = [],
  onMatchFind,
  onMatchCancel,
  matchStatus,
}) {
  const [customRoom, setCustomRoom] = useState('');

  const buttons = useMemo(
    () =>
      presets.map((room) => ({
        label: `#${room}`,
        value: room,
      })),
    [presets]
  );

  return (
    <aside className={`${className} flex h-full flex-col justify-between gap-6 p-6`}> 
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-rose4">Комнаты</h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {buttons.map((btn) => (
              <motion.button
                key={btn.value}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                className={`rounded-full bg-white/70 px-4 py-2 text-sm font-semibold text-rose4 shadow-inner transition ${
                  currentRoom === btn.value ? 'ring-2 ring-rose3' : ''
                }`}
                onClick={() => onJoinRoom(btn.value)}
              >
                {btn.label}
              </motion.button>
            ))}
          </div>
        </div>
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-rose3/80">Своя комната</h3>
          <div className="mt-3 flex gap-2">
            <input
              className="glass w-full rounded-full border-none bg-white/80 px-4 py-2 text-sm text-rose4 placeholder:text-rose3/60 focus:outline-none focus:ring-2 focus:ring-rose3"
              placeholder="Введите название"
              value={customRoom}
              onChange={(e) => setCustomRoom(e.target.value)}
            />
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="rounded-full bg-rose3 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-rose3/40"
              onClick={() => {
                if (!customRoom.trim()) return;
                onJoinRoom(customRoom.trim());
                setCustomRoom('');
              }}
            >
              Войти
            </motion.button>
          </div>
        </div>
      </div>
      <div className="space-y-4">
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="flex w-full items-center justify-center rounded-full bg-gradient-to-r from-rose3 to-rose4 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-rose4/40"
          onClick={onMatchFind}
          disabled={matchStatus === 'searching'}
        >
          {matchStatus === 'searching' ? 'Ищем пару…' : 'Найти собеседника 1×1'}
        </motion.button>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="flex w-full items-center justify-center rounded-full border border-rose3/60 bg-white/40 px-4 py-3 text-sm font-semibold text-rose4"
          onClick={onMatchCancel}
        >
          Отменить поиск
        </motion.button>
      </div>
    </aside>
  );
}
