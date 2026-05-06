
import { TranscriptionLog } from '../types';
import { formatDateTimeForLog, formatDurationFromMs } from '../utils/formatters';

/**
 * Função assíncrona para gerar e exportar os logs no formato JSON solicitado.
 */
export const exportLogsToJson = async (logs: TranscriptionLog[]): Promise<void> => {
    try {
        const formattedLogs = logs.map(log => ({
            id: log.id,
            timestamp: formatDateTimeForLog(log.timestamp),
            duracao: formatDurationFromMs(log.audioDuration * 1000),
            nome_caso: log.caseName,
            tokens: {
                input: log.tokens.input,
                output: log.tokens.output,
                total: log.tokens.total
            },
            hash_referencia: log.hashReference
        }));

        const jsonString = JSON.stringify(formattedLogs, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json' });
        
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'logs_transcricao.json';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    } catch (error) {
        console.error("Erro ao exportar logs para JSON:", error);
    }
};
