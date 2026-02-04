
import { v4 as uuidv4 } from 'uuid';
import { addTranscriptionLog } from './db';
import { TranscriptionLog } from '../types';

interface LogEventData {
    caseName: string;
    audioDuration: number; // in seconds
    tokensConsumed: number;
}

/**
 * Cria e armazena um log de metadados de uma transcrição.
 * Esta função é chamada após uma análise forense bem-sucedida para
 * registrar o consumo de tokens e outros detalhes relevantes.
 * 
 * @param data - Os dados do evento a serem registrados.
 */
export const logTranscriptionEvent = async (data: LogEventData): Promise<void> => {
    try {
        const newLog: TranscriptionLog = {
            id: uuidv4(),
            timestamp: Date.now(),
            caseName: data.caseName,
            audioDuration: data.audioDuration,
            tokensConsumed: data.tokensConsumed,
        };

        await addTranscriptionLog(newLog);
        console.log('Transcription event logged successfully:', newLog);

    } catch (error) {
        console.error("Failed to log transcription event:", error);
        // Em um app real, poderíamos ter uma fila de re-tentativa aqui.
    }
};
