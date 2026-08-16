/** In-memory userId → socketId map (one active socket per user). */
const userSocketMap = {};

export function getReceiverSocketId(userId) {
  if (!userId) return undefined;
  return userSocketMap[String(userId)];
}

export function setUserSocket(userId, socketId) {
  userSocketMap[String(userId)] = socketId;
}

export function removeUserSocket(userId) {
  delete userSocketMap[String(userId)];
}

export function getUserSocket(userId) {
  return userSocketMap[String(userId)];
}

export function getOnlineUserIds() {
  return Object.keys(userSocketMap);
}
