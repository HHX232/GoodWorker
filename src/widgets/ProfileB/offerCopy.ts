const text = {
  write: ['Написать', 'Message', 'संदेश', '发消息'],
  limit: [
    'Слишком много новых чатов. Попробуйте через 15 минут.',
    'Too many new chats. Try again in 15 minutes.',
    'बहुत सारी नई चैट। 15 मिनट बाद फिर कोशिश करें।',
    '新对话过多，请在 15 分钟后重试。'
  ],
  choose: ['Выбрать занятие', 'Choose a lesson', 'कक्षा चुनें', '选择课程'],
  ask: [
    'Обсудите формат и время занятий с репетитором.',
    'Ask the tutor about lesson formats and times.',
    'शिक्षक से कक्षा के प्रारूप और समय पर चर्चा करें।',
    '可向老师咨询课程形式和时间。'
  ],
  offers: ['Предложения', 'Offers', 'ऑफ़र', '课程'],
  myOffers: ['Мои предложения', 'My offers', 'मेरे ऑफ़र', '我的课程'],
  open: ['Запись открыта', 'Open for booking', 'बुकिंग खुली है', '开放预约'],
  start: ['Откройте запись на занятия', 'Start taking bookings', 'बुकिंग शुरू करें', '开启课程预约'],
  intro: [
    'Чтобы ученики могли записаться, опубликуйте хотя бы одно общедоступное предложение.',
    'Publish at least one public offer so students can book lessons.',
    'बुकिंग के लिए कम से कम एक सार्वजनिक ऑफ़र प्रकाशित करें।',
    '请至少发布一项公开课程，以便学生预约。'
  ],
  add: ['Создать предложение', 'Create offer', 'ऑफ़र बनाएँ', '创建课程'],
  import: ['Импорт из Куфара', 'Import from Kufar', 'Kufar से आयात करें', '从 Kufar 导入'],
  preview: ['Как видит ученик', 'Student view', 'छात्र का दृश्य', '学生视角'],
  edit: ['Изменить предложение', 'Edit offer', 'ऑफ़र संपादित करें', '编辑课程'],
  one: ['Индивидуально', 'One-to-one', 'व्यक्तिगत', '一对一'],
  group: ['В группе', 'Group', 'समूह में', '小组课'],
  all: ['Все', 'All', 'सभी', '全部'],
  prev: ['Предыдущее предложение', 'Previous offer', 'पिछला ऑफ़र', '上一项'],
  next: ['Следующее предложение', 'Next offer', 'अगला ऑफ़र', '下一项'],
  each: ['за занятие', 'per lesson', 'प्रति कक्षा', '每节课'],
  book: ['Записаться', 'Book lesson', 'बुक करें', '预约'],
  closed: [
    'Пока нет доступных предложений',
    'No offers available yet',
    'अभी कोई ऑफ़र उपलब्ध नहीं है',
    '暂无可预约的课程'
  ],
  own: ['Вернуться в кабинет', 'Back to dashboard', 'डैशबोर्ड पर वापस जाएँ', '返回工作台'],
  materials: ['Материалы', 'Materials', 'सामग्री', '资料'],
  lessons: ['Мои занятия', 'My lessons', 'मेरी कक्षाएँ', '我的课程'],
  promo: [
    'Подарите ученикам скидку по промокоду.',
    'Give your students a discount with a promo code.',
    'अपने छात्रों को प्रोमो कोड से छूट दें।',
    '给学生提供优惠码折扣。'
  ],
  pending: ['Заявка отправлена', 'Request sent', 'अनुरोध भेजा गया', '已提交申请'],
  cover: ['Обложка', 'Cover', 'कवर', '封面'],
  gallery: [
    'Можно выбрать иллюстрацию или загрузить своё фото.',
    'Choose an illustration or upload your own photo.',
    'चित्र चुनें या अपना फ़ोटो अपलोड करें।',
    '选择插图或上传照片。'
  ],
  noSave: ['Не удалось загрузить предложения.', 'Could not load offers.', 'ऑफ़र लोड नहीं हो सके।', '无法加载课程。'],
  schedule: ['Время приёма', 'Teaching hours', 'कक्षा का समय', '授课时间'],
  invalidTime: [
    'Время окончания должно быть позже начала.',
    'The end time must be after the start time.',
    'समाप्ति का समय आरंभ के बाद होना चाहिए।',
    '结束时间须晚于开始时间。'
  ],
  private: ['Личное предложение', 'Private offer', 'निजी ऑफ़र', '专属课程'],
  beforeDelete: [
    'Вместе с предложением удалятся связанные записи на уроки. Удалить?',
    'Deleting the offer also deletes its bookings. Continue?',
    'ऑफ़र के साथ इसकी बुकिंग भी हट जाएँगी। हटाएँ?',
    '删除课程也会删除相关预约。确定删除吗？'
  ],
  previewMessage: [
    'В этом месте ученик может открыть чат с вами.',
    'Students can start a chat with you here.',
    'छात्र यहाँ आपसे चैट शुरू कर सकते हैं।',
    '学生可以在这里与您聊天。'
  ],
  previewOnly: [
    'Предпросмотр. Запись доступна ученикам.',
    'Preview. Only students can book.',
    'पूर्वावलोकन। केवल छात्र बुक कर सकते हैं।',
    '仅为预览。只有学生可以预约。'
  ],
  promoError: [
    'Укажите промокод и скидку от 1 до 100%.',
    'Enter a promo code and a discount from 1 to 100%.',
    'प्रोमो कोड और 1 से 100% तक की छूट दर्ज करें।',
    '请输入优惠码和 1 到 100% 的折扣比例。'
  ],
  promoExists: [
    'Такой промокод уже есть. Укажите другой код.',
    'That promo code already exists. Choose another code.',
    'यह प्रोमो कोड पहले से है। दूसरा कोड चुनें।',
    '该优惠码已存在，请更换。'
  ]
}
export const offerCopy = (locale: string) => {
  const index = ['ru', 'en', 'hi', 'zh'].indexOf(locale)
  return (key: keyof typeof text) => text[key][index < 0 ? 1 : index]
}

export const covers = ['literature', 'writing', 'globe', 'geometry', 'idea', 'art'].map(
  (name) => '/profile-b/' + name + '.webp'
)

// A previously saved offer without a photo keeps its illustration across visits.
export function placeholder(id: string) {
  let index = 0
  for (const char of id) index = (31 * index + char.charCodeAt(0)) % covers.length
  return covers[index]
}
