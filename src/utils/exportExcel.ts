import type { Cell, CellObject, Row, SheetOptions } from 'write-excel-file/browser';
import type { OrderItem, OrderScenario } from '../types/order';
import {
  calculateLineTotalKopecks,
  isAnalogApprovalItem,
  isMatchedItem,
  isUnavailableItem,
} from './orderCalculations';
import { formatShippingEta } from './format';

export const EXCEL_COLUMNS: NonNullable<SheetOptions<never>['columns']> = [
  { width: 6 },
  { width: 42 },
  { width: 44 },
  { width: 14 },
  { width: 22 },
  { width: 10 },
  { width: 10 },
  { width: 14 },
  { width: 16 },
  { width: 28 },
];

export function getCellValue(cell: Cell | undefined): CellObject['value'] {
  if (cell !== null && typeof cell === 'object' && !(cell instanceof Date)) {
    return cell.value;
  }
  return cell ?? undefined;
}

function getItemExcelStatus(item: OrderItem): string {
  if (isMatchedItem(item)) {
    return item.approvedAnalogNote ? 'Аналог согласован' : 'Подобран';
  }
  if (isAnalogApprovalItem(item)) {
    return 'Требует согласования';
  }
  if (isUnavailableItem(item)) {
    return 'Нет у поставщиков';
  }
  if (item.pendingMode === 'analog_rejected') {
    return 'Замена отклонена · подбор';
  }
  if (item.pendingMode === 'queued') {
    return 'Принята в заявку';
  }
  if (item.pendingMode === 'searching') {
    return 'Идёт подбор';
  }
  return 'Ожидает подбора';
}

export function buildExcelFilename(scenario: OrderScenario): string {
  const suffix = scenario.isDefault ? '' : `-${scenario.id}`;
  return `zayavka-${scenario.orderNumber}${suffix}.xlsx`;
}

/**
 * Формирует табличные строки для выгрузки предложения в Excel (.xlsx).
 * Цены и суммы записываются числами (в рублях), для неоценённых строк — текст статуса, не 0.
 */
export function buildExcelSheetData(scenario: OrderScenario): Row[] {
  const { orderNumber, payer, summary, items, headline, vatNote } = scenario;

  const headerStyle = {
    fontWeight: 'bold' as const,
    backgroundColor: '#E2E8F0',
    textColor: '#0F172A',
  };

  const rows: Row[] = [
    [
      {
        value: `Заявка № ${orderNumber} — ${headline}`,
        fontWeight: 'bold',
        columnSpan: 10,
      },
    ],
    [
      {
        value: `Плательщик: ${payer.name} · ИНН ${payer.inn} / КПП ${payer.kpp} · ${payer.address}`,
        columnSpan: 10,
      },
    ],
    [
      {
        value: `Учебный документ. ${vatNote} Не предназначен для реальных платежей.`,
        textColor: '#64748B',
        columnSpan: 10,
      },
    ],
    [],
    [
      { value: '№', ...headerStyle, align: 'center' },
      { value: 'Запрос покупателя', ...headerStyle },
      { value: 'Предложение поставщика', ...headerStyle },
      { value: 'Артикул', ...headerStyle },
      { value: 'Статус', ...headerStyle },
      { value: 'Кол-во', ...headerStyle, align: 'right' },
      { value: 'Ед.', ...headerStyle },
      { value: 'Цена, ₽', ...headerStyle, align: 'right' },
      { value: 'Сумма, ₽', ...headerStyle, align: 'right' },
      { value: 'Срок отгрузки', ...headerStyle },
    ],
  ];

  for (const item of items) {
    if (isMatchedItem(item)) {
      const lineTotal = calculateLineTotalKopecks(item);
      rows.push([
        { value: item.id, type: Number, align: 'center' },
        { value: item.clientName, wrap: true },
        { value: item.supplierName, wrap: true },
        { value: item.supplierSku },
        { value: getItemExcelStatus(item) },
        { value: item.quantity, type: Number, align: 'right' },
        { value: item.unit },
        {
          value: item.unitPriceKopecks / 100,
          type: Number,
          format: '#,##0.00',
          align: 'right',
        },
        {
          value: lineTotal / 100,
          type: Number,
          format: '#,##0.00',
          align: 'right',
        },
        { value: formatShippingEta(item.shippingEta), wrap: true },
      ]);
    } else if (isAnalogApprovalItem(item)) {
      rows.push([
        { value: item.id, type: Number, align: 'center' },
        { value: item.clientName, wrap: true },
        { value: `Аналог на согласовании: ${item.supplierName}`, wrap: true },
        { value: item.supplierSku },
        { value: getItemExcelStatus(item), textColor: '#92400E' },
        { value: item.quantity, type: Number, align: 'right' },
        { value: item.unit },
        { value: 'На согласовании', align: 'right', textColor: '#92400E' },
        { value: 'Не входит в итог', align: 'right', textColor: '#92400E' },
        { value: formatShippingEta(item.shippingEta), wrap: true },
      ]);
    } else if (isUnavailableItem(item)) {
      rows.push([
        { value: item.id, type: Number, align: 'center' },
        { value: item.clientName, wrap: true },
        { value: item.unavailableReason, wrap: true, textColor: '#64748B' },
        { value: '—' },
        { value: getItemExcelStatus(item), textColor: '#9F1239' },
        { value: item.quantity, type: Number, align: 'right' },
        { value: item.unit },
        { value: '—', align: 'right', textColor: '#64748B' },
        { value: 'Исключена', align: 'right', textColor: '#64748B' },
        { value: 'Нет отгрузки', textColor: '#64748B' },
      ]);
    } else {
      rows.push([
        { value: item.id, type: Number, align: 'center' },
        { value: item.clientName, wrap: true },
        { value: 'Ожидает подбора поставщика', textColor: '#92400E' },
        { value: '—' },
        { value: getItemExcelStatus(item), textColor: '#92400E' },
        { value: item.quantity, type: Number, align: 'right' },
        { value: item.unit },
        { value: 'Уточняется', align: 'right', textColor: '#64748B' },
        { value: 'Не входит в сумму', align: 'right', textColor: '#92400E' },
        { value: 'После подбора', textColor: '#64748B' },
      ]);
    }
  }

  rows.push([]);

  if (summary.matchedCount > 0) {
    const totalLabel =
      summary.pendingCount > 0 || summary.needsApprovalCount > 0
        ? `Предварительный итог по ${summary.matchedCount} из ${summary.totalCount} позиций:`
        : `Итого по ${summary.matchedCount} позициям:`;

    rows.push([
      { value: totalLabel, fontWeight: 'bold', align: 'right', columnSpan: 8 },
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      {
        value: summary.totalKopecks / 100,
        type: Number,
        format: '#,##0.00',
        fontWeight: 'bold',
        align: 'right',
      },
      {
        value:
          summary.pendingCount > 0 || summary.needsApprovalCount > 0
            ? 'Сумма может измениться'
            : 'Итоговая сумма',
        textColor: '#64748B',
      },
    ]);
  } else {
    rows.push([
      {
        value: 'Стоимость пока неизвестна — позиции находятся в обработке',
        fontWeight: 'bold',
        columnSpan: 10,
      },
    ]);
  }

  return rows;
}

/**
 * Экспортирует текущее состояние заявки в настоящий файл Excel (.xlsx) на клиенте.
 */
export async function exportScenarioToExcel(scenario: OrderScenario): Promise<void> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const rows = buildExcelSheetData(scenario);
  const filename = buildExcelFilename(scenario);

  await writeXlsxFile(rows, {
    sheet: `Заявка ${scenario.orderNumber}`,
    columns: EXCEL_COLUMNS,
    orientation: 'landscape',
  }).toFile(filename);
}
