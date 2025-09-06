import { Server } from "socket.io";
import { Server as BunEngine } from "@socket.io/bun-engine";

// Type definitions
interface Room {
  p1Choice: string | null;
  p2Choice: string | null;
}

interface Rooms {
  [key: string]: Room;
}

interface GameChoice {
  roomUniqueId: string;
  rpsValue: string;
}

// Room storage
const rooms: Rooms = {};

// Initialize Socket.IO with BunEngine and proper CORS
const io = new Server({
  cors: {
    origin: [
      "http://localhost:3000",
      "http://localhost:3001", 
      "http://127.0.0.1:3000",
      "http://127.0.0.1:3001"
    ],
    methods: ["GET", "POST"],
    credentials: true
  },
  serveClient: true,
  transports: ["websocket", "polling"] // Include both transports
});

const engine = new BunEngine({
  path: "/socket.io/",
  cors: {
    origin: [
      "http://localhost:3000",
      "http://localhost:3001", 
      "http://127.0.0.1:3000",
      "http://127.0.0.1:3001"
    ],
    methods: ["GET", "POST"],
    // allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "access-control-allow-origin"],
    credentials: true
  }
});

io.bind(engine);

// Generate unique room ID
function makeid(length: number): string {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const charactersLength = characters.length;
  let result = '';
  for (let i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * charactersLength));
  }
  return result;
}

// Determine winner
function declareWinner(roomUniqueId: string): void {
  const room = rooms[roomUniqueId];
  if (!room) return;

  const p1Choice = room.p1Choice;
  const p2Choice = room.p2Choice;
  
  if (!p1Choice || !p2Choice) return;

  let winner: string | null = null;
  
  if (p1Choice === p2Choice) {
    winner = "d";
  } else if (p1Choice === "Paper") {
    winner = p2Choice === "Scissor" ? "p2" : "p1";
  } else if (p1Choice === "Rock") {
    winner = p2Choice === "Paper" ? "p2" : "p1";
  } else if (p1Choice === "Scissor") {
    winner = p2Choice === "Rock" ? "p2" : "p1";
  }

  io.sockets.to(roomUniqueId).emit("result", { winner });
  
  // Reset choices
  room.p1Choice = null;
  room.p2Choice = null;
}

// Socket connection handling
io.on("connection", (socket) => {
  console.log("User connected:", socket.id);
  
  try {
    socket.emit("connected", "you are connected");
  } catch (e) {
    console.log("Connection error:", e);
  }

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });

  socket.on("createGame", (data) => {
    console.log("createGame", data);
    const roomUniqueId = makeid(6);
    rooms[roomUniqueId] = {
      p1Choice: null,
      p2Choice: null
    };
    socket.join(roomUniqueId);
    socket.emit("newGame", { roomUniqueId });
  });

  socket.on("joinGame", (data: { roomUniqueId: string }) => {
    if (rooms[data.roomUniqueId]) {
      socket.join(data.roomUniqueId);
      socket.to(data.roomUniqueId).emit("playersConnected", {});
      socket.emit("playersConnected");
    } else {
      socket.emit("error", { message: "Room not found" });
    }
  });

  socket.on("p1Choice", (data: GameChoice) => {
    const room = rooms[data.roomUniqueId];
    if (!room) return;
    
    room.p1Choice = data.rpsValue;
    socket.to(data.roomUniqueId).emit("p1Choice", { rpsValue: data.rpsValue });
    
    if (room.p2Choice) {
      declareWinner(data.roomUniqueId);
    }
  });

  socket.on("p2Choice", (data: GameChoice) => {
    const room = rooms[data.roomUniqueId];
    if (!room) return;
    
    room.p2Choice = data.rpsValue;
    socket.to(data.roomUniqueId).emit("p2Choice", { rpsValue: data.rpsValue });
    
    if (room.p1Choice) {
      declareWinner(data.roomUniqueId);
    }
  });
});

console.log("Server running on port 3000");

export default {
  port: 3000,
  idleTimeout: 30,
  ...engine.handler(),
};