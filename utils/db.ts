
import { ScriptSegment, VideoConfig } from "../types";

const DB_NAME = "ViscriptDB";
const STORE_NAME = "projects";
const DB_VERSION = 1;
const PROJECT_KEY = "current_project";

interface ProjectData {
  inputValue: string;
  segments: ScriptSegment[];
  config: VideoConfig;
  lastUpdated: number;
}

const openDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
  });
};

export const saveProject = async (data: Omit<ProjectData, 'lastUpdated'>) => {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    
    await new Promise((resolve, reject) => {
      const request = store.put({ ...data, lastUpdated: Date.now() }, PROJECT_KEY);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return true;
  } catch (e) {
    console.error("Failed to save project to DB", e);
    return false;
  }
};

export const loadProject = async (): Promise<ProjectData | null> => {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    
    return new Promise((resolve, reject) => {
      const request = store.get(PROJECT_KEY);
      request.onsuccess = () => resolve(request.result as ProjectData);
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error("Failed to load project from DB", e);
    return null;
  }
};

export const deleteProject = async () => {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    
    await new Promise((resolve, reject) => {
      const request = store.delete(PROJECT_KEY);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return true;
  } catch (e) {
    console.error("Failed to delete project", e);
    return false;
  }
};
