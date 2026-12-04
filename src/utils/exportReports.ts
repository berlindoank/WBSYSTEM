import type { WeighTicket } from '../types';

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadTicketsCsv(tickets: WeighTicket[], filenamePrefix = 'Laporan_Timbangan'): void {
  const headers = [
    'Perusahaan',
    'No. Tiket',
    'Status',
    'Tipe Transaksi',
    'Waktu Masuk',
    'Waktu Keluar',
    'Komoditas',
    'Kategori',
    'Mutu / Varietas',
    'Nomor Kendaraan',
    'Jenis Kendaraan',
    'Asal Kendaraan',
    'Tujuan / Relasi',
    'Nama Supir',
    'No. HP Supir',
    'No. SIM / KTP',
    'Perusahaan Transportir',
    'No. Surat Jalan / SPB',
    'No. Kontrak CPO',
    'No. DO CPO',
    'Segel Atas',
    'Segel Bawah',
    'Suhu Muat (C)',
    'FFA (%)',
    'Moisture (%)',
    'Impurities (%)',
    'Bruto (kg)',
    'Tara (kg)',
    'Netto Awal (kg)',
    'Total Janjang',
    'BJR (kg)',
    'Pot. Air (%)',
    'Pot. Sampah (%)',
    'Pot. Pasir (%)',
    'Pot. Buah Mentah (%)',
    'Pot. Buah Mengkal (%)',
    'Pot. Buah Busuk (%)',
    'Pot. Tangkai Panjang (%)',
    'Pot. Lain (%)',
    'Pot. Tetap (kg)',
    'Total Potongan (%)',
    'Total Potongan (kg)',
    'Netto Bersih (kg)',
    'Bentuk Bokar',
    'Mode Hitung Karet',
    'Bak Sortasi Karet',
    'KKK / DRC (%)',
    'Berat Kering Karet (kg)',
    'Status QC Karet',
    'Berat Bongkar Tujuan (kg)',
    'Susut Pengiriman (kg)',
    'Harga Satuan (Rp/kg)',
    'Total Nilai (Rp)',
    'Operator',
    'Keterangan Sortasi',
    'Catatan',
  ];

  const rows = tickets.map((t) => {
    const susutKg =
      t.destinationWeightKg !== null && t.destinationWeightKg !== undefined && t.nettoBersihKg > 0
        ? t.nettoBersihKg - t.destinationWeightKg
        : '';

    return [
      t.companyName || '',
      t.ticketNumber,
      t.status,
      t.transactionType,
      t.weighInAt,
      t.weighOutAt || '',
      t.commodityName,
      t.commodityCategory,
      t.gradeOrVariety,
      t.plateNumber,
      t.vehicleType,
      t.origin,
      t.destinationOrPartner,
      t.driverName,
      t.driverPhone,
      t.driverLicense,
      t.transporterCompany,
      t.suratJalanNumber,
      t.contractNumber,
      t.doNumber,
      t.sealTopNumber,
      t.sealBottomNumber,
      t.loadingTempC ?? '',
      t.ffaPercent ?? '',
      t.moisturePercent ?? '',
      t.impuritiesPercent ?? '',
      t.brutoKg,
      t.taraKg,
      t.nettoAwalKg,
      t.fruitGrading?.totalJanjang || 0,
      t.fruitGrading?.bjrKg || 0,
      t.fruitGrading?.airHujanPercent || 0,
      t.fruitGrading?.sampahTangkaiPercent || 0,
      t.fruitGrading?.pasirLumpurPercent || 0,
      t.fruitGrading?.buahMentahPercent || 0,
      t.fruitGrading?.buahMengkalPercent || 0,
      t.fruitGrading?.buahBusukPercent || 0,
      t.fruitGrading?.tangkaiPanjangPercent || 0,
      t.fruitGrading?.potonganLainPercent || 0,
      t.fruitGrading?.potonganTetapKg || 0,
      t.totalDeductionPercent,
      t.totalDeductionKg,
      t.nettoBersihKg,
      t.rubberGrading?.rubberForm || '',
      t.rubberGrading?.calcMode || '',
      t.rubberGrading?.gradingBay || '',
      t.rubberGrading?.drcPercent ?? '',
      t.rubberGrading?.dryWeightKg ?? '',
      t.rubberGrading?.qcStatus || '',
      t.destinationWeightKg ?? '',
      susutKg,
      t.unitPriceRp,
      t.totalValueRp,
      t.operatorName,
      t.fruitGrading?.keteranganSortasi || t.rubberGrading?.drcNotes || '',
      t.notes,
    ].map(escapeCsvCell);
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `${filenamePrefix}_${dateStamp}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeXml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadTicketsExcelXml(tickets: WeighTicket[], filenamePrefix = 'Laporan_Timbangan'): void {
  const columns = [
    'Perusahaan',
    'No. Tiket',
    'Status',
    'Tipe',
    'Waktu Masuk',
    'Waktu Keluar',
    'Komoditas',
    'Mutu / Varietas',
    'No. Kendaraan',
    'Asal Kendaraan',
    'Tujuan / Relasi',
    'Nama Supir',
    'No. HP Supir',
    'Transportir',
    'No. Kontrak CPO',
    'No. DO CPO',
    'Bruto (kg)',
    'Tara (kg)',
    'Netto Awal (kg)',
    'Potongan (%)',
    'Potongan (kg)',
    'Netto Bersih (kg)',
    'Bentuk Bokar',
    'KKK / DRC (%)',
    'Berat Kering (kg)',
    'Status QC Karet',
    'Total Nilai (Rp)',
    'Catatan',
  ];

  const headerRow = `<Row ss:StyleID="Header">${columns
    .map((c) => `<Cell><Data ss:Type="String">${escapeXml(c)}</Data></Cell>`)
    .join('')}</Row>`;

  const dataRows = tickets
    .map((t) => {
      const strCells = [
        t.companyName || '',
        t.ticketNumber,
        t.status,
        t.transactionType,
        t.weighInAt.slice(0, 16).replace('T', ' '),
        t.weighOutAt ? t.weighOutAt.slice(0, 16).replace('T', ' ') : '-',
        t.commodityName,
        t.gradeOrVariety,
        t.plateNumber,
        t.origin,
        t.destinationOrPartner,
        t.driverName,
        t.driverPhone,
        t.transporterCompany,
        t.contractNumber,
        t.doNumber,
      ].map((v) => `<Cell><Data ss:Type="String">${escapeXml(v)}</Data></Cell>`);

      const numCells = [
        t.brutoKg,
        t.taraKg,
        t.nettoAwalKg,
        t.totalDeductionPercent,
        t.totalDeductionKg,
        t.nettoBersihKg,
      ].map((v) => `<Cell ss:StyleID="Num"><Data ss:Type="Number">${Number(v) || 0}</Data></Cell>`);

      const rubberCells = [
        `<Cell><Data ss:Type="String">${escapeXml(t.rubberGrading?.rubberForm || '')}</Data></Cell>`,
        `<Cell ss:StyleID="Num"><Data ss:Type="Number">${Number(t.rubberGrading?.drcPercent) || 0}</Data></Cell>`,
        `<Cell ss:StyleID="Num"><Data ss:Type="Number">${Number(t.rubberGrading?.dryWeightKg) || 0}</Data></Cell>`,
        `<Cell><Data ss:Type="String">${escapeXml(t.rubberGrading?.qcStatus || '')}</Data></Cell>`,
        `<Cell ss:StyleID="Num"><Data ss:Type="Number">${Number(t.totalValueRp) || 0}</Data></Cell>`,
      ];

      const noteCell = `<Cell><Data ss:Type="String">${escapeXml(t.notes || t.fruitGrading?.keteranganSortasi || t.rubberGrading?.drcNotes || '')}</Data></Cell>`;

      return `<Row>${strCells.join('')}${numCells.join('')}${rubberCells.join('')}${noteCell}</Row>`;
    })
    .join('');

  const totalBruto = tickets.reduce((s, t) => s + t.brutoKg, 0);
  const totalTara = tickets.reduce((s, t) => s + t.taraKg, 0);
  const totalNettoAwal = tickets.reduce((s, t) => s + t.nettoAwalKg, 0);
  const totalPotKg = tickets.reduce((s, t) => s + t.totalDeductionKg, 0);
  const totalNettoBersih = tickets.reduce((s, t) => s + t.nettoBersihKg, 0);
  const totalDryRubber = tickets.reduce((s, t) => s + (t.rubberGrading?.dryWeightKg || 0), 0);
  const totalNilai = tickets.reduce((s, t) => s + t.totalValueRp, 0);

  const summaryRow = `<Row ss:StyleID="Total">
    <Cell><Data ss:Type="String">TOTAL (${tickets.length} Transaksi)</Data></Cell>
    ${Array(15).fill('<Cell><Data ss:Type="String"></Data></Cell>').join('')}
    <Cell ss:StyleID="TotalNum"><Data ss:Type="Number">${totalBruto}</Data></Cell>
    <Cell ss:StyleID="TotalNum"><Data ss:Type="Number">${totalTara}</Data></Cell>
    <Cell ss:StyleID="TotalNum"><Data ss:Type="Number">${totalNettoAwal}</Data></Cell>
    <Cell ss:StyleID="TotalNum"><Data ss:Type="Number">0</Data></Cell>
    <Cell ss:StyleID="TotalNum"><Data ss:Type="Number">${totalPotKg}</Data></Cell>
    <Cell ss:StyleID="TotalNum"><Data ss:Type="Number">${totalNettoBersih}</Data></Cell>
    <Cell><Data ss:Type="String"></Data></Cell>
    <Cell ss:StyleID="TotalNum"><Data ss:Type="Number">0</Data></Cell>
    <Cell ss:StyleID="TotalNum"><Data ss:Type="Number">${totalDryRubber}</Data></Cell>
    <Cell><Data ss:Type="String"></Data></Cell>
    <Cell ss:StyleID="TotalNum"><Data ss:Type="Number">${totalNilai}</Data></Cell>
    <Cell><Data ss:Type="String"></Data></Cell>
  </Row>`;

  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Header">
      <Font ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#0F172A" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="Num">
      <NumberFormat ss:Format="#,##0.##"/>
    </Style>
    <Style ss:ID="Total">
      <Font ss:Bold="1"/>
      <Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="TotalNum">
      <Font ss:Bold="1"/>
      <Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/>
      <NumberFormat ss:Format="#,##0"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="Laporan Timbangan">
    <Table>
      ${headerRow}
      ${dataRows}
      ${summaryRow}
    </Table>
  </Worksheet>
</Workbook>`;

  const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `${filenamePrefix}_${dateStamp}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
