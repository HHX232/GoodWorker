const text = {
  reports: ['Отчёты учеников', 'Student reports', 'विद्यार्थियों की रिपोर्ट', '学生报告'],
  receipts: ['Чеки', 'Receipts', 'रसीदें', '收据'],
  downloadSummary: ['Скачать сводку', 'Download summary', 'सारांश डाउनलोड करें', '下载摘要'],
  all: ['Все ученики', 'All students', 'सभी विद्यार्थी', '所有学生'],
  review: ['На проверке', 'To review', 'जाँच के लिए', '待批改'],
  search: ['Поиск по имени', 'Search by name', 'नाम से खोजें', '按姓名搜索'],
  student: ['Ученик', 'Student', 'विद्यार्थी', '学生'],
  next: ['Ближайший урок', 'Next lesson', 'अगली कक्षा', '下一节课'],
  work: ['Домашнее задание', 'Homework', 'गृहकार्य', '作业'],
  tests: ['Контрольные', 'Tests', 'परीक्षाएँ', '测验'],
  none: ['Нет записи', 'No booking', 'कोई बुकिंग नहीं', '暂无预约'],
  noScores: ['Нет оценок', 'No scores', 'अंक उपलब्ध नहीं', '暂无成绩'],
  empty: [
    'Здесь появятся ваши ученики.',
    'Your students will appear here.',
    'आपके विद्यार्थी यहाँ दिखाई देंगे।',
    '你的学生将在此显示。'
  ],
  notFound: [
    'Никого не нашли. Проверьте имя.',
    'No matches. Check the name.',
    'कोई परिणाम नहीं मिला। नाम जाँचें।',
    '未找到学生，请检查姓名。'
  ],
  reviewed: ['Все работы проверены.', 'All work reviewed.', 'सभी काम जाँच लिए गए हैं।', '所有作业均已批改。'],
  loading: ['Загрузка…', 'Loading…', 'लोड हो रहा है…', '加载中…'],
  error: ['Не удалось загрузить данные.', 'Could not load data.', 'डेटा लोड नहीं हो सका।', '无法加载数据。'],
  retry: ['Повторить', 'Try again', 'फिर कोशिश करें', '重试'],
  more: ['Показать ещё', 'Show more', 'और दिखाएँ', '查看更多'],
  write: ['Написать', 'Message', 'संदेश भेजें', '发消息'],
  stats: ['Статистика', 'Statistics', 'आँकड़े', '统计'],
  save: ['Скачать отчёт', 'Download report', 'रिपोर्ट डाउनलोड करें', '下载报告'],
  card: ['Карточка ученика', 'Student details', 'विद्यार्थी का विवरण', '学生信息'],
  call: ['Видеозвонок', 'Video call', 'वीडियो कॉल', '视频通话'],
  start: ['Начать урок', 'Start lesson', 'कक्षा शुरू करें', '开始上课'],
  lessons: ['Видеоуроки', 'Video lessons', 'वीडियो कक्षाएँ', '视频课'],
  min: ['мин', 'min', 'मिनट', '分钟'],
  submitted: ['Сдано ДЗ', 'Homework submitted', 'जमा किया गया गृहकार्य', '已交作业'],
  manage: [
    'Встречи, ошибки и предложения',
    'Meetings, errors and offers',
    'बैठकें, गलतियाँ और ऑफ़र',
    '会议、错题和课程'
  ],
  close: ['Закрыть', 'Close', 'बंद करें', '关闭'],
  grade: ['{n} класс', 'Grade {n}', 'कक्षा {n}', '{n} 年级'],
  year: ['{n} курс', 'Year {n}', 'वर्ष {n}', '大学 {n} 年级'],
  results: ['Результаты контрольных', 'Test results', 'परीक्षा परिणाम', '测验成绩'],
  recent: [
    'До 12 последних попыток по тестам преподавателя',
    'Up to 12 latest attempts on this teacher’s tests',
    'इस शिक्षक की परीक्षाओं के पिछले 12 प्रयास तक',
    '该教师测验的最近 12 次作答'
  ],
  first: [
    'После следующей контрольной можно будет сравнить результаты.',
    'Compare scores after the next test.',
    'अगली परीक्षा के बाद परिणामों की तुलना करें।',
    '下次测验后即可比较成绩。'
  ],
  emptyResults: [
    'Здесь появятся результаты после первого теста.',
    'Results will appear after the first test.',
    'पहली परीक्षा के बाद परिणाम यहाँ दिखाई देंगे।',
    '第一次测验后，成绩将显示在这里。'
  ],
  average: ['Средний результат', 'Average score', 'औसत अंक', '平均成绩'],
  date: ['Дата', 'Date', 'तारीख', '日期'],
  title: ['Тест', 'Test', 'परीक्षा', '测验'],
  score: ['Результат', 'Score', 'अंक', '成绩'],
  calendar: ['Календарь', 'Calendar', 'कैलेंडर', '日历'],
  report: ['Отчёт ученика', 'Student report', 'विद्यार्थी रिपोर्ट', '学生报告'],
  today: ['Сегодня', 'Today', 'आज', '今天'],
  tomorrow: ['Завтра', 'Tomorrow', 'कल', '明天'],
  last: ['Последний результат', 'Latest result', 'नवीनतम परिणाम', '最近成绩']
}

export function rosterText(locale: string) {
  const index = ['ru', 'en', 'hi', 'zh'].indexOf(locale)
  return (key: keyof typeof text) => text[key][index] ?? text[key][0]
}
