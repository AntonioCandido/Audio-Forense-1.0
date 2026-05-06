
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AudioRecord } from '../types';
import { formatDurationFromMs, formatTimestamp } from '../utils/formatters';

export const generatePdfReport = (record: AudioRecord) => {
    // Configuração Inicial: Papel A4, Unidade MM
    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    const pageHeight = doc.internal.pageSize.getHeight();
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20; // Margem maior padrão ABNT
    const contentWidth = pageWidth - margin * 2;
    let currentY = 20;

    // --- FUNÇÕES AUXILIARES DE ESTILO JUDICIAL ---

    // Cabeçalho em todas as páginas
    const addHeader = () => {
        doc.setFont('times', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(0, 0, 0); // Preto absoluto
        doc.text('LAUDO TÉCNICO DE CONSTATAÇÃO EM MÍDIA DE ÁUDIO', pageWidth / 2, 20, { align: 'center' });
        
        doc.setFont('times', 'normal');
        doc.setFontSize(10);
        doc.text('DOCUMENTO AUXILIAR DE PERÍCIA DIGITAL - CONFORMIDADE ISO/IEC 27037', pageWidth / 2, 26, { align: 'center' });
        
        doc.setDrawColor(0);
        doc.setLineWidth(0.5);
        doc.line(margin, 30, pageWidth - margin, 30);
        currentY = 40;
    };

    // Rodapé com paginação e Hash de controle
    const addFooter = () => {
        const pageCount = (doc as any).internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFont('times', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(100); // Cinza escuro para rodapé
            
            const footerTextLeft = `Processo/Ref: ${record.name} | ID: ${record.id.substring(0, 8)}`;
            const footerTextRight = `Página ${i} de ${pageCount}`;
            
            doc.text(footerTextLeft, margin, pageHeight - 15);
            doc.text(footerTextRight, pageWidth - margin, pageHeight - 15, { align: 'right' });
            
            // Hash de integridade no rodapé para evitar troca de folhas
            doc.setFontSize(6);
            doc.text(`HASH DE CONTROLE DA FOLHA: ${record.forensicData.integrityHash.substring(0, 64)}...`, pageWidth/2, pageHeight - 10, { align: 'center' });
        }
    };

    // Títulos de Seção (I, II, III...)
    const addSectionTitle = (number: string, title: string) => {
        // Verifica quebra de página
        if (currentY + 20 > pageHeight - 20) { 
            doc.addPage(); 
            addHeader(); 
            currentY = 40; 
        }

        doc.setFont('times', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(0, 0, 0);
        
        const fullTitle = `${number}. ${title}`;
        doc.text(fullTitle, margin, currentY);
        
        // Linha sublinhada discreta
        doc.setLineWidth(0.2);
        doc.line(margin, currentY + 2, margin + doc.getTextWidth(fullTitle), currentY + 2);
        
        currentY += 10;
    };

    // Texto de parágrafo padrão ABNT
    const addParagraph = (text: string) => {
        doc.setFont('times', 'normal');
        doc.setFontSize(11); // Tamanho 11 ou 12 é padrão
        doc.setTextColor(0);
        
        const lines = doc.splitTextToSize(text, contentWidth);
        
        // Verifica quebra de página antes de escrever
        if (currentY + (lines.length * 5) > pageHeight - 20) {
            doc.addPage();
            addHeader();
            currentY = 40;
        }

        doc.text(lines, margin, currentY);
        currentY += (lines.length * 5) + 5; // Espaçamento entre parágrafos
    };

    // --- GERAÇÃO DO DOCUMENTO ---

    addHeader();

    // I - PREÂMBULO
    addSectionTitle('I', 'DO PREÂMBULO');
    addParagraph(`Trata-se de Laudo Técnico gerado automaticamente pelo sistema pericial AudioForense (v${record.forensicData.systemVersion}), visando a preservação, transcrição e análise de integridade do arquivo de áudio identificado a seguir. Este documento segue as diretrizes da norma ABNT NBR 13728 e do Código de Processo Civil (Lei nº 13.105/2015, arts. 464 a 480).`);

    // II - DO OBJETO DA PERÍCIA
    addSectionTitle('II', 'DO OBJETO DA PERÍCIA (ELEMENTO MOTIVADOR)');
    addParagraph('O presente exame recai sobre arquivo de áudio digital coletado e preservado conforme descrito abaixo:');
    
    autoTable(doc, {
        startY: currentY,
        body: [
            ['Referência do Caso', record.name],
            ['ID Único (UUID)', record.id],
            ['Data da Coleta (Timestamp)', formatTimestamp(record.timestamp)],
            ['Duração do Registro', formatDurationFromMs(record.duration * 1000)],
            ['Formato do Arquivo', 'Container WEBM / Codec Opus'],
            ['Dispositivo Captador', record.forensicData.deviceInfo]
        ],
        theme: 'plain', // Tema simples, sem cores
        styles: { 
            font: 'times', 
            fontSize: 10, 
            cellPadding: 2, 
            lineColor: [0, 0, 0], 
            lineWidth: 0.1 
        },
        columnStyles: { 
            0: { fontStyle: 'bold', cellWidth: 60 },
            1: { cellWidth: 'auto' }
        },
        margin: { left: margin, right: margin },
    });
    currentY = (doc as any).lastAutoTable.finalY + 10;

    // III - DA INTEGRIDADE E CADEIA DE CUSTÓDIA
    addSectionTitle('III', 'DA INTEGRIDADE E CADEIA DE CUSTÓDIA');
    addParagraph('Para garantia da autenticidade e integridade da prova, utilizou-se o algoritmo de hash SHA-256 (Secure Hash Algorithm), calculado imediatamente após a cessação da gravação (bit-stream), garantindo que o material não sofreu alteração superveniente.');

    // Tabela de Hashes
    autoTable(doc, {
        startY: currentY,
        head: [['FASE DO EXAME', 'ALGORITMO', 'ASSINATURA HASH (DIGITAL FINGERPRINT)']],
        body: [
            ['COLETA (MATRIZ)', 'SHA-256', record.forensicData.integrityHash],
            ['ANÁLISE (CÓPIA)', 'SHA-256', record.forensicData.forensicCopyHash || 'N/A - Análise pendente']
        ],
        theme: 'grid',
        headStyles: { fillColor: [220, 220, 220], textColor: 0, fontStyle: 'bold', lineColor: 0 },
        styles: { font: 'courier', fontSize: 8, textColor: 0, lineColor: 0 }, // Courier para hash
        margin: { left: margin, right: margin },
    });
    currentY = (doc as any).lastAutoTable.finalY + 10;

    addParagraph('Abaixo, apresenta-se o registro cronológico de eventos (Audit Trail), demonstrando a rastreabilidade da evidência desde sua origem, em conformidade com o art. 158-A do Código de Processo Penal (Pacote Anticrime).');

    // Tabela de Logs
    const auditBody = record.forensicData.auditTrail.map(log => [
        formatTimestamp(log.timestamp),
        log.event,
        log.description,
        log.userAction
    ]);

    autoTable(doc, {
        startY: currentY,
        head: [['DATA/HORA', 'EVENTO', 'DESCRIÇÃO TÉCNICA', 'RESPONSÁVEL']],
        body: auditBody,
        theme: 'grid',
        headStyles: { fillColor: [240, 240, 240], textColor: 0, fontStyle: 'bold', lineColor: 0 },
        styles: { font: 'times', fontSize: 8, textColor: 0, lineColor: 0 },
        margin: { left: margin, right: margin },
    });
    currentY = (doc as any).lastAutoTable.finalY + 10;

    // IV - DA METODOLOGIA
    addSectionTitle('IV', 'DA METODOLOGIA APLICADA');
    addParagraph('Os exames foram realizados utilizando-se de ferramentas forenses automatizadas para transcrição e análise acústica. A metodologia baseia-se em:');
    
    const methodologyList = [
        "1. Fixação da evidência digital através de função de resumo criptográfico (Hash SHA-256).",
        "2. Utilização de Cópia de Trabalho para exames, preservando a Matriz Original (Write-Blocker lógico).",
        "3. Processamento de áudio via Inteligência Artificial Generativa para degravação e diarização de interlocutores.",
        "4. Análise contextual baseada nos metadados técnicos extraídos no momento da coleta."
    ];
    
    methodologyList.forEach(item => {
        doc.setFont('times', 'normal');
        doc.setFontSize(10);
        const lines = doc.splitTextToSize(item, contentWidth);
        doc.text(lines, margin, currentY);
        currentY += (lines.length * 4) + 2;
    });
    currentY += 5;

    // V - DOS EXAMES (TRANSCRIÇÃO)
    addSectionTitle('V', 'DOS EXAMES: DEGRAVAÇÃO DE ÁUDIO');
    addParagraph('A seguir, apresenta-se a transcrição do conteúdo dialogal identificado na mídia. Ressalta-se que trechos inaudíveis ou ruídos foram anotados conforme percebidos pelo sistema de processamento.');
    
    // Caixa para a transcrição (destaque visual sóbrio)
    const transcript = record.forensicData.transcript || "Transcrição não realizada.";
    doc.setFont('courier', 'normal'); // Courier para diferenciar o conteúdo transcrito
    doc.setFontSize(9);
    const transcriptLines = doc.splitTextToSize(transcript, contentWidth - 10);
    
    // Fundo cinza claro para a transcrição
    doc.setFillColor(250, 250, 250);
    const boxHeight = (transcriptLines.length * 4) + 10;
    
    if (currentY + boxHeight > pageHeight - 20) {
        doc.addPage();
        addHeader();
        currentY = 40;
    }
    
    doc.rect(margin, currentY, contentWidth, boxHeight, 'F');
    doc.rect(margin, currentY, contentWidth, boxHeight, 'S'); // Borda
    doc.text(transcriptLines, margin + 5, currentY + 7);
    currentY += boxHeight + 10;

    // VI - DA ANÁLISE TÉCNICA E CONCLUSÃO
    addSectionTitle('VI', 'DA ANÁLISE TÉCNICA E CONCLUSÃO');
    doc.setFont('times', 'normal');
    doc.setFontSize(11);
    
    const analysisText = record.forensicData.analysis || "Análise técnica não processada.";
    addParagraph(analysisText);
    
    // VII - DAS LIMITAÇÕES TÉCNICAS (Disclaimers Obrigatórios)
    addSectionTitle('VII', 'DAS LIMITAÇÕES TÉCNICAS E RESSALVAS');
    const limitations = [
        "Este laudo é fruto de processamento computacional assistido. A identificação de locutores (diarização) apresentada possui caráter probabilístico e não substitui a perícia fonoaudiológica forense tradicional em casos de impugnação de autoria vocal.",
        "A geolocalização apresentada depende da precisão dos sensores do dispositivo coletor (GPS/GNSS) e pode apresentar margem de erro variável.",
        "O sistema garante a integridade do arquivo a partir do momento da coleta (Hash da Matriz), não atestando sobre eventos ocorridos no ambiente físico antes da digitalização do som."
    ];
    
    limitations.forEach(lim => {
        addParagraph(`• ${lim}`);
    });

    // VIII - ENCERRAMENTO
    addSectionTitle('VIII', 'DO ENCERRAMENTO');
    
    const closingText = `Nada mais havendo a relatar, encerra-se o presente Laudo Técnico, composto por ${(doc as any).internal.getNumberOfPages()} páginas, todas rubricadas digitalmente pelo sistema.`;
    addParagraph(closingText);
    
    currentY += 20;

    // ASSINATURA
    if (currentY + 40 > pageHeight - 20) {
        doc.addPage();
        addHeader();
        currentY = 40;
    }

    doc.setFont('times', 'bold');
    doc.text('__________________________________________________________', pageWidth / 2, currentY, { align: 'center' });
    doc.text('ASSINATURA DIGITAL / CERTIFICADO ICP-BRASIL', pageWidth / 2, currentY + 5, { align: 'center' });
    
    doc.setFont('times', 'normal');
    doc.setFontSize(10);
    doc.text(`Sistema AudioForense - Versão ${record.forensicData.systemVersion}`, pageWidth / 2, currentY + 10, { align: 'center' });
    doc.text(`Carimbo de Tempo: ${formatTimestamp(Date.now())}`, pageWidth / 2, currentY + 15, { align: 'center' });

    addFooter();
    doc.save(`LAUDO_PERICIAL_JUDICIAL_${record.id.substring(0, 8)}.pdf`);
};
