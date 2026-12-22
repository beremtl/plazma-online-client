import type { OrderScenario } from '../../types/order';
import {
  calculateLineTotalKopecks,
  isMatchedItem,
} from '../../utils/orderCalculations';
import {
  formatRublesFromKopecks,
  formatShippingEta,
} from '../../utils/format';
import { getPrintStatusLabel } from './itemHelpers';
import styles from '../OrderItemsSection.module.css';

interface PrintItemsTableProps {
  scenario: OrderScenario;
}

/**
 * Компактная печатная таблица формата A4: всегда содержит полный состав
 * текущего этапа (10 строк на этапах 0–3 и доп. демо; 9 строк на этапах 4–6),
 * независимо от активного поиска и фильтров на экране.
 */
export function PrintItemsTable({ scenario }: PrintItemsTableProps) {
  return (
    <div className={styles.printOnly} aria-hidden="true">
      <table className={styles.printTable}>
        <thead>
          <tr>
            <th>№</th>
            <th>Запрос / Предложение поставщика</th>
            <th>Статус</th>
            <th className={styles.printRight}>Кол-во</th>
            <th className={styles.printRight}>Цена</th>
            <th className={styles.printRight}>Сумма</th>
            <th>Срок</th>
          </tr>
        </thead>
        <tbody>
          {scenario.items.map((item) => {
            const isPriced = scenario.showPrices && isMatchedItem(item);
            return (
              <tr key={item.id} data-print-item-id={item.id}>
                <td>{String(item.id).padStart(2, '0')}</td>
                <td>
                  {isPriced ? (
                    <>
                      <strong>{item.supplierName}</strong> ({item.supplierSku})
                      <div className={styles.printSub}>
                        Запрос: {item.clientName}
                      </div>
                    </>
                  ) : (
                    <strong>{item.clientName}</strong>
                  )}
                </td>
                <td>{getPrintStatusLabel(item, scenario)}</td>
                <td className={styles.printRight}>
                  {item.quantity} {item.unit}
                </td>
                <td className={styles.printRight}>
                  {isPriced
                    ? formatRublesFromKopecks(item.unitPriceKopecks)
                    : '—'}
                </td>
                <td className={styles.printRight}>
                  {isPriced
                    ? formatRublesFromKopecks(calculateLineTotalKopecks(item))
                    : scenario.showPrices
                      ? 'Вне счёта'
                      : '—'}
                </td>
                <td>
                  {isPriced ? formatShippingEta(item.shippingEta) : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
        {scenario.showPrices && scenario.summary.matchedCount > 0 && (
          <tfoot>
            <tr>
              <td colSpan={5} className={styles.printRight}>
                <strong>
                  Итого ({scenario.summary.matchedCount} поз.):
                </strong>
              </td>
              <td className={styles.printRight}>
                <strong>
                  {formatRublesFromKopecks(scenario.summary.totalKopecks)}
                </strong>
              </td>
              <td />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
