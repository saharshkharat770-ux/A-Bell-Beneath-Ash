import type { RoomManifestEntry } from '../core/Types';

export class WorldRegistry {
  private manifest: Record<string, RoomManifestEntry> = {};

  public setManifest(data: Record<string, RoomManifestEntry>): void {
    this.manifest = data;
  }

  public getRoom(roomId: string): RoomManifestEntry | undefined {
    return this.manifest[roomId];
  }

  public getAllRooms(): RoomManifestEntry[] {
    return Object.values(this.manifest);
  }

  public getShrineRooms(): RoomManifestEntry[] {
    return Object.values(this.manifest).filter((r) => r.hasShrine && r.shrineId);
  }
}

export const worldRegistry = new WorldRegistry();
