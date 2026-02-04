
import { AudioRecord, TranscriptionLog } from '../types';

const DB_NAME = 'AudioForenseDB';
const DB_VERSION = 2; // Incremented version to trigger onupgradeneeded
const STORE_NAME = 'audioRecords';
const LOG_STORE_NAME = 'transcriptionLogs';

let db: IDBDatabase;

export const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    if (db) return resolve(db);

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => {
      console.error('Database error:', request.error);
      reject(request.error);
    };

    request.onsuccess = (event) => {
      db = request.result;
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const dbInstance = (event.target as IDBOpenDBRequest).result;
      if (!dbInstance.objectStoreNames.contains(STORE_NAME)) {
        dbInstance.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
      if (!dbInstance.objectStoreNames.contains(LOG_STORE_NAME)) {
        dbInstance.createObjectStore(LOG_STORE_NAME, { keyPath: 'id' });
      }
    };
  });
};

export const addRecord = async (record: AudioRecord): Promise<void> => {
  const db = await initDB();
  const transaction = db.transaction([STORE_NAME], 'readwrite');
  const store = transaction.objectStore(STORE_NAME);
  return new Promise((resolve, reject) => {
    const request = store.add(record);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

export const getAllRecords = async (): Promise<AudioRecord[]> => {
  const db = await initDB();
  const transaction = db.transaction([STORE_NAME], 'readonly');
  const store = transaction.objectStore(STORE_NAME);
  return new Promise((resolve, reject) => {
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result.sort((a,b) => b.timestamp - a.timestamp));
    request.onerror = () => reject(request.error);
  });
};

export const getRecord = async (id: string): Promise<AudioRecord | undefined> => {
  const db = await initDB();
  const transaction = db.transaction([STORE_NAME], 'readonly');
  const store = transaction.objectStore(STORE_NAME);
  return new Promise((resolve, reject) => {
    const request = store.get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

export const updateRecord = async (record: AudioRecord): Promise<void> => {
    const db = await initDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    return new Promise((resolve, reject) => {
        const request = store.put(record);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
};

export const deleteRecord = async (id: string): Promise<void> => {
    const db = await initDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    return new Promise((resolve, reject) => {
        const request = store.delete(id);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
};

/**
 * Adiciona um novo registro de log de transcrição ao banco de dados local.
 * @param log - O objeto de log a ser adicionado.
 */
export const addTranscriptionLog = async (log: TranscriptionLog): Promise<void> => {
    const db = await initDB();
    const transaction = db.transaction([LOG_STORE_NAME], 'readwrite');
    const store = transaction.objectStore(LOG_STORE_NAME);
    return new Promise((resolve, reject) => {
        const request = store.add(log);
        request.onsuccess = () => resolve();
        request.onerror = (event) => {
            console.error('Failed to add transcription log:', request.error);
            reject(request.error);
        };
    });
};

/**
 * Busca todos os registros de log de transcrição do banco de dados.
 * @returns Uma promessa que resolve para um array de TranscriptionLog.
 */
export const getAllTranscriptionLogs = async (): Promise<TranscriptionLog[]> => {
    const db = await initDB();
    const transaction = db.transaction([LOG_STORE_NAME], 'readonly');
    const store = transaction.objectStore(LOG_STORE_NAME);
    return new Promise((resolve, reject) => {
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result.sort((a, b) => b.timestamp - a.timestamp));
        request.onerror = (event) => {
            console.error('Failed to get all transcription logs:', request.error);
            reject(request.error);
        };
    });
};
