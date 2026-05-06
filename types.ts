
export interface GeolocationData {
  latitude: number;
  longitude: number;
  accuracy: number;
}

export interface ForensicLogEntry {
    id: string;
    timestamp: number;
    event: 'COLLECTION' | 'READ' | 'ANALYSIS' | 'EXPORT' | 'INTEGRITY_CHECK' | 'ACCESS_CONTROL';
    description: string;
    hashSnapshot?: string;
    userAction: string;
    metadata?: Record<string, string | number>;
}

export interface ForensicData {
    transcript: string;
    analysis: string;
    integrityHash: string; // Hash SHA-256 da Matriz Original
    forensicCopyHash?: string; // Hash SHA-256 da Cópia de Trabalho
    auditTrail: ForensicLogEntry[];
    systemVersion: string;
    deviceInfo: string;
    limitationsAccepted: boolean;
    legalBasis: string; // LGPD Compliance field
}

export interface RecordingSettings {
  gain: number;
  sampleRate: number;
  bitDepth: number;
  channels: number;
}

export interface AudioRecord {
  id: string;
  name: string;
  timestamp: number;
  duration: number;
  geolocation: GeolocationData | null;
  audioBlob: Blob;
  forensicData: ForensicData;
  recordingSettings?: RecordingSettings;
}

export interface TokenUsage {
    input: number;
    output: number;
    total: number;
}

export interface TranscriptionLog {
    id: string;
    timestamp: number;
    caseName: string;
    audioDuration: number;
    tokens: TokenUsage;
    hashReference: string;
}
