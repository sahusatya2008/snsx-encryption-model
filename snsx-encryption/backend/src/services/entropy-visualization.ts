import { WebSocketServer, WebSocket } from 'ws';
import * as engine from './engine';

interface EntropyDataPoint {
  timestamp: number;
  value: number;
  index: number;
}

export class EntropyVisualizationService {
  private wss: WebSocketServer;
  private subscribers: Map<WebSocket, string> = new Map();
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private polling = false;

  constructor(wss: WebSocketServer) {
    this.wss = wss;
  }

  subscribe(ws: WebSocket, sessionId: string): void {
    this.subscribers.set(ws, sessionId);
    if (this.subscribers.size === 1) {
      this.startPolling();
    }
  }

  unsubscribe(ws: WebSocket): void {
    this.subscribers.delete(ws);
    if (this.subscribers.size === 0) {
      this.stopPolling();
    }
  }

  private startPolling(): void {
    if (this.pollTimer) return;
    this.pollTimer = setInterval(() => {
                                              
      if (this.polling) return;
      this.polling = true;
      this.doPoll().finally(() => { this.polling = false; });
    }, 100);
  }

  private async doPoll(): Promise<void> {
    try {
      if (!engine.isEngineAvailable()) {
        this.broadcastOffline('engine_unavailable');
        return;
      }
      const status = await engine.getEntropyStatus(5000);                                

      if (status.randomValues && Array.isArray(status.randomValues)) {
        const data: EntropyDataPoint[] = status.randomValues.map((v: number, i: number) => ({
          timestamp: Date.now(),
          value: v,
          index: i,
        }));
        this.broadcastEntropyData(data);
      }

      this.broadcastMetrics({
        entropyLevel: status.entropyLevel || 0,
        entropyPerByte: status.entropyPerByte || 0,
        poolHealth: status.poolHealth || 0,
        poolSize: status.poolSize || 4096,
        amplificationFactor: status.amplificationFactor || 12,
        sourcesCollected: status.sourcesCollected || 5,
        seedPrefix: status.seed ? (status.seed as string).substring(0, 16) : '',
        status: 'operational',
      });
    } catch (err: any) {
      console.error(`[Entropy] Poll error: ${err.message}`);
      this.broadcastOffline('engine_error');
    }
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.polling = false;
  }

  private broadcastOffline(reason: string): void {
    const message = JSON.stringify({
      type: 'metrics',
      data: {
        entropyLevel: 0,
        entropyPerByte: 0,
        poolHealth: 0,
        status: reason,
      },
      timestamp: Date.now(),
    });
    for (const [ws] of this.subscribers) {
      if (ws.readyState === WebSocket.OPEN) ws.send(message);
    }
  }

  broadcastEntropyData(data: EntropyDataPoint[]): void {
    const message = JSON.stringify({
      type: 'entropy_data',
      data,
      timestamp: Date.now(),
    });
    for (const [ws] of this.subscribers) {
      if (ws.readyState === WebSocket.OPEN) ws.send(message);
    }
  }

  private broadcastMetrics(metrics: Record<string, any>): void {
    const message = JSON.stringify({
      type: 'metrics',
      data: metrics,
      timestamp: Date.now(),
    });
    for (const [ws] of this.subscribers) {
      if (ws.readyState === WebSocket.OPEN) ws.send(message);
    }
  }

  getSubscriberCount(): number {
    return this.subscribers.size;
  }
}
