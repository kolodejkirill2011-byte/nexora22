// Валюта отображения: цены и расчёты хранятся в BYN; USD/EUR — справочный пересчёт.
(() => {
  const rates = { USD: 3.0228, EUR: 3.2848 };
  let currency = 'BYN';
  const fmt = value => {
    const amount = currency === 'BYN' ? value : value / rates[currency];
    const digits = currency === 'BYN' ? 0 : 2;
    return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(amount) + ' ' + currency;
  };
  const renderStatic = () => document.querySelectorAll('[data-byn]').forEach(node => { node.textContent = fmt(Number(node.dataset.byn)); });
  const refresh = () => {
    document.querySelectorAll('.currency-switch button').forEach(b => b.classList.toggle('is-active', b.dataset.currency === currency));
    renderStatic();
    document.dispatchEvent(new CustomEvent('nexora:currency-change'));
  };
  document.querySelectorAll('.currency-switch button').forEach(b => b.addEventListener('click', () => { currency=b.dataset.currency; try{localStorage.setItem('nexoraCurrency',currency)}catch(e){} refresh(); }));
  try { const saved=localStorage.getItem('nexoraCurrency'); if(['BYN','USD','EUR'].includes(saved)) currency=saved; } catch(e){}
  window.NEXORA = { formatMoney: fmt, getCurrency: () => currency, getRates: () => ({...rates}) };
  refresh();
  // Курсы НБРБ обновляются автоматически; при недоступности API остаётся последний резервный курс.
  Promise.all(['USD','EUR'].map(code => fetch(`https://api.nbrb.by/exrates/rates/${code}?parammode=2`).then(r=>r.ok?r.json():null).then(d=>{if(d&&Number(d.Cur_OfficialRate)>0) rates[code]=Number(d.Cur_OfficialRate)}).catch(()=>{}))).then(refresh);
})();

const menuButton=document.querySelector('.menu-toggle');const navigation=document.querySelector('.main-nav');if(menuButton&&navigation){menuButton.addEventListener('click',()=>{const opened=navigation.classList.toggle('open');menuButton.setAttribute('aria-expanded',String(opened));menuButton.textContent=opened?'×':'☰'});navigation.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{navigation.classList.remove('open');menuButton.setAttribute('aria-expanded','false');menuButton.textContent='☰'}));}

// Пошаговое оформление заказа NEXORA: предварительная оценка + выбор SMS/Telegram.
const orderForm = document.querySelector('#order-form');
if (orderForm) {
  const steps = [...orderForm.querySelectorAll('.order-step')];
  const progressFill = document.querySelector('#progress-fill');
  const stepCaption = document.querySelector('#step-caption');
  const progressPercent = document.querySelector('#progress-percent');
  const estimateNode = document.querySelector('#order-estimate');
  const summaryNode = document.querySelector('#order-summary-content');
  const statusNode = orderForm.querySelector('.form-status');
  let currentStep = 1;
  let importedExtraPageCount = null;
  const money = value => window.NEXORA.formatMoney(value);
  const selectedPackage = () => orderForm.querySelector('input[name="Тип сайта"]:checked');
  const getEstimate = () => {
    const chosen = selectedPackage();
    if (!chosen || chosen.value === 'Интернет-магазин') return null;
    const base = Number(chosen.dataset.price || 0);
    const pageValue = Number(orderForm.querySelector('#order-pages').value || 0);
    const includedPages = chosen.value === 'Лендинг' ? 1 : chosen.value === 'Бизнес-сайт' ? 5 : 10;
    const extraPageCount = importedExtraPageCount !== null ? importedExtraPageCount : (pageValue ? Math.max(0, pageValue - includedPages) : 0);
    const extras = [...orderForm.querySelectorAll('.order-addon input:checked')];
    const extrasTotal = extras.reduce((sum, item) => sum + Number(item.dataset.price || 0), 0);
    return base + extraPageCount * 45 + extrasTotal;
  };
  const updateEstimate = () => {
    const chosen = selectedPackage();
    const total = getEstimate();
    estimateNode.textContent = total === null ? 'Индивидуально' : 'от ' + money(total);
    document.querySelector('#estimate-disclaimer').textContent = chosen && chosen.value === 'Интернет-магазин'
      ? 'Стоимость интернет-магазина рассчитаем после уточнения каталога и функций'
      : 'Предварительно; точную сумму подтвердим после обсуждения';
  };
  const makeOrderMessage = () => {
    const chosen = selectedPackage();
    const data = new FormData(orderForm);
    const total = getEstimate();
    const extras = [...orderForm.querySelectorAll('.order-addon input:checked')].map(item => `${item.value} (+${money(Number(item.dataset.price || 0))})`);
    return [
      'НОВАЯ ЗАЯВКА NEXORA',
      `Имя: ${data.get('Имя') || 'не указано'}`,
      `Телефон клиента: ${data.get('Телефон клиента') || 'не указан'}`,
      `Тип сайта: ${chosen ? chosen.value : 'не указан'}`,
      `Сфера бизнеса: ${data.get('Сфера бизнеса') || 'не указана'}`,
      `Бюджет: ${data.get('Бюджет') || 'не указан'}`,
      `Желаемые сроки: ${data.get('Сроки') || 'не указаны'}`,
      `Количество страниц: ${data.get('Количество страниц') || 'не указано'}`,
      `Дополнительно: ${extras.length ? extras.join(', ') : 'не выбрано'}`,
      `Пожелания: ${data.get('Пожелания') || 'не указаны'}`,
      `Предварительная стоимость: ${total === null ? 'индивидуальный расчёт' : 'от ' + money(total)}`,
      `Связь: ${data.get('Способ связи') || 'не указана'}`
    ].join('\n');
  };
  const updateSummary = () => {
    const chosen = selectedPackage();
    const data = new FormData(orderForm);
    const total = getEstimate();
    const rows = [
      ['Тип сайта', chosen ? chosen.value : '—'],
      ['Сфера', data.get('Сфера бизнеса') || 'Не указана'],
      ['Бюджет', data.get('Бюджет') || 'Не выбран'],
      ['Сроки', data.get('Сроки') || 'Не указаны'],
      ['Страницы', data.get('Количество страниц') || 'Пока не знаю'],
      ['Дополнительно', data.getAll('Дополнительно').join(', ') || 'Не выбрано'],
      ['Контакт', data.get('Имя') || 'Имя не указано'],
      ['Способ связи', data.get('Способ связи') || 'SMS']
    ];
    summaryNode.innerHTML = rows.map(([label, value]) => `<div class="summary-row"><span>${label}</span><strong>${String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}</strong></div>`).join('') +
      `<div class="summary-row total"><span>Предварительная стоимость</span><strong>${total === null ? 'Индивидуально' : 'от ' + money(total)}</strong></div>`;
  };
  const showStep = number => {
    currentStep = Math.max(1, Math.min(3, number));
    steps.forEach(step => { const active = Number(step.dataset.step) === currentStep; step.hidden = !active; step.classList.toggle('is-active', active); });
    progressFill.style.width = `${currentStep / 3 * 100}%`;
    stepCaption.textContent = `ШАГ ${currentStep} ИЗ 3`;
    progressPercent.textContent = `${Math.round(currentStep / 3 * 100)}%`;
    if (currentStep === 2) updateEstimate();
    if (currentStep === 3) updateSummary();
    statusNode.hidden = true;
    orderForm.scrollIntoView({behavior:'smooth', block:'start'});
  };
  orderForm.querySelectorAll('.next-step').forEach(button => button.addEventListener('click', () => {
    if (currentStep === 1 && !selectedPackage()) return;
    if (currentStep === 2) updateEstimate();
    showStep(currentStep + 1);
  }));
  orderForm.querySelectorAll('.back-step').forEach(button => button.addEventListener('click', () => showStep(currentStep - 1)));
  document.querySelector('#edit-order').addEventListener('click', () => showStep(1));
  orderForm.querySelectorAll('input[name="Тип сайта"], #order-pages, .order-addon input').forEach(control => control.addEventListener('change', updateEstimate));
  orderForm.addEventListener('submit', async event => {
    event.preventDefault();
    const nameField = orderForm.querySelector('input[name="Имя"]');
    const phoneField = orderForm.querySelector('input[name="Телефон клиента"]');
    const consent = orderForm.querySelector('input[name="Согласие"]');
    if (!nameField.value.trim() || !phoneField.value.trim() || !consent.checked) {
      statusNode.textContent = 'Заполните имя, телефон и подтвердите согласие на связь.';
      statusNode.dataset.state = 'error'; statusNode.hidden = false; return;
    }
    const message = makeOrderMessage();
    const method = orderForm.querySelector('input[name="Способ связи"]:checked').value;
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    statusNode.replaceChildren();
    statusNode.dataset.state = 'success';
    statusNode.hidden = false;

    const intro = document.createElement('p');
    intro.className = 'send-result-text';
    intro.textContent = method === 'SMS'
      ? (isMobile ? 'Заявка подготовлена. Нажмите «Открыть SMS», проверьте текст и отправьте сообщение.' : 'Заявка подготовлена. На этом компьютере SMS-приложение может быть недоступно, поэтому страница не будет перенаправлять вас на пустой экран.')
      : 'Заявка подготовлена. Скопируйте её и откройте Telegram — останется вставить текст в чат и отправить.';
    statusNode.appendChild(intro);

    const actions = document.createElement('div');
    actions.className = 'send-result-actions';
    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.className = 'send-result-button';
    copyButton.textContent = 'Скопировать заявку';
    copyButton.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(message);
        copyButton.textContent = 'Скопировано ✓';
      } catch (error) {
        window.prompt('Скопируйте текст заявки:', message);
      }
    });
    actions.appendChild(copyButton);

    const telegramLink = document.createElement('a');
    telegramLink.className = 'send-result-link';
    telegramLink.href = 'https://t.me/K_kiryha';
    telegramLink.target = '_blank';
    telegramLink.rel = 'noopener noreferrer';
    telegramLink.textContent = 'Открыть Telegram ↗';
    actions.appendChild(telegramLink);

    if (isMobile) {
      const separator = /iPhone|iPad|iPod/i.test(navigator.userAgent) ? '&' : '?';
      const smsLink = document.createElement('a');
      smsLink.className = 'send-result-link';
      smsLink.href = `sms:+375292230700${separator}body=${encodeURIComponent(message)}`;
      smsLink.textContent = 'Открыть SMS ↗';
      if (method === 'SMS') smsLink.classList.add('is-primary');
      actions.appendChild(smsLink);
    } else {
      const phoneLink = document.createElement('a');
      phoneLink.className = 'send-result-link';
      phoneLink.href = 'tel:+375292230700';
      phoneLink.textContent = 'Позвонить: +375 29 223-07-00';
      actions.appendChild(phoneLink);
    }
    if (method === 'Telegram') telegramLink.classList.add('is-primary');
    statusNode.appendChild(actions);
  });
  // Если клиент пришёл из калькулятора на странице услуг, переносим его выбор в заказ.
  const params = new URLSearchParams(window.location.search);
  const incomingPackage = params.get('package');
  const incomingEstimate = params.get('estimate');
  const incomingPages = params.get('pages');
  const incomingExtras = params.get('extras');
  const incomingExtraPageCount = params.get('extraPageCount');
  if (incomingPackage) {
    const aliases = {'Премиум':'Премиум-сайт'};
    const packageValue = aliases[incomingPackage] || incomingPackage;
    const match = [...orderForm.querySelectorAll('input[name="Тип сайта"]')].find(item => item.value === packageValue);
    if (match) match.checked = true;
  }
  if (incomingEstimate) {
    const wishes = orderForm.querySelector('textarea[name="Пожелания"]');
    if (wishes) wishes.value = incomingEstimate;
    if (incomingPages) {
      const pagesField = orderForm.querySelector('#order-pages');
      const wantedPages = Number(incomingPages);
      if ([0,1,3,5,8,10,12].includes(wantedPages)) pagesField.value = String(wantedPages);
      else if (Number.isFinite(wantedPages) && wantedPages > 0) {
        const customOption = document.createElement('option');
        customOption.value = String(wantedPages); customOption.textContent = `${wantedPages} страниц (из калькулятора)`;
        pagesField.add(customOption); pagesField.value = String(wantedPages);
      }
    }
    if (incomingExtraPageCount !== null && Number.isFinite(Number(incomingExtraPageCount))) importedExtraPageCount = Math.max(0, Number(incomingExtraPageCount));
    if (incomingExtras) {
      const names = incomingExtras.split('|').filter(Boolean);
      orderForm.querySelectorAll('.order-addon input').forEach(item => {
        item.checked = names.some(name => item.value.startsWith(name));
      });
    }
    showStep(2);
  }
  updateEstimate();
  document.addEventListener('nexora:currency-change', updateEstimate);
}

// Калькулятор стоимости: предварительная оценка по выбранному пакету и опциям.
const estimatePackage = document.querySelector('#site-package');
if (estimatePackage) {
  const extraPages = document.querySelector('#extra-pages');
  const totalNode = document.querySelector('#estimate-total');
  const descriptionNode = document.querySelector('#package-description');
  const submitEstimate = document.querySelector('#estimate-submit');
  const packageDescriptions = {
    landing: 'Одностраничный сайт, современный дизайн и адаптация под мобильные устройства.',
    business: 'До 5 страниц, SEO-оптимизация и уникальный дизайн.',
    premium: 'До 10 страниц, расширенный функционал и индивидуальный подход.'
  };
  const packageNames = { landing: 'Лендинг', business: 'Бизнес-сайт', premium: 'Премиум' };
  const money = value => window.NEXORA.formatMoney(value);
  const updateEstimate = () => {
    const selected = estimatePackage.options[estimatePackage.selectedIndex];
    const packagePrice = Number(selected.dataset.price || 0);
    const pages = Math.max(0, Math.min(10, Number(extraPages.value) || 0));
    extraPages.value = pages;
    const selectedOptions = [...document.querySelectorAll('.estimate-option input:checked')];
    const optionsPrice = selectedOptions.reduce((sum, item) => sum + Number(item.value), 0);
    const total = packagePrice + pages * 45 + optionsPrice;
    totalNode.textContent = money(total);
    descriptionNode.textContent = packageDescriptions[estimatePackage.value];
    const extras = selectedOptions.map(item => item.dataset.name);
    const details = `Пакет: ${packageNames[estimatePackage.value]}. Дополнительные страницы: ${pages}. Дополнительные возможности: ${extras.length ? extras.join(', ') : 'не выбраны'}. Предварительная стоимость: ${money(total)}.`;
    submitEstimate.href = 'contact.html?estimate=' + encodeURIComponent(details) + '&package=' + encodeURIComponent(packageNames[estimatePackage.value]);
  };
  estimatePackage.addEventListener('change', updateEstimate);
  extraPages.addEventListener('input', updateEstimate);
  document.querySelectorAll('.estimate-option input').forEach(item => item.addEventListener('change', updateEstimate));
  document.querySelectorAll('.number-step').forEach(button => button.addEventListener('click', () => {
    extraPages.value = Math.max(0, Math.min(10, (Number(extraPages.value) || 0) + Number(button.dataset.step)));
    updateEstimate();
  }));
  updateEstimate();
  document.addEventListener('nexora:currency-change', updateEstimate);
}



// Отдельный конфигуратор NEXORA с передачей параметров в существующую форму заказа.
const calculator = document.querySelector('.configurator');
if (calculator) {
  const packageData = {
    landing: {name:'Лендинг', price:180, included:1},
    business: {name:'Бизнес-сайт', price:450, included:5},
    premium: {name:'Премиум-сайт', price:900, included:10},
    shop: {name:'Интернет-магазин', price:null, included:0}
  };
  let extraPages = 0;
  const selected = () => calculator.querySelector('input[name="calc-package"]:checked').value;
  const money = value => window.NEXORA.formatMoney(value);
  const update = () => {
    const key = selected();
    const plan = packageData[key];
    const extras = [...calculator.querySelectorAll('.addon-option input:checked')];
    const extrasTotal = extras.reduce((sum, item) => sum + Number(item.value), 0);
    const total = plan.price === null ? null : plan.price + extraPages * 45 + extrasTotal;
    document.querySelector('#pages-count').textContent = extraPages;
    document.querySelector('#summary-package').textContent = plan.name;
    document.querySelector('#summary-pages').textContent = String(extraPages);
    document.querySelector('#summary-addons').textContent = extras.length ? extras.map(x => x.dataset.name).join(', ') : 'Не выбраны';
    document.querySelector('#calc-total').textContent = total === null ? 'Индивидуально' : money(total);
    document.querySelector('#calc-note').textContent = total === null ? 'Рассчитаем после уточнения каталога и функций.' : 'Финальная стоимость зависит от деталей задачи.';
    document.querySelector('#calc-step-label').textContent = key === 'shop' ? '01 / 03 · ИНДИВИДУАЛЬНО' : '01 / 03 · ГОТОВО К РАСЧЁТУ';
    const pageSelect = extraPages === 0 ? '0' : String(Math.min(12, plan.included + extraPages));
    const details = `Пакет: ${plan.name}. Дополнительные страницы: ${extraPages}. Дополнительные возможности: ${extras.length ? extras.map(x => `${x.dataset.name} (+${money(Number(x.value))})`).join(', ') : 'не выбраны'}. Предварительная стоимость: ${total === null ? 'индивидуальный расчёт' : money(total)}.`;
    const params = new URLSearchParams({package:plan.name, estimate:details, pages:pageSelect, extraPageCount:String(extraPages), extras:extras.map(x=>x.dataset.name).join('|')});
    document.querySelector('#calculator-submit').href = 'contact.html?' + params.toString();
  };
  calculator.querySelectorAll('input[name="calc-package"], .addon-option input').forEach(input => input.addEventListener('change', update));
  document.querySelector('#pages-minus').addEventListener('click', () => { extraPages = Math.max(0, extraPages - 1); update(); });
  document.querySelector('#pages-plus').addEventListener('click', () => { extraPages = Math.min(10, extraPages + 1); update(); });
  update();
  document.addEventListener('nexora:currency-change', update);
}

// Интерактивное портфолио: фильтры и карточки с подробным просмотром.
(() => {
 const filters=[...document.querySelectorAll('.portfolio-filters [data-filter]')];
 const cards=[...document.querySelectorAll('.interactive-project')];
 filters.forEach(btn=>btn.addEventListener('click',()=>{filters.forEach(b=>b.classList.toggle('is-active',b===btn));cards.forEach(card=>{card.hidden=btn.dataset.filter!=='all'&&card.dataset.category!==btn.dataset.filter;});}));
 const data={auto:{title:'Auto Shine',description:'Концепция сайта для премиального детейлинга. Главная задача — показать качество сервиса, объяснить направления ухода и привести посетителя к записи.',features:['Первый экран с позиционированием','Карточки услуг и преимуществ','Сценарий записи и контакты'],visual:'auto-preview'},barber:{title:'The Barber Club',description:'Концепция сайта барбершопа с выразительной типографикой, атмосферной подачей услуг и простым сценарием онлайн-записи.',features:['Фирменная визуальная подача','Услуги и прайс','Блок мастеров и запись'],visual:'barber-preview'},estate:{title:'Nova Estate',description:'Концепция сайта агентства недвижимости: акцент на объектах, визуальной подаче и удобном запросе подробностей.',features:['Презентация объектов','Галерея и характеристики','Форма запроса консультации'],visual:'estate-preview'}};
 const modal=document.querySelector('#project-modal');
 if(modal){const close=()=>{modal.classList.remove('is-open');modal.setAttribute('aria-hidden','true');document.body.classList.remove('modal-open');};document.querySelectorAll('.project-open').forEach(btn=>btn.addEventListener('click',()=>{const key=btn.closest('[data-project]').dataset.project;const d=data[key];document.querySelector('#project-modal-title').textContent=d.title;document.querySelector('#project-modal-description').textContent=d.description;document.querySelector('#project-modal-features').innerHTML=d.features.map(x=>`<span>✓ ${x}</span>`).join('');document.querySelector('#project-modal-visual').className='project-modal__visual '+d.visual;modal.classList.add('is-open');modal.setAttribute('aria-hidden','false');document.body.classList.add('modal-open');modal.querySelector('.project-modal__close').focus();}));modal.querySelectorAll('[data-modal-close]').forEach(el=>el.addEventListener('click',close));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.classList.contains('is-open'))close();});}
})();

// Бесплатный мини-аудит: готовим обращение в Telegram; автоматическая проверка без серверной части не заявляется.
const auditForm=document.querySelector('#audit-form');
if(auditForm){auditForm.addEventListener('submit',async e=>{e.preventDefault();const d=new FormData(auditForm);const message=['ЗАПРОС НА БЕСПЛАТНЫЙ МИНИ-АУДИТ NEXORA',`Сайт: ${d.get('Ссылка на сайт')}`,`Имя: ${d.get('Имя')}`,`Контакт для ответа: ${d.get('Контакт')}`].join('\n');const status=document.querySelector('#audit-status');try{await navigator.clipboard.writeText(message);status.textContent='Текст запроса скопирован. Открываем Telegram — вставьте сообщение и отправьте его.';}catch(err){status.textContent='Открываем Telegram. Если текст не скопировался, отправьте ссылку на сайт вручную.';}window.location.href='https://t.me/K_kiryha';});}
