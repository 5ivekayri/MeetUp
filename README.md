# MeetUp

Анонимная платформа чатов и голосовых комнат с романтичным вайбом.

## Запуск

```bash
# server
cd server
cp .env.example .env
npm i
npm run dev

# client
cd ../client
echo "VITE_ICE_MODE=p2p" > .env
npm i
npm run dev
```

Клиент: http://localhost:5173  
Сервер: http://localhost:4000
