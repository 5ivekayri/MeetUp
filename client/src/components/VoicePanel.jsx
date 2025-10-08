import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { motion } from 'framer-motion';

const FALLBACK_ICE = [{ urls: 'stun:stun.l.google.com:19302' }];

const VoicePanel = forwardRef(function VoicePanel(
  { className = '', socket, roomId, iceMode = 'p2p' },
  _ref
) {
  const [ready, setReady] = useState(false);
  const [muted, setMuted] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [iceServers, setIceServers] = useState(FALLBACK_ICE);
  const peersRef = useRef(new Map());
  const localStreamRef = useRef(null);
  const audioContainerRef = useRef(null);

  useImperativeHandle(_ref, () => ({}), []);

  useEffect(() => {
    if (!socket) return;
    const handler = async ({ from, data }) => {
      if (!data || from === socket.id) return;
      if (!ready && data.type !== 'hello') {
        return;
      }
      if (data.type === 'hello') {
        if (!ready) return;
        const pc = await ensurePeer(from);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('voice:signal', { roomId, to: from, data: { type: 'offer', sdp: offer } });
      } else if (data.type === 'offer') {
        const pc = await ensurePeer(from);
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('voice:signal', { roomId, to: from, data: { type: 'answer', sdp: answer } });
      } else if (data.type === 'answer') {
        const pc = await ensurePeer(from);
        const desc = new RTCSessionDescription(data.sdp);
        if (!pc.currentRemoteDescription) {
          await pc.setRemoteDescription(desc);
        }
      } else if (data.type === 'candidate') {
        const pc = peersRef.current.get(from);
        if (pc && data.candidate) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
          } catch (err) {
            console.error('ICE candidate error', err);
          }
        }
      }
    };
    socket.on('voice:signal', handler);
    return () => {
      socket.off('voice:signal', handler);
    };
  }, [socket, ready, roomId]);

  useEffect(() => {
    return () => {
      stopVoice();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  const ensurePeer = async (peerId) => {
    if (peersRef.current.has(peerId)) {
      return peersRef.current.get(peerId);
    }
    const pc = new RTCPeerConnection({ iceServers });
    peersRef.current.set(peerId, pc);

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket?.emit('voice:signal', {
          roomId,
          to: peerId,
          data: { type: 'candidate', candidate: event.candidate },
        });
      }
    };

    pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (!stream) return;
      attachRemoteAudio(peerId, stream);
    };

    pc.onconnectionstatechange = () => {
      if (['failed', 'disconnected', 'closed'].includes(pc.connectionState)) {
        detachRemoteAudio(peerId);
        pc.close();
        peersRef.current.delete(peerId);
      }
    };

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    return pc;
  };

  const attachRemoteAudio = (peerId, stream) => {
    if (!audioContainerRef.current) return;
    let audioEl = audioContainerRef.current.querySelector(`audio[data-peer="${peerId}"]`);
    if (!audioEl) {
      audioEl = document.createElement('audio');
      audioEl.dataset.peer = peerId;
      audioEl.autoplay = true;
      audioEl.playsInline = true;
      audioContainerRef.current.appendChild(audioEl);
    }
    audioEl.srcObject = stream;
  };

  const detachRemoteAudio = (peerId) => {
    if (!audioContainerRef.current) return;
    const audioEl = audioContainerRef.current.querySelector(`audio[data-peer="${peerId}"]`);
    if (audioEl) {
      audioEl.srcObject = null;
      audioEl.remove();
    }
  };

  const loadIceServers = async () => {
    if (iceMode !== 'server') {
      setIceServers(FALLBACK_ICE);
      return FALLBACK_ICE;
    }
    try {
      const response = await fetch('http://localhost:4000/ice');
      if (!response.ok) throw new Error('Failed to fetch ICE');
      const data = await response.json();
      const servers = Array.isArray(data.iceServers) && data.iceServers.length > 0 ? data.iceServers : FALLBACK_ICE;
      setIceServers(servers);
      return servers;
    } catch (err) {
      console.warn('ICE fetch failed, fallback to STUN', err);
      setIceServers(FALLBACK_ICE);
      return FALLBACK_ICE;
    }
  };

  const startVoice = async () => {
    if (!socket || ready) return;
    setConnecting(true);
    await loadIceServers();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;
      setReady(true);
      setConnecting(false);
      setMuted(false);
      stream.getAudioTracks().forEach((track) => {
        track.enabled = true;
      });
      socket.emit('voice:signal', { roomId, data: { type: 'hello' } });
    } catch (err) {
      console.error('Microphone access denied', err);
      setConnecting(false);
    }
  };

  const stopVoice = () => {
    setReady(false);
    setMuted(false);
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    peersRef.current.forEach((pc, peerId) => {
      try {
        pc.close();
      } catch (err) {
        console.error(err);
      }
      detachRemoteAudio(peerId);
    });
    peersRef.current.clear();
  };

  const toggleMute = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const enabled = !muted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = enabled;
    });
    setMuted(!muted);
  };

  return (
    <section className={`${className} flex flex-col gap-4 p-6`}>
      <div>
        <h2 className="text-xl font-semibold text-rose4">Голосовой режим</h2>
        <p className="text-sm text-rose3/80">Подключайтесь и делитесь голосом — пускай искры летят!</p>
      </div>
      <div className="flex flex-wrap gap-3">
        {!ready ? (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="rounded-full bg-gradient-to-r from-rose2 to-rose4 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-rose4/30"
            onClick={startVoice}
            disabled={connecting}
          >
            {connecting ? 'Подключаемся…' : 'Подключить голос'}
          </motion.button>
        ) : (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="rounded-full border border-rose3/60 bg-white/50 px-6 py-3 text-sm font-semibold text-rose4"
            onClick={stopVoice}
          >
            Отключить голос
          </motion.button>
        )}
        {ready && (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className={`rounded-full px-6 py-3 text-sm font-semibold shadow-inner ${
              muted ? 'bg-rose1 text-rose3' : 'bg-rose4 text-white'
            }`}
            onClick={toggleMute}
          >
            {muted ? 'Включить микрофон' : 'Выключить микрофон'}
          </motion.button>
        )}
      </div>
      <div className="text-xs uppercase tracking-[0.2em] text-rose3/70">ICE режим: {iceMode}</div>
      <div ref={audioContainerRef} className="hidden" aria-hidden="true" />
    </section>
  );
});

export default VoicePanel;
