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

function getItemExcelStatus(item: OrderItem, scenario: OrderScenario): string {
  if (scenario.deliveryPhase === 'in_transit') {
    return 'В пути';
  }
  if (scenario.deliveryPhase === 'delivered') {
    return 'Доставлено';
  }
  if (isMatchedItem(item)) {
    if (scenario.deliveryPhase === 'preparing') {
      return 'Оплачена';
    }
    return item.approvedAnalogNote ? 'Аналог согласован' : 'Подобран';
  }
  if (isAnalogApprovalItem(item)) {
    return 'На согласовании';
  }
  if (isUnavailableItem(item)) {
    return 'Нет у поставщиков';
  }
  if (item.pendingMode === 'analog_rejected') {
    return 'Подбираем другой вариант';
  }
  if (item.pendingMode === 'queued') {
    return 'В заявке';
  }
  if (item.pendingMode === 'searching') {
    return 'В работе';
  }
  return 'На подборе';
}

export function buildExcelFilename(scenario: OrderScenario): string {
  const suffix = scenario.isDefault ? '' : `-${scenario.id}`;
  return `zayavka-${scenario.orderNumber}${suffix}.xlsx`;
}

/**
 * Формирует табличные строки для выгрузки предложения в Excel (.xlsx).
 * Использует полный состав текущего этапа (10 строк на этапах 0–3 и доп. демо,
 * 9 оплаченных строк на этапах 4–6) независимо от активного поиска.
 * Цены и суммы записываются числами (в рублях), для неоценённых строк — текст статуса, не 0.
 */
export function buildExcelSheetData(scenario: OrderScenario): Row[] {
  const { orderNumber, payer, summary, items, headline, vatNote, deliveryPhase } =
    scenario;

  const headerStyle = {
    fontWeight: 'bold' as const,
    backgroundColor: '#EAF6F3',
    textColor: '#112F34',
  };

  const lastColumnHeader =
    deliveryPhase === 'in_transit' || deliveryPhase === 'delivered'
      ? 'Доставка / отгрузка'
      : 'Срок отгрузки';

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
        textColor: '#52686D',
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
      { value: lastColumnHeader, ...headerStyle },
    ],
  ];

  for (const item of items) {
    if (isMatchedItem(item)) {
      const lineTotal = calculateLineTotalKopecks(item);
      const deliveryCell =
        deliveryPhase === 'in_transit'
          ? `В пути (${formatShippingEta(item.shippingEta)})`
          : deliveryPhase === 'delivered'
            ? `Доставлено (${formatShippingEta(item.shippingEta)})`
            : formatShippingEta(item.shippingEta);

      rows.push([
        { value: item.id, type: Number, align: 'center' },
        { value: item.clientName, wrap: true },
        { value: item.supplierName, wrap: true },
        { value: item.supplierSku },
        { value: getItemExcelStatus(item, scenario) },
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
        { value: deliveryCell, wrap: true },
      ]);
    } else if (isAnalogApprovalItem(item)) {
      rows.push([
        { value: item.id, type: Number, align: 'center' },
        { value: item.clientName, wrap: true },
        { value: `Аналог на согласовании: ${item.supplierName}`, wrap: true },
        { value: item.supplierSku },
        { value: getItemExcelStatus(item, scenario), textColor: '#006D65' },
        { value: item.quantity, type: Number, align: 'right' },
        { value: item.unit },
        { value: 'На согласовании', align: 'right', textColor: '#006D65' },
        { value: 'Вне счёта', align: 'right', textColor: '#006D65' },
        { value: formatShippingEta(item.shippingEta), wrap: true },
      ]);
    } else if (isUnavailableItem(item)) {
      rows.push([
        { value: item.id, type: Number, align: 'center' },
        { value: item.clientName, wrap: true },
        { value: item.unavailableReason, wrap: true, textColor: '#52686D' },
        { value: '—' },
        { value: getItemExcelStatus(item, scenario), textColor: '#52686D' },
        { value: item.quantity, type: Number, align: 'right' },
        { value: item.unit },
        { value: '—', align: 'right', textColor: '#52686D' },
        { value: 'Исключена', align: 'right', textColor: '#52686D' },
        { value: 'Нет отгрузки', textColor: '#52686D' },
      ]);
    } else {
      const isEarlyStage = !scenario.showPrices;
      rows.push([
        { value: item.id, type: Number, align: 'center' },
        { value: item.clientName, wrap: true },
        {
          value: isEarlyStage
            ? 'Предложение готовится'
            : 'Ожидает подбора поставщика',
          textColor: '#52686D',
        },
        { value: '—' },
        { value: getItemExcelStatus(item, scenario), textColor: '#006D65' },
        { value: item.quantity, type: Number, align: 'right' },
        { value: item.unit },
        { value: 'Уточняется', align: 'right', textColor: '#52686D' },
        {
          value: isEarlyStage ? '—' : 'Вне счёта',
          align: 'right',
          textColor: '#006D65',
        },
        { value: 'После подбора', textColor: '#52686D' },
      ]);
    }
  }

  rows.push([]);

  if (summary.matchedCount > 0) {
    const totalLabel =
      summary.pendingCount > 0 || summary.needsApprovalCount > 0
        ? `Итого по ${summary.matchedCount} из ${summary.totalCount} позиций в счёте:`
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
            ? 'Позиция № 10 вне счёта'
            : 'Итоговая сумма',
        textColor: '#52686D',
      },
    ]);
  } else {
    rows.push([
      {
        value: 'Счёт появится на этапе согласования.',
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
