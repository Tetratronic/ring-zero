"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiFetch, isLoggingOut, onSessionRefreshed } from "@/lib/api-client";
import type { SessionUser } from "@/lib/auth";
import { createRealtimeSocket, type RealtimeSocket } from "@/lib/realtime-socket";

type RealtimeContextValue = {
  socket: RealtimeSocket | null;
  user: SessionUser | null;
  refreshUser: () => Promise<void>;
};

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export function RealtimeProvider({
  children,
  initialUser,
}: {
  children: ReactNode;
  initialUser: SessionUser;
}) {
  const [session, setSession] = useState<{ base: SessionUser; user: SessionUser | null }>({
    base: initialUser,
    user: initialUser,
  });
  const user = session.base === initialUser ? session.user : initialUser;
  if (session.base !== initialUser) {
    setSession({ base: initialUser, user: initialUser });
  }

  const userId = user?.id;
  const [connection, setConnection] = useState<{
    userId: string;
    socket: RealtimeSocket;
  } | null>(null);
  const socket = connection && connection.userId === userId ? connection.socket : null;
  if (connection && connection.userId !== userId) {
    setConnection(null);
  }

  const refreshUser = useCallback(async () => {
    try {
      const response = await apiFetch("/auth/me");
      if (!response.ok && response.status !== 401) return;
      const user = response.ok ? ((await response.json()) as SessionUser) : null;
      setSession((current) =>
        current.base === initialUser ? { base: initialUser, user } : current,
      );
    } catch {
      // Keep the current state; a subsequent navigation or retry can recover.
    }
  }, [initialUser]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setConnection({ userId, socket: createRealtimeSocket() });
    });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (!socket) return;
    const controller = new AbortController();
    let recovering = false;
    let retried = false;
    const onConnect = () => {
      retried = false;
    };
    const recover = async (forceReconnect = false) => {
      if (isLoggingOut() || recovering || (retried && !forceReconnect)) return;
      recovering = true;
      retried = true;
      // Refresh the access cookie (if expired) and reconnect with a fresh handshake token.
      try {
        const res = await apiFetch("/auth/me", { signal: controller.signal });
        if (
          res.ok &&
          (await res.json()).id === userId &&
          !controller.signal.aborted &&
          !isLoggingOut()
        ) {
          if (forceReconnect) socket.disconnect();
          socket.connect();
        }
      } catch {
        retried = false;
      } finally {
        recovering = false;
      }
    };
    const onError = (error: Error) => {
      if (error.message === "Unauthorized") void recover();
    };
    const onDisconnect = (reason: string) => {
      if (reason === "io server disconnect") void recover();
    };
    const unsubscribeRefresh = onSessionRefreshed(() => {
      void recover(true);
    });
    socket.on("connect", onConnect);
    socket.on("connect_error", onError);
    socket.on("disconnect", onDisconnect);
    socket.connect();
    return () => {
      controller.abort();
      unsubscribeRefresh();
      socket.off("connect", onConnect);
      socket.off("connect_error", onError);
      socket.off("disconnect", onDisconnect);
      socket.disconnect();
    };
  }, [socket, userId]);

  const value = useMemo<RealtimeContextValue>(
    () => ({ socket, user, refreshUser }),
    [socket, user, refreshUser],
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const realtime = useContext(RealtimeContext);
  if (realtime === null) throw new Error("useRealtime must be used within RealtimeProvider.");
  return realtime;
}
