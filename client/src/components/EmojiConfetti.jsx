import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const EMOJIS = ['💘', '💞', '💖', '✨', '💟', '💓', '🌹', '🥂', '🎀', '🫶'];

const EmojiConfetti = forwardRef(function EmojiConfetti(_props, ref) {
  const [particles, setParticles] = useState([]);
  const counterRef = useRef(0);

  const spawn = (count = 1) => {
    setParticles((prev) => [
      ...prev,
      ...Array.from({ length: count }).map(() => {
        counterRef.current += 1;
        const id = counterRef.current;
        return {
          id,
          emoji: EMOJIS[Math.floor(Math.random() * EMOJIS.length)],
          left: Math.random() * 100,
          size: 30 + Math.random() * 24,
          duration: 5 + Math.random() * 3,
        };
      }),
    ]);
  };

  useImperativeHandle(ref, () => ({
    burst: () => spawn(12),
  }));

  useEffect(() => {
    const interval = setInterval(() => spawn(3), 4000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAnimationComplete = (id) => {
    setParticles((prev) => prev.filter((item) => item.id !== id));
  };

  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 800;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      <AnimatePresence>
        {particles.map((particle) => (
          <motion.span
            key={particle.id}
            className="emoji absolute"
            style={{
              left: `${particle.left}%`,
              bottom: '-5%',
              fontSize: particle.size,
            }}
            initial={{ y: 0, opacity: 0 }}
            animate={{
              y: [-20, -viewportHeight],
              opacity: [0.4, 1, 0],
              rotate: [0, 90, -90, 0],
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: particle.duration, ease: 'easeInOut' }}
            onAnimationComplete={() => handleAnimationComplete(particle.id)}
          >
            {particle.emoji}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
});

export default EmojiConfetti;
