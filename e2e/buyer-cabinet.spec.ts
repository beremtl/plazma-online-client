import { expect, test } from '@playwright/test';

test.describe('Кабинет покупателя · Заявка № 853933', () => {
  test('показывает исходную заявку 9 из 10, падежи, реквизиты, партии и сохраняет комментарии после перезагрузки', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: /Заявка №\s*853933/ })).toBeVisible();
    await expect(page.getByText('131 786 ₽').first()).toBeVisible();
    await expect(page.getByText('Оплата: Не оплачен')).toBeVisible();
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '90');
    await expect(
      page
        .getByRole('table')
        .getByText('Без учёта 1 позиции в подборе — итог может измениться'),
    ).toBeVisible();
    await expect(page.getByText('График отгрузки по партиям')).toBeVisible();
    await expect(page.getByText(/Партия 1 · 7 позиций/)).toBeVisible();
    await expect(page.getByText(/Цены актуальны 3 рабочих дня/)).toBeVisible();

    // Комментарий менеджеру по позиции № 10 сохраняется после перезагрузки и изолирован по сценарию
    const row10 = page.locator('tbody tr[data-item-id="10"]');
    await row10.getByRole('button', { name: 'Комментарий менеджеру' }).click();
    await row10
      .getByPlaceholder(/Уточните требования/)
      .fill('Подойдёт ли вариант с уплотнением EPDM?');
    await row10.getByRole('button', { name: 'Отправить' }).click();
    await expect(
      row10.getByText('Подойдёт ли вариант с уплотнением EPDM?'),
    ).toBeVisible();

    // После F5 комментарий остаётся на месте
    await page.reload();
    await expect(
      page
        .locator('tbody tr[data-item-id="10"]')
        .getByText('Подойдёт ли вариант с уплотнением EPDM?'),
    ).toBeVisible();

    // Переключение на «Заявка получена» не переносит комментарий из 9/10
    await page.getByLabel(/Демо-сценарий/).selectOption('received');
    await expect(
      page.getByText('Подойдёт ли вариант с уплотнением EPDM?'),
    ).toHaveCount(0);
    await page.getByLabel(/Демо-сценарий/).selectOption('partial_unpaid');

    // Реквизиты с сохранением ведущих нулей ИНН и КПП
    await page.getByRole('button', { name: 'Реквизиты' }).click();
    await expect(page.getByText('0000000000')).toBeVisible();
    await expect(page.getByText('000000000', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Скрыть реквизиты' }).click();

    // Раскрываемая история обработки содержит и базовые события, и новый комментарий
    await page.getByRole('button', { name: /История обработки заявки/ }).click();
    await expect(page.getByText('Заявка № 853933 зарегистрирована')).toBeVisible();
    await expect(page.getByText('Комментарий к позиции № 10')).toBeVisible();

    // В интерфейсе нет технических имён файлов и «SN8 вместо SN4»
    await expect(page.locator('body')).not.toContainText('order.json');
    await expect(page.locator('body')).not.toContainText('вместо SN4');
    expect(consoleErrors).toEqual([]);
  });

  test('согласование аналога под фильтром не ломает список и сохраняет хронологию истории', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // 1. Выбираем сценарий согласования аналога
    await page.getByLabel(/Демо-сценарий/).selectOption('analog_approval');
    await expect(page).toHaveURL(/\?scenario=analog_approval/);

    // 2. Оставляем комментарий ДО согласования
    const row10 = page.locator('tbody tr[data-item-id="10"]');
    await row10.getByRole('button', { name: 'Комментарий менеджеру' }).click();
    await row10
      .getByPlaceholder(/Уточните требования/)
      .fill('Уточните сертификат на усиленный тройник');
    await row10.getByRole('button', { name: 'Отправить' }).click();

    // 3. Включаем фильтр «На согласовании (1)» и согласуем замену
    await page.getByRole('button', { name: /На согласовании/ }).click();
    const itemRows = page.locator('tbody tr[data-item-id]:visible');
    await expect(itemRows).toHaveCount(1);

    await page.getByRole('button', { name: /Согласовать замену/ }).click();

    // Все 10 строк остаются видимыми, пустой экран не появляется
    await expect(itemRows).toHaveCount(10);
    await expect(page.getByText(/ничего не найдено/)).toBeHidden();
    await expect(page.getByText('138 266 ₽').first()).toBeVisible();
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    await expect(page.getByText('Оплата: Счёт не выставлен')).toBeVisible();

    // В истории комментарий (до согласования) идёт раньше события согласования
    await page.getByRole('button', { name: /История обработки заявки/ }).click();
    const historyItems = await page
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

    // История версий предложения автоматически раскрывается: № 1 Заменён -> № 2 Актуальный (+6 480 ₽)
    const revisionsTable = page.locator('aside table');
    await expect(revisionsTable.getByText('Заменён')).toBeVisible();
    await expect(revisionsTable.getByText('Актуальный')).toBeVisible();
    await expect(revisionsTable.getByText('+6 480 ₽')).toBeVisible();

    // Откат и отклонение аналога
    await page.getByRole('button', { name: 'Изменить решение' }).click();
    await page.getByRole('button', { name: 'Отклонить' }).click();
    await expect(page.getByText('131 786 ₽').first()).toBeVisible();
    await expect(
      page.getByRole('table').getByText('Подбираем другой вариант'),
    ).toBeVisible();
  });

  test('сценарий «Товар недоступен» открывается по URL и поясняет формулировку в PDF', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?scenario=item_unavailable');

    await expect(page.getByLabel(/Демо-сценарий/)).toHaveValue('item_unavailable');
    await expect(page.getByText('Нет у поставщиков').first()).toBeVisible();
    await expect(page.getByText('Исключена из счёта').first()).toBeVisible();
    await expect(
      page.getByText(/зафиксирована формулировка на момент выставления счёта/),
    ).toBeVisible();
  });

  test('скачивание PDF-счёта и экспорт предложения в Excel работают', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const [pdfDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: /Скачать счёт · PDF/ }).click(),
    ]);
    expect(pdfDownload.suggestedFilename()).toBe('invoice-demo.pdf');

    const [excelDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Скачать Excel/ }).click(),
    ]);
    expect(excelDownload.suggestedFilename()).toBe('zayavka-853933.xlsx');
  });

  test('при активном поиске печатная версия @media print выводит все 10 позиций', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const searchInput = page.getByPlaceholder(/Поиск по названию/);
    await searchInput.fill('Sinikon');

    // На экране видна только 1 найденная строка
    await expect(page.locator('tbody tr[data-item-id]:visible')).toHaveCount(1);

    // В режиме печати выводятся все 10 строк, совпадая с итогом 131 786 ₽
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('tbody tr[data-item-id]:visible')).toHaveCount(10);
    await expect(page.getByLabel(/Демо-сценарий/)).toBeHidden();

    const printHeight = await page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    expect(printHeight).toBeLessThanOrEqual(2200);
  });

  test('на мобильном 390x844 (с веб-шрифтами) и 320px кнопка PDF на первом экране, а длинные ссылки и таблица версий не ломают ширину', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);

    // Кнопка PDF находится выше графика отгрузки и с большим запасом помещается в 844px
    const amountBox = await page.getByText('131 786 ₽').first().boundingBox();
    const downloadBox = await page
      .getByRole('link', { name: /Скачать счёт · PDF/ })
      .boundingBox();
    const shippingBox = await page
      .getByText('График отгрузки по партиям')
      .boundingBox();

    expect(amountBox).not.toBeNull();
    expect(downloadBox).not.toBeNull();
    expect(shippingBox).not.toBeNull();
    expect((amountBox?.y ?? 9999) + (amountBox?.height ?? 0)).toBeLessThanOrEqual(
      844,
    );
    expect(
      (downloadBox?.y ?? 9999) + (downloadBox?.height ?? 0),
    ).toBeLessThanOrEqual(780);
    expect(downloadBox?.y ?? 9999).toBeLessThan(shippingBox?.y ?? 0);

    // Длинная неразрывная ссылка в комментарии не расширяет страницу ни в карточке, ни в истории
    const longUrl =
      'https://supplier.example.com/catalog/pipes/outer-sewage/dn160-110-45-reinforced-specification-sheet-2026-rev42-final.pdf';
    const mobileCard10 = page.locator('li[data-item-id="10"]');
    await mobileCard10.getByRole('button', { name: 'Комментарий менеджеру' }).click();
    await mobileCard10.getByPlaceholder(/Уточните требования/).fill(longUrl);
    await mobileCard10.getByRole('button', { name: 'Отправить' }).click();

    await page.getByRole('button', { name: /История обработки заявки/ }).click();
    const overflow390 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow390).toBe(false);

    // Проверка узкого экрана 320px с раскрытой 2-строчной таблицей версий
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/?scenario=ready_demo');
    await page.evaluate(() => document.fonts.ready);

    const overflow320 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow320).toBe(false);

    const cardBox = await page.locator('aside[aria-labelledby="invoice-card-heading"]').boundingBox();
    const tableBox = await page.locator('aside table').boundingBox();
    expect(cardBox).not.toBeNull();
    expect(tableBox).not.toBeNull();
    expect((tableBox?.x ?? 0) + (tableBox?.width ?? 0)).toBeLessThanOrEqual(
      (cardBox?.x ?? 0) + (cardBox?.width ?? 0) + 1,
    );
  });

  test('работает при отключённом localStorage (SecurityError) и сбрасывает черновик комментария при смене сценария', async ({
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

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Приложение открывается без белого экрана и ошибок
    await expect(page.getByRole('heading', { name: /Заявка №\s*853933/ })).toBeVisible();
    await expect(page.getByText('131 786 ₽').first()).toBeVisible();

    // Вводим черновик комментария, не отправляем и переключаем сценарий
    const row10 = page.locator('tbody tr[data-item-id="10"]');
    await row10.getByRole('button', { name: 'Комментарий менеджеру' }).click();
    await expect(
      row10.getByText('Только на текущую сессию (localStorage отключён)'),
    ).toBeVisible();
    await row10.getByPlaceholder(/Уточните требования/).fill('Неотправленный черновик');

    await page.getByLabel(/Демо-сценарий/).selectOption('received');

    // Форма в новом сценарии закрыта и черновик не перенёсся
    await expect(row10.getByPlaceholder(/Уточните требования/)).toHaveCount(0);
    await row10.getByRole('button', { name: 'Комментарий менеджеру' }).click();
    await expect(row10.getByPlaceholder(/Уточните требования/)).toHaveValue('');

    // Отправка комментария в памяти без localStorage также работает без сбоя
    await row10.getByPlaceholder(/Уточните требования/).fill('Проверка без хранилища');
    await row10.getByRole('button', { name: 'Отправить' }).click();
    await expect(row10.getByText('Проверка без хранилища')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
