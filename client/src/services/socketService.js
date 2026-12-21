import { io } from "socket.io-client";

const SOCKET_URL =
  import.meta.env.VITE_SERVER_URL || "http://localhost:5000";

let socket = null;

// Subscribers notified whenever the active socket instance connects or disconnects
const listeners = new Set();

const notifySocketChange = () => {
  for (const listener of listeners) {
    listener(socket);
  }
};

export const onSocketChange = (listener) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const connectSocket = (token) => {
  if (!token) return null;

  // Reuse existing connection if already connected with the same token
  if (socket?.connected && socket.auth?.token === token) {
    return socket;
  }

  // Tear down any previous socket before opening a fresh authenticated one
  if (socket) {
    socket.disconnect();
  }

  socket = io(SOCKET_URL, {
    auth: {
      token,
    },
    autoConnect: true,
  });

  socket.on("connect", () => {
    console.log("Socket connected:", socket.id);
  });

  socket.on("connect_error", (error) => {
    console.error("Socket connection error:", error.message);
  });

  notifySocketChange();
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
    notifySocketChange();
  }
};

export const getSocket = () => socket;
