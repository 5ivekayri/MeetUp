import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

export default function Chat({ className = '', socketId, messages = [], onSend, onBurst }) {
  const [draft, setDraft] = useState('');
  const scrollRef = useRef(null);

  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSend?.(draft);
    setDraft('');
    onBurst?.();
  };

  return (
    <section className={`${className} flex h-full flex-col p-6`}> 
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto pr-2">
        {messages.map((msg) => {
          const mine = msg.author === socketId;
          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className={`max-w-[80%] rounded-3xl px-4 py-3 text-sm shadow-lg shadow-rose4/20 ${
                mine ? 'ml-auto bg-rose4 text-white' : 'bg-white/80 text-rose4'
              }`}
            >
              <div className="text-xs text-white/70">
                {mine ? 'Вы' : msg.author.slice(0, 6)} · {new Date(msg.timestamp).toLocaleTimeString()}
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">{msg.text}</p>
            </motion.div>
          );
        })}
      </div>
      <form onSubmit={handleSubmit} className="mt-4 flex items-center gap-3">
        <textarea
          className="glass h-24 flex-1 resize-none rounded-3xl border-none bg-white/80 px-4 py-3 text-sm text-rose4 placeholder:text-rose3/60 focus:outline-none focus:ring-2 focus:ring-rose3"
          placeholder="Поделитесь чувствами…"
          maxLength={2000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="h-12 rounded-full bg-rose4 px-6 text-sm font-semibold text-white shadow-lg shadow-rose4/40"
          type="submit"
        >
          Отправить
        </motion.button>
      </form>
    </section>
  );
}
