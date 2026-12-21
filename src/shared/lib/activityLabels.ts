export const activityLabels: Record<string, string> = {
  tutor_view: 'Открытие анкеты репетитора',
  notes_view: 'Конспект · открыли страницу',
  notes_demo: 'Конспект · пауза или запуск демо',
  notes_picker: 'Конспект · открыли выбор файлов',
  notes_selected: 'Конспект · выбрали файлы',
  notes_upload: 'Конспект · отправили документы',
  notes_audio: 'Конспект · отправили аудиофайл',
  notes_created: 'Конспект · готов черновик из файла',
  notes_error: 'Конспект · ошибка файла или обработки',
  notes_limit: 'Конспект · достигнут гостевой лимит',
  notes_start: 'Конспект · нажали «Начать запись»',
  notes_login: 'Конспект · для записи нужен вход',
  notes_recording: 'Конспект · микрофон запущен',
  notes_record_error: 'Конспект · не удалось начать запись',
  notes_live_ready: 'Конспект · готов конспект живой лекции',
  signup_view: 'Регистрация · открыли форму',
  signup_submit: 'Регистрация · запросили код',
  signup_sent: 'Регистрация · код отправлен',
  signup_error: 'Регистрация · ошибка отправки или проверки',
  signup_student: 'Регистрация · создан аккаунт ученика',
  signup_teacher: 'Регистрация · создан аккаунт репетитора',
  visit: 'Заход на сайт',
  landing: 'Открытие главной',
  catalog: 'Открытие каталога',
  booking: 'Запись на занятие',
}

const interactions = {
  scroll25: 'Прокрутка до 25%',
  scroll50: 'Прокрутка до 50%',
  scroll75: 'Прокрутка до 75%',
  scroll100: 'Прокрутка до конца',
  tutors: 'Переход в каталог',
  lecture: 'Переход к автоконспекту',
  files: 'Переход на облачный диск',
  pdf_test: 'Переход к созданию теста',
  profile: 'Открытие профиля',
  register: 'Переход к регистрации',
  login: 'Переход ко входу',
  link: 'Нажатие на ссылку',
  button: 'Нажатие на кнопку',
  filter: 'Изменение выбора',
  video: 'Запуск видео',
}

for (const [page, title] of [['landing', 'Главная'], ['catalog', 'Каталог']]) {
  for (const [key, label] of Object.entries(interactions)) {
    activityLabels[page + '_' + key] = title + ' · ' + label
  }
}
