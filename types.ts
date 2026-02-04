
export interface GeolocationData {
  latitude: number;
  longitude: number;
  accuracy: number;
}

export interface ForensicData {
    transcript: string;
    analysis: string;
    integrityHash: string;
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
  forensicData?: ForensicData;
  recordingSettings?: RecordingSettings;
}

export interface TranscriptionLog {
    id: string;
    timestamp: number;
    caseName: string;
    audioDuration: number; // in seconds
    tokensConsumed: number;
}
