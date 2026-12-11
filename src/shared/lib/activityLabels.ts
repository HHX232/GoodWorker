export const activityLabels: Record<string, string> = {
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
