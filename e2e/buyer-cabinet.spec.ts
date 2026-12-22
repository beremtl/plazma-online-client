import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const CORE_HASHES = [
  'created',
  'working',
  'approval',
  'payment',
  'paid',
  'delivery',
  'delivered',
] as const;

const EXPECTED_COUNTS = [10, 10, 10, 10, 9, 9, 9] as const;

test.describe('Кабинет покупателя V2 · Заявка № 853933', () => {
  test('открывает «Ждет оплаты» по умолчанию, поддерживает прямые 7 #hash, F5, счётчики 10..9 и совместимость ?scenario=', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 1366, height: 860 });
    await page.goto('/');

    // Чистый URL → «Ждет оплаты», 9 из 10, 131 786 ₽, PDF и № 10 первой в списке
    await expect(
      page.getByRole('heading', { name: 'Подобрано 9 из 10 позиций' }),
    ).toBeVisible();
    await expect(
      page.locator('#summary').getByText('131 786 ₽'),
    ).toBeVisible();
    await expect(page.getByText('Счёт не оплачен')).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Скачать счёт · PDF/ }),
    ).toBeVisible();
    await expect(
      page.locator('[data-rail] [aria-current="step"]'),
    ).toContainText('Ждет оплаты');

    const firstRow = page.locator('#items button[data-item-id]').first();
    await expect(firstRow).toHaveAttribute('data-item-id', '10');
    await expect(firstRow).toContainText('На подборе');
    await expect(firstRow).toContainText('Вне счёта');

    // Фраза «тройник из строки № 10» в лиде открывает карточку № 10
    await page.getByRole('button', { name: 'тройник из строки № 10' }).click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Позиция № 10');
    await expect(dialog).toContainText('10 из 10');
    await expect(dialog).toContainText('Не входит в счёт DEMO-853933.');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);

    // Каждый из 7 #hash открывается напрямую, сохраняется после F5 и даёт [10,10,10,10,9,9,9] строк
    for (let i = 0; i < CORE_HASHES.length; i += 1) {
      const hash = CORE_HASHES[i];
      await page.goto(`/#${hash}`);
      await expect(page.locator('#items button[data-item-id]')).toHaveCount(
        EXPECTED_COUNTS[i],
      );

      // PDF доступен начиная с третьего этапа (#approval)
      const pdfLinks = page.getByRole('link', { name: /Скачать счёт · PDF/ });
      if (i < 2) {
        await expect(pdfLinks).toHaveCount(0);
        await expect(
          page.getByText('Счёт появится на этапе согласования.'),
        ).toBeVisible();
        await expect(page.locator('body')).not.toContainText(
          'Стоимость пока неизвестна',
        );
      } else {
        await expect(pdfLinks.first()).toBeVisible();
      }

      // F5 сохраняет этап
      await page.reload();
      await expect(page.locator('#items button[data-item-id]')).toHaveCount(
        EXPECTED_COUNTS[i],
      );
      await expect(page).toHaveURL(new RegExp(`#${hash}$`));
    }

    // Неизвестный hash → fallback на «Ждет оплаты»
    await page.goto('/#nonexistent');
    await expect(
      page.getByRole('heading', { name: 'Подобрано 9 из 10 позиций' }),
    ).toBeVisible();

    // Совместимость со старыми ?scenario= и приоритет явного #hash
    await page.goto('/?scenario=received');
    await expect(
      page.getByRole('heading', { name: 'Мы приняли вашу заявку' }),
    ).toBeVisible();
    await expect(page.locator('body')).not.toContainText('Заявка принята');

    await page.goto('/?scenario=received#delivery');
    await expect(
      page.getByRole('heading', { name: 'Заказ передан перевозчику' }),
    ).toBeVisible();
    await expect(page).toHaveURL(/#delivery$/);
    await expect(page).not.toHaveURL(/scenario=/);

    expect(consoleErrors).toEqual([]);
  });

  test('согласование 9 позиций, отмена, возврат в работу и история на этапе #approval', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 860 });
    await page.goto('/#approval');

    await expect(
      page.getByRole('heading', { name: 'Проверьте 9 позиций' }),
    ).toBeVisible();
    await expect(page.getByText('Счёт на согласовании')).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Скачать счёт · PDF/ }),
    ).toBeVisible();

    // История на #approval содержит первое появление счёта именно на согласовании
    await page.getByRole('button', { name: 'История заявки' }).click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toContainText('На согласовании');
    await expect(dialog).toContainText('DEMO-853933');
    await dialog.getByRole('button', { name: 'Закрыть' }).click();

    // Диалог подтверждения: отмена оставляет на #approval
    await page.getByRole('button', { name: 'Согласовать 9 позиций' }).click();
    await expect(dialog).toContainText('Согласовать предложение?');
    await expect(dialog).toContainText('131 786 ₽');
    await expect(dialog).toContainText('Тройник № 10 подберём отдельно');
    await dialog.getByRole('button', { name: 'Отмена' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/#approval$/);

    // Подтверждение переводит на #payment
    await page.getByRole('button', { name: 'Согласовать 9 позиций' }).click();
    await dialog.getByRole('button', { name: 'Согласовать 9 позиций' }).click();
    await expect(page).toHaveURL(/#payment$/);
    await expect(
      page.getByRole('heading', { name: 'Подобрано 9 из 10 позиций' }),
    ).toBeVisible();

    // Возврат в работу с #approval → #working с текстом о доработке и записью в истории
    await page.locator('[data-stage-step="approval"]').click();
    await page.getByRole('button', { name: 'Вернуть в работу' }).click();
    await expect(page).toHaveURL(/#working$/);
    await expect(
      page.getByText(/Вы вернули предложение на доработку/),
    ).toBeVisible();
    await page.getByRole('button', { name: 'История заявки' }).click();
    await expect(dialog).toContainText('Возвращено в работу');
    await page.keyboard.press('Escape');
  });

  test('постоплатные этапы исключают № 10, поиск скрытых данных пуст, модалки циклически листаются и возвращают фокус', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 860 });
    await page.goto('/#working');

    // На #working скрытый артикул DEMO-001 не участвует в поиске
    await page.getByRole('button', { name: 'Поиск товаров' }).click();
    await page.getByPlaceholder('Название или артикул').fill('DEMO-001');
    await expect(page.getByText('Таких позиций нет.')).toBeVisible();
    await page.getByRole('button', { name: 'Сбросить поиск' }).click();
    await expect(page.locator('#items button[data-item-id]')).toHaveCount(10);

    // Переходим на #paid — диалоги и поиск сбрасываются, остаётся 9 позиций
    await page.locator('[data-stage-step="paid"]').click();
    await expect(page.locator('#items button[data-item-id]')).toHaveCount(9);
    await expect(page.locator('#items button[data-item-id="10"]')).toHaveCount(0);

    // Поиск DN160/110 после оплаты пуст
    await page.getByRole('button', { name: 'Поиск товаров' }).click();
    await page.getByPlaceholder('Название или артикул').fill('DN160/110');
    await expect(page.getByText('Таких позиций нет.')).toBeVisible();
    await page.getByRole('button', { name: 'Закрыть' }).click();

    // Карточка № 1 на #paid: 1 из 9, назад ведёт к № 9, Escape возвращает фокус на строку № 1
    const item1Btn = page.locator('#items button[data-item-id="1"]');
    await item1Btn.click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toContainText('Позиция № 1');
    await expect(dialog).toContainText('1 из 9');

    const prevBtn = dialog.getByRole('button', { name: 'Предыдущая позиция' });
    await prevBtn.click();
    await expect(dialog).toContainText('Позиция № 9');
    await expect(dialog).toContainText('9 из 9');
    await expect(prevBtn).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(item1Btn).toBeFocused();

    // Модалка сроков отгрузки на #paid: 65 844 ₽ и 65 942 ₽, без упоминания № 10
    await page.getByRole('button', { name: 'Сроки отгрузки' }).first().click();
    await expect(dialog).toContainText('65 844 ₽');
    await expect(dialog).toContainText('65 942 ₽');
    await expect(dialog).not.toContainText('Позиция № 10');
    await page.keyboard.press('Escape');

    // Этап #delivery: «Состав доставки», статус «В пути», без «9 из 10»
    await page.locator('[data-stage-step="delivery"]').click();
    await expect(
      page.getByRole('heading', { name: 'Заказ передан перевозчику' }),
    ).toBeVisible();
    await expect(page.locator('#items button[data-item-id]').first()).toContainText(
      'В пути',
    );
    await expect(page.locator('h1')).not.toContainText('9 из 10');

    // Возврат на #payment восстанавливает все 10 позиций
    await page.locator('[data-stage-step="payment"]').click();
    await expect(page.locator('#items button[data-item-id]')).toHaveCount(10);
    await expect(
      page.locator('#items button[data-item-id]').first(),
    ).toHaveAttribute('data-item-id', '10');

    // Реквизиты плательщика: ведущие нули и закрытие по клику на фон
    await page
      .getByRole('button', { name: /ООО Учебный покупатель/ })
      .click();
    await expect(dialog).toContainText('0000000000');
    await expect(dialog).toContainText('000000000');
    await page.mouse.click(5, 5);
    await expect(dialog).toHaveCount(0);
  });

  test('PDF совпадает побайтово с materials/, Excel и печать A4 выгружают полный состав этапа (10 на #payment, 9 на #paid)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 860 });
    await page.goto('/#payment');

    // Побайтовая сверка скачанного PDF с оригиналом из materials/
    const [pdfDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: /Скачать счёт · PDF/ }).click(),
    ]);
    expect(pdfDownload.suggestedFilename()).toBe('invoice-demo.pdf');
    const downloadedPath = await pdfDownload.path();
    expect(downloadedPath).not.toBeNull();
    const originalPdf = readFileSync(
      resolve(process.cwd(), 'materials/invoice-demo.pdf'),
    );
    const downloadedPdf = readFileSync(downloadedPath!);
    expect(downloadedPdf.equals(originalPdf)).toBe(true);

    // Excel на #payment
    const [excelPayment] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Скачать Excel/ }).click(),
    ]);
    expect(excelPayment.suggestedFilename()).toBe('zayavka-853933.xlsx');

    // Печать A4 на #payment при активном поиске Sinikon → все 10 строк
    await page.getByRole('button', { name: 'Поиск товаров' }).click();
    await page.getByPlaceholder('Название или артикул').fill('Sinikon');
    await expect(page.locator('#items button[data-item-id]')).toHaveCount(1);

    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('tr[data-print-item-id]:visible')).toHaveCount(10);
    const printHeight = await page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    expect(printHeight).toBeLessThanOrEqual(2200);
    await page.emulateMedia({ media: 'screen' });

    // На #paid при поиске Sinikon печать A4 выводит строго 9 строк, Excel тоже качается
    await page.locator('[data-stage-step="paid"]').click();
    const [excelPaid] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Скачать Excel/ }).click(),
    ]);
    expect(excelPaid.suggestedFilename()).toBe('zayavka-853933-paid.xlsx');

    await page.getByRole('button', { name: 'Поиск товаров' }).click();
    await page.getByPlaceholder('Название или артикул').fill('Sinikon');
    await expect(page.locator('#items button[data-item-id]')).toHaveCount(1);

    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('tr[data-print-item-id]:visible')).toHaveCount(9);
  });

  test('на мобильном 390×844 PDF виден без прокрутки на #payment и #approval, работают деления и адаптив на 9 ширинах', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    for (const stageHash of ['payment', 'approval'] as const) {
      await page.goto(`/#${stageHash}`);
      await page.evaluate(() => document.fonts.ready);

      const amountBox = await page.getByText('131 786 ₽').first().boundingBox();
      const pdfBox = await page
        .getByRole('link', { name: /Скачать счёт · PDF/ })
        .first()
        .boundingBox();
      expect(amountBox).not.toBeNull();
      expect(pdfBox).not.toBeNull();
      expect((amountBox?.y ?? 9999) + (amountBox?.height ?? 0)).toBeLessThanOrEqual(
        844,
      );
      expect((pdfBox?.y ?? 9999) + (pdfBox?.height ?? 0)).toBeLessThanOrEqual(
        844,
      );
    }

    // Нажатие на деление .marks сразу переключает этап
    await page.locator('[data-stage-mark="created"]').click();
    await expect(page).toHaveURL(/#created$/);
    await expect(
      page.getByRole('heading', { name: 'Мы приняли вашу заявку' }),
    ).toBeVisible();

    // Раскрытие выпадающего списка, выбор этапа и автоматическое сворачивание
    const mobileToggle = page.locator('[data-mobile-state]');
    await mobileToggle.click();
    await expect(mobileToggle).toHaveAttribute('aria-expanded', 'true');
    await page.locator('[data-stage-step="paid"]').click();
    await expect(page).toHaveURL(/#paid$/);
    await expect(mobileToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#items button[data-item-id]')).toHaveCount(9);

    // Проверка отсутствия горизонтальной прокрутки на всех 9 контрольных ширинах
    const widths = [320, 390, 600, 768, 860, 861, 1024, 1366, 1440];
    await page.goto('/#payment');
    for (const width of widths) {
      await page.setViewportSize({ width, height: 860 });
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(hasOverflow, `Horizontal overflow detected at ${width}px`).toBe(
        false,
      );
    }
  });

  test('сохранены функции V1: согласование аналога с фильтром, товар недоступен, 10/10, комментарии и работа без localStorage', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 860 });
    await page.goto('/?scenario=analog_approval');

    // Оставляем комментарий к позиции № 10 ДО согласования через карточку товара
    await page.locator('#items button[data-item-id="10"]').click();
    const dialog = page.locator('dialog[open]');
    await dialog.getByRole('button', { name: 'Комментарий менеджеру' }).click();
    await dialog
      .getByPlaceholder(/Уточните требования/)
      .fill('Уточните сертификат на усиленный тройник');
    await dialog.getByRole('button', { name: 'Отправить' }).click();
    await expect(
      dialog.getByText('Уточните сертификат на усиленный тройник'),
    ).toBeVisible();
    await page.keyboard.press('Escape');

    // Включаем фильтр «На согласовании (1)» и согласуем замену
    await page.getByRole('button', { name: 'Поиск товаров' }).click();
    await page.getByRole('button', { name: 'На согласовании (1)' }).click();
    await expect(page.locator('#items button[data-item-id]')).toHaveCount(1);

    await page.getByRole('button', { name: 'Согласовать замену' }).click();

    // Фильтр сбрасывается автоматически, все 10 строк видны, 138 266 ₽ и 2 версии с архивным PDF
    await expect(page.locator('#items button[data-item-id]')).toHaveCount(10);
    await expect(page.getByText('138 266 ₽').first()).toBeVisible();
    await expect(page.getByText('+6 480 ₽', { exact: true })).toBeVisible();
    await expect(page.getByText('Заменён')).toBeVisible();
    await expect(page.getByText('Актуальный')).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Архивный PDF DEMO-853933/ }),
    ).toBeVisible();

    // В истории комментарий (до согласования) идёт раньше события согласования
    await page.getByRole('button', { name: 'История заявки' }).click();
    const historyItems = await dialog
      .getByRole('list', { name: 'Хронология обработки заявки' })
      .locator('li')
      .allInnerTexts();
    const commentIndex = historyItems.findIndex((text) =>
      text.includes('Комментарий к позиции № 10'),
    );
    const approvalIndex = historyItems.findIndex((text) =>
      text.includes('Покупатель согласовал замену'),
    );
    expect(commentIndex).toBeGreaterThan(-1);
    expect(approvalIndex).toBeGreaterThan(commentIndex);
    await page.keyboard.press('Escape');

    // Откат и отклонение аналога
    await page.getByRole('button', { name: 'Изменить решение' }).click();
    await page.getByRole('button', { name: 'Отклонить' }).click();
    await expect(page.getByText('131 786 ₽').first()).toBeVisible();

    // Товар недоступен
    await page.goto('/?scenario=item_unavailable');
    await expect(page.getByText('Нет у поставщиков').first()).toBeVisible();
    await expect(
      page.getByText(/зафиксирована формулировка на момент выставления счёта/),
    ).toBeVisible();

    // 10 из 10 (демо) на узком экране 320px без переполнения
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/?scenario=ready_demo');
    await expect(page.getByText('137 586 ₽').first()).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Скачать счёт · PDF/ }),
    ).toHaveCount(0);
    const overflow320 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow320).toBe(false);
  });

  test('работает при отключённом localStorage (SecurityError), сбрасывает черновик и переносит длинные ссылки', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          throw new DOMException(
            'Access is denied for this document.',
            'SecurityError',
          );
        },
      });
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#payment');

    await expect(
      page.getByRole('heading', { name: 'Подобрано 9 из 10 позиций' }),
    ).toBeVisible();

    // Открываем карточку № 10, вводим длинную ссылку и проверяем перенос в истории на 390px
    await page.locator('#items button[data-item-id="10"]').click();
    const dialog = page.locator('dialog[open]');
    await dialog.getByRole('button', { name: 'Комментарий менеджеру' }).click();
    await expect(
      dialog.getByText('Только на текущую сессию (localStorage отключён)'),
    ).toBeVisible();

    const longUrl =
      'https://supplier.example.com/catalog/pipes/outer-sewage/dn160-110-45-reinforced-specification-sheet-2026-rev42-final.pdf';
    await dialog.getByPlaceholder(/Уточните требования/).fill(longUrl);
    await dialog.getByRole('button', { name: 'Отправить' }).click();
    await expect(dialog.getByText(longUrl)).toBeVisible();

    // Вводим неотправленный черновик и переключаем этап → черновик сброшен
    await dialog.getByRole('button', { name: 'Комментарий менеджеру' }).click();
    await dialog
      .getByPlaceholder(/Уточните требования/)
      .fill('Неотправленный черновик');
    await page.keyboard.press('Escape');

    // Проверяем перенос длинной ссылки в истории на 390px
    await page.locator('[data-mobile-state]').click();
    await page.getByRole('button', { name: 'История заявки' }).click();
    await expect(dialog.getByText(longUrl)).toBeVisible();
    const overflow390 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow390).toBe(false);
    await page.keyboard.press('Escape');

    // Переключаем этап на #created и проверяем, что черновик и комментарий изолированы
    await page.locator('[data-stage-mark="created"]').click();
    await page.locator('#items button[data-item-id="10"]').click();
    await expect(dialog.getByText(longUrl)).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Комментарий менеджеру' }).click();
    await expect(dialog.getByPlaceholder(/Уточните требования/)).toHaveValue('');

    expect(pageErrors).toEqual([]);
  });
});
