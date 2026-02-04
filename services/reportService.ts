
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AudioRecord } from '../types';
import { formatDurationFromMs, formatTimestamp } from '../utils/formatters';

export const generatePdfReport = (record: AudioRecord) => {
    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    const pageHeight = doc.internal.pageSize.getHeight();
    const pageWidth = doc.internal.pageSize.getWidth();
    let currentY = 0;
    const margin = 15;
    const contentWidth = pageWidth - margin * 2;


    // --- HELPER FUNCTIONS ---
    const addHeader = () => {
        doc.setFontSize(20).setFont('helvetica', 'bold').setTextColor('#0D1B2A');
        doc.text('LAUDO TÉCNICO PERICIAL', pageWidth / 2, 20, { align: 'center' });
        doc.setFontSize(14).setFont('helvetica', 'normal').setTextColor('#415A77');
        doc.text('Análise de Conteúdo de Áudio', pageWidth / 2, 28, { align: 'center' });
        doc.setDrawColor('#415A77').setLineWidth(0.5).line(margin, 35, pageWidth - margin, 35);
        currentY = 45;
    };

    const addFooter = () => {
        const pageCount = (doc as any).internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8).setTextColor(150);
            doc.text(`Página ${i} de ${pageCount}`, pageWidth - margin, pageHeight - 10, { align: 'right' });
            doc.text('CONFIDENCIAL | Gerado por Áudio Forense', margin, pageHeight - 10);
        }
    };
    
    const addSectionTitle = (title: string) => {
        if (currentY + 15 > pageHeight - 20) { // check for page break
            doc.addPage();
            currentY = 20;
        }
        doc.setFontSize(14).setFont('helvetica', 'bold').setTextColor('#0D1B2A');
        doc.text(title, margin, currentY);
        currentY += 8;
    };

    // --- PDF GENERATION START ---
    addHeader();

    // 1. DADOS DO CASO
    addSectionTitle('1. Dados do Caso e da Evidência');
    autoTable(doc, {
        startY: currentY,
        head: [['Nº do Caso/Processo', 'Data de Emissão do Laudo']],
        body: [[record.name, new Date().toLocaleDateString('pt-BR')]],
        theme: 'grid',
        headStyles: { fillColor: '#415A77' },
        margin: { left: margin, right: margin },
    });
    currentY = (doc as any).lastAutoTable.finalY + 5;

    autoTable(doc, {
        startY: currentY,
        head: [['ID da Evidência', 'Data/Hora da Coleta', 'Duração']],
        body: [[record.id, formatTimestamp(record.timestamp), formatDurationFromMs(record.duration * 1000)]],
        theme: 'grid',
        headStyles: { fillColor: '#415A77' },
        margin: { left: margin, right: margin },
    });
    currentY = (doc as any).lastAutoTable.finalY + 10;
    
    // 2. CADEIA DE CUSTÓDIA
    addSectionTitle('2. Cadeia de Custódia e Parâmetros Técnicos');
    const geoData = record.geolocation ?
        [[record.geolocation.latitude.toFixed(6), record.geolocation.longitude.toFixed(6), `±${record.geolocation.accuracy.toFixed(1)}m`]] :
        [['N/A', 'N/A', 'N/A']];
    autoTable(doc, {
        startY: currentY,
        head: [['Latitude', 'Longitude', 'Precisão']],
        body: geoData,
        theme: 'grid',
        headStyles: { fillColor: '#415A77' },
        margin: { left: margin, right: margin },
    });
    currentY = (doc as any).lastAutoTable.finalY + 5;

    if (record.recordingSettings) {
        autoTable(doc, {
            startY: currentY,
            head: [['Parâmetro de Gravação', 'Valor']],
            body: [
                ['Ganho (Amplificação)', `${record.recordingSettings.gain}x`],
                ['Taxa de Amostragem', `${record.recordingSettings.sampleRate / 1000} kHz`],
                ['Profundidade de Bits', `${record.recordingSettings.bitDepth}-bit`],
                ['Canais', record.recordingSettings.channels === 1 ? 'Mono' : 'Estéreo'],
            ],
            theme: 'grid',
            headStyles: { fillColor: '#415A77' },
            margin: { left: margin, right: margin },
        });
        currentY = (doc as any).lastAutoTable.finalY + 5;
    }

    doc.setFontSize(11).setFont('helvetica', 'bold').text('Hash de Integridade (SHA-256):', margin, currentY);
    currentY += 6;
    doc.setFillColor('#E0E1DD').rect(margin, currentY - 4, contentWidth, 8, 'F');
    doc.setFontSize(9).setFont('courier', 'normal').setTextColor(0);
    doc.text(record.forensicData?.integrityHash || 'N/A', margin + 2, currentY);
    currentY += 15;
    doc.setTextColor('#0D1B2A'); // Reset color

    // 3. ANÁLISE TÉCNICA
    addSectionTitle('3. Análise Técnica do Conteúdo');
    
    // Transcrição
    doc.setFontSize(11).setFont('helvetica', 'bold').text('3.1 Transcrição Forense (Ipsis Litteris)', margin, currentY);
    currentY += 6;
    doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(50);
    const transcriptText = doc.splitTextToSize(record.forensicData?.transcript || 'Transcrição não disponível.', contentWidth);
    doc.text(transcriptText, margin, currentY);
    currentY += transcriptText.length * 5 + 10;
    
    // Análise (Biometria e Conclusão)
    addSectionTitle('3.2 Análise Técnica e Parecer Pericial');
    doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(50);
    const analysisText = doc.splitTextToSize(record.forensicData?.analysis || 'Análise não disponível.', contentWidth);
    doc.text(analysisText, margin, currentY);
    currentY += analysisText.length * 5 + 10;
    
    // Placeholder for visual data
    doc.setFontSize(9).setFont('helvetica', 'italic').setTextColor(150);
    doc.text('[Espaço reservado para inserção de Espectrograma de Frequência e Gráfico de Radar Biométrico]', pageWidth / 2, currentY, { align: 'center' });
    currentY += 15;
    
    // Glossário
    addSectionTitle('4. Glossário Técnico');
    autoTable(doc, {
        startY: currentY,
        head: [['Termo Técnico', 'Descrição Breve']],
        body: [
            ['Formantes', 'Concentrações de energia acústica que definem os timbres das vogais.'],
            ['Jitter', 'Variação da frequência da voz, indica instabilidade vocal.'],
            ['Shimmer', 'Variação da amplitude da voz, relacionada à rouquidão.'],
            ['Bradilálico', 'Ritmo de fala anormalmente lento.'],
        ],
        theme: 'grid',
        headStyles: { fillColor: '#415A77' },
        margin: { left: margin, right: margin },
    });
    currentY = (doc as any).lastAutoTable.finalY + 10;

    // Conclusão e Assinatura
    if (currentY > pageHeight - 60) doc.addPage();
    currentY = pageHeight - 60;
    addSectionTitle('5. Conclusão');
    doc.setFontSize(10).setFont('helvetica', 'normal');
    doc.text('O presente laudo foi elaborado com base em metodologia científica e análise técnica dos elementos de prova apresentados. Dou fé.', margin, currentY);
    
    doc.text('_________________________________', margin, currentY + 30);
    doc.setFontSize(10).setFont('helvetica', 'bold');
    doc.text('Perito Responsável', margin, currentY + 35);

    addFooter();
    doc.save(`Laudo_Forense_${record.name.replace(/\s/g, '_')}.pdf`);
};
