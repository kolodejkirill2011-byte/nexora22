// Отправка заявки на сервер NEXORA. Перехватывает старую SMS/Telegram-отправку формы.
document.addEventListener('submit', async (event) => {
  const form = event.target;
  if (!form || form.id !== 'order-form') return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const status = form.querySelector('.form-status');
  const fd = new FormData(form);
  const chosen = form.querySelector('input[name="Тип сайта"]:checked');
  const consent = form.querySelector('input[name="Согласие"]');
  const name = String(fd.get('Имя') || '').trim();
  const contact = String(fd.get('Телефон клиента') || '').trim();
  if (!name || !contact || !consent?.checked) {
    status.textContent = 'Заполните имя, контакт и подтвердите согласие.';
    status.dataset.state = 'error'; status.hidden = false; return;
  }
  status.textContent = 'Отправляем заявку…'; status.dataset.state = 'loading'; status.hidden = false;
  const message = [
    `Сфера бизнеса: ${fd.get('Сфера бизнеса') || 'не указана'}`,
    `Бюджет: ${fd.get('Бюджет') || 'не указан'}`,
    `Сроки: ${fd.get('Сроки') || 'не указаны'}`,
    `Страниц: ${fd.get('Количество страниц') || 'не указано'}`,
    `Дополнительно: ${fd.getAll('Дополнительно').join(', ') || 'нет'}`,
    `Пожелания: ${fd.get('Пожелания') || 'нет'}`
  ].join('\n');
  try {
    const response = await fetch('/.netlify/functions/create-lead', {
      method:'POST', headers:{'content-type':'application/json'},
      body:JSON.stringify({name,contact,contact_method:fd.get('Способ связи')||'не указан',service:chosen?.value||'Разработка сайта',budget:null,message,consent:consent.checked})
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Не удалось отправить заявку');
    status.textContent = 'Заявка успешно отправлена! Мы свяжемся с вами выбранным способом.';
    status.dataset.state = 'success';
    form.reset();
  } catch (error) {
    status.textContent = error.message || 'Ошибка отправки. Попробуйте позже.';
    status.dataset.state = 'error';
  }
}, true);
