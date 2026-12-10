export const activityLabels: Record<string, string> = {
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
