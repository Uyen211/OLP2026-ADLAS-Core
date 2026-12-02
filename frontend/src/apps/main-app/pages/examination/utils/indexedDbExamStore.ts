// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    ADLAS Team (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import type { LocalExamDraft } from "../../../../../types/examination";

const DB_NAME = "adlas_exam_offline_db";
const DB_VERSION = 1;
const DRAFTS_STORE = "exam_drafts";
const VIOLATIONS_STORE = "violation_logs";

export interface StoredViolationLog {
  id?: number;
  submission_id: string;
  event_type: string;
  timestamp: string;
  details?: Record<string, unknown>;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB is not supported in this browser"));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(DRAFTS_STORE)) {
        db.createObjectStore(DRAFTS_STORE, { keyPath: "submission_id" });
      }
      if (!db.objectStoreNames.contains(VIOLATIONS_STORE)) {
        const violationStore = db.createObjectStore(VIOLATIONS_STORE, {
          keyPath: "id",
          autoIncrement: true,
        });
        violationStore.createIndex("by_submission", "submission_id", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export const indexedDbExamStore = {
  async saveDraft(draft: LocalExamDraft): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DRAFTS_STORE, "readwrite");
      const store = tx.objectStore(DRAFTS_STORE);
      store.put(draft);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  },

  async getDraft(submissionId: string): Promise<LocalExamDraft | null> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DRAFTS_STORE, "readonly");
      const store = tx.objectStore(DRAFTS_STORE);
      const req = store.get(submissionId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    });
  },

  async clearDraft(submissionId: string): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DRAFTS_STORE, "readwrite");
      tx.objectStore(DRAFTS_STORE).delete(submissionId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  },

  async logViolation(log: StoredViolationLog): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(VIOLATIONS_STORE, "readwrite");
      tx.objectStore(VIOLATIONS_STORE).add(log);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  },

  async getViolations(submissionId: string): Promise<StoredViolationLog[]> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(VIOLATIONS_STORE, "readonly");
      const index = tx.objectStore(VIOLATIONS_STORE).index("by_submission");
      const req = index.getAll(submissionId);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    });
  },
};
