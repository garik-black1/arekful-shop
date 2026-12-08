/**
 * Карта страниц: отсюда берутся title/description/canonical и sitemap.
 * nav — подсветка активного пункта меню (значение в data-page у <body>).
 */
export const pages = [
  {
    file: 'index.html',
    nav: 'home',
    path: '/',
    title: 'Arekful_shop — IT-студия для малого бизнеса',
    description:
      'Telegram-боты, Mini Apps, сайты, автоматизация, CRM и AI-решения для малого бизнеса. Понятные сроки, фиксированные цены от 6 000 ₽.',
    priority: '1.0',
    changefreq: 'weekly',
  },
  {
    file: 'services.html',
    nav: 'services',
    path: '/services.html',
    title: 'Услуги — Arekful_shop',
    description:
      'Каталог услуг IT-студии: Telegram-боты, Mini Apps, сайты и веб-приложения, автоматизация, CRM-интеграции, AI-решения, индивидуальная разработка.',
    priority: '0.9',
    changefreq: 'monthly',
  },
  {
    file: 'portfolio.html',
    nav: 'portfolio',
    path: '/portfolio.html',
    title: 'Портфолио и демо-концепты — Arekful_shop',
    description:
      'Демонстрационные концепты цифровых продуктов: боты, Mini Apps, сайты, дашборды и AI-ассистенты. Позже здесь появятся реальные кейсы студии.',
    priority: '0.8',
    changefreq: 'monthly',
  },
  {
    file: 'prices.html',
    nav: 'prices',
    path: '/prices.html',
    title: 'Цены — Arekful_shop',
    description:
      'Три ценовые категории: базовые решения 6 000–9 000 ₽, стандартные 10 000–15 000 ₽, продвинутые 16 000–20 000 ₽. Калькулятор предварительной оценки.',
    priority: '0.9',
    changefreq: 'monthly',
  },
  {
    file: 'about.html',
    nav: 'about',
    path: '/about.html',
    title: 'О студии — Arekful_shop',
    description:
      'Небольшая IT-студия для малого бизнеса: принципы работы, процесс, стек и зона ответственности. Без агентского пафоса и скрытых доплат.',
    priority: '0.7',
    changefreq: 'monthly',
  },
  {
    file: 'faq.html',
    nav: 'faq',
    path: '/faq.html',
    title: 'FAQ — частые вопросы — Arekful_shop',
    description:
      'Сроки, оплата, правки, поддержка, права на код и интеграции: ответы на вопросы, которые задают до старта проекта.',
    priority: '0.7',
    changefreq: 'monthly',
  },
  {
    file: 'contacts.html',
    nav: 'contacts',
    path: '/contacts.html',
    title: 'Контакты и заявка — Arekful_shop',
    description:
      'Опишите задачу: подберём формат, назовём стоимость и срок. Форма заявки, Telegram и ответ в течение рабочего дня.',
    priority: '0.9',
    changefreq: 'monthly',
  },
  {
    file: 'privacy.html',
    nav: 'privacy',
    path: '/privacy.html',
    title: 'Политика конфиденциальности — Arekful_shop',
    description:
      'Как Arekful_shop обрабатывает персональные данные, полученные через формы сайта, и как их удалить.',
    priority: '0.3',
    changefreq: 'yearly',
  },
  {
    file: '404.html',
    nav: '404',
    path: '/404.html',
    title: 'Страница не найдена — Arekful_shop',
    description: 'Такой страницы нет. Вернитесь на главную или посмотрите услуги студии.',
    priority: '0.1',
    changefreq: 'yearly',
    noindex: true,
  },
];
