
import { GoogleGenAI, Type } from "@google/genai";
import { GeolocationData, TokenUsage } from '../types';
import { formatDurationFromMs, formatTimestamp } from "../utils/formatters";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      // O resultado inclui o prefixo data URI (e.g., "data:audio/webm;base64,"), que precisa ser removido.
      const base64String = (reader.result as string).split(',')[1];
      resolve(base64String);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};


export const generateForensicAnalysis = async (
    audioBlob: Blob,
    duration: number,
    timestamp: number,
    geolocation: GeolocationData | null
): Promise<{ transcript: string; analysis: string; tokenUsage: TokenUsage }> => {
    const prompt = `
        Atue como: Um Especialista Sênior em Perícia Forense Digital, com alta capacidade em Diarização de Voz, Biometria Vocal e Transcrição Jurídica.
        Sua tarefa é analisar o arquivo de áudio fornecido e gerar um Laudo Técnico estruturado e preciso.

        **Metadados da Gravação para Contexto:**
        - Duração: ${formatDurationFromMs(duration * 1000)}
        - Data e Hora: ${formatTimestamp(timestamp)}
        - Geolocalização: ${geolocation ? `Latitude ${geolocation.latitude}, Longitude ${geolocation.longitude}` : 'Não disponível'}

        **O laudo deve ser estruturado em seções e a saída final deve ser um objeto JSON.**

        **--- INÍCIO DO LAUDO TÉCNICO ---**

        **1. Transcrição com Diarização de Voz (Formato Teatral):**
        - Realize a diarização de voz para distinguir os diferentes interlocutores no áudio.
        - Formate a transcrição como um diálogo teatral.
        - Identifique cada interlocutor com um rótulo único, começando com '🗣️ Pessoa 1', '🗣️ Pessoa 2', e assim por diante.
        - **Importante:** Se o nome de uma pessoa for mencionado no áudio (ex: "Olá, Maria"), utilize o nome próprio como rótulo para aquele interlocutor (ex: '🗣️ Maria') nas falas subsequentes.
        - Adicione uma marcação de tempo (timestamp) no formato \`[HH:MM:SS]\` no início de cada bloco de fala.
        - Transcreva o áudio de forma literal (ipsis litteris). Se trechos forem inaudíveis ou contiverem apenas ruído, indique isso claramente (ex: \`[inaudível]\` ou \`[ruído]\`). **NÃO INVENTE CONTEÚDO.**

        **2. Análise Biométrica, Acústica e Emocional:**
        - Analise as vozes identificadas:
            *   **Características Fundamentais:** Tom (pitch), timbre, cadência e entonação.
            *   **Análise de Stress Vocal:** Identifique variações de micro-tremas ou mudanças bruscas de ritmo que possam sugerir hesitação, ansiedade ou convicção.
            *   **Ambiente Acústico:** Descreva o ruído de fundo (ex: trânsito, vento, ambiente fechado) e se há indícios de eco ou reverberação que ajudem a situar o local da gravação.
            *   **Probabilidade de Correspondência:** Estabeleça uma probabilidade técnica de correspondência para verificação de locutor.

        **3. Verificação de Integridade e Sinais de Manipulação:**
            *   **Descontinuidades:** Procure por saltos bruscos no ruído de fundo que sugiram cortes.
            *   **Artefatos Digitais:** Identifique ruídos metálicos ou distorções comuns em processamentos de IA/Deepfake.
            *   **Conclusão Final:** Um parecer conclusivo sobre a viabilidade jurídica do material.
        
        **--- FIM DO LAUDO TÉCNICO ---**

        **Formato de Saída Obrigatório:**
        Responda APENAS com um objeto JSON. O campo 'transcript' deve conter a "Transcrição com Diarização". O campo 'analysis' deve conter a "Análise Biométrica e Acústica" e a "Conclusão Pericial", formatadas com clareza usando markdown.
    `;

    try {
        const audioBase64 = await blobToBase64(audioBlob);
        const audioPart = {
            inlineData: {
                mimeType: audioBlob.type,
                data: audioBase64,
            },
        };
        const textPart = { text: prompt };

        const response = await ai.models.generateContent({
            model: "gemini-3.1-pro-preview",
            contents: { parts: [audioPart, textPart] },
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        transcript: {
                            type: Type.STRING,
                            description: "A transcrição técnica do áudio em formato de diálogo teatral, com diarização de voz (ex: '🗣️ Pessoa 1'), timestamps e identificação de interlocutores. Se a transcrição não for possível, deve conter o motivo."
                        },
                        analysis: {
                            type: Type.STRING,
                            description: "O laudo técnico contendo a Análise Biométrica e Acústica detalhada e a Conclusão Pericial sobre a integridade da prova, baseada no áudio."
                        }
                    },
                    required: ["transcript", "analysis"]
                }
            }
        });
        
        let jsonText = response.text.trim();
        if (jsonText.startsWith('```json')) {
            jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '');
        } else if (jsonText.startsWith('```')) {
            jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '');
        }
        const parsedResponse = JSON.parse(jsonText);
        
        const tokenUsage: TokenUsage = {
            input: response.usageMetadata?.promptTokenCount || 0,
            output: response.usageMetadata?.candidatesTokenCount || 0,
            total: response.usageMetadata?.totalTokenCount || 0
        };
        
        return {
            transcript: parsedResponse.transcript || "Transcrição não pôde ser gerada.",
            analysis: parsedResponse.analysis || "Análise não pôde ser gerada.",
            tokenUsage: tokenUsage
        };
    } catch (error) {
        console.error("Error generating forensic analysis:", error);
        throw new Error("Falha ao se comunicar com a IA para análise forense.");
    }
};
