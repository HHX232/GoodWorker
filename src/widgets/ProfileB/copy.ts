import {useLocale} from 'next-intl'

const labels = {
  lecture: ['Автоконспект', 'Auto notes', 'ऑटो नोट्स', '自动笔记'],
  personalOffers: ['Личные предложения', 'Personal offers', 'व्यक्तिगत ऑफ़र', '专属课程'],
  catalog: ['Каталог репетиторов', 'Tutor directory', 'शिक्षक सूची', '老师目录'],
  students: ['Ученики', 'Students', 'विद्यार्थी', '学生'],
  teachers: ['Мои репетиторы', 'My tutors', 'मेरे शिक्षक', '我的老师'],
  tutor: ['Репетитор', 'Tutor', 'शिक्षक', '老师'],
  reset: ['Сбросить', 'Reset', 'रीसेट करें', '重置'],
  home: ['Обзор', 'Overview', 'अवलोकन', '概览'],
  cabinet: ['Мой кабинет', 'My workspace', 'मेरा कार्यक्षेत्र', '我的工作台'],
  study: ['Мои занятия', 'My lessons', 'मेरी कक्षाएँ', '我的课程'],
  profile: ['Профиль', 'Profile', 'प्रोफ़ाइल', '个人资料'],
  resources: ['Материалы', 'Materials', 'सामग्री', '资料'],
  chat: ['Чаты', 'Chats', 'चैट', '聊天'],
  offers: ['Предложения', 'Offers', 'प्रस्ताव', '课程方案'],
  storage: ['Хранилище', 'Storage', 'फ़ाइलें', '文件库'],
  homework: ['Моё домашнее задание', 'My homework', 'मेरा होमवर्क', '我的作业'],
  photo: ['Изменить фото', 'Change photo', 'फ़ोटो बदलें', '更换照片'],
  crop: ['Редактировать изображение', 'Edit image', 'फ़ोटो संपादित करें', '编辑图片'],
  invalidPhoto: [
    'Выберите JPG, PNG или WebP до 5 МБ',
    'Choose JPG, PNG or WebP up to 5 MB',
    '5 MB तक JPG, PNG या WebP चुनें',
    '请选择不超过 5 MB 的 JPG、PNG 或 WebP'
  ],
  cancel: ['Отмена', 'Cancel', 'रद्द करें', '取消'],
  save: ['Сохранить', 'Save', 'सहेजें', '保存'],
  account: ['Аккаунт', 'Account', 'खाता', '账号'],
  teach: ['Преподавание', 'Teaching', 'शिक्षण', '教学信息'],
  preview: ['Профиль глазами ученика', 'Student view', 'छात्र की नज़र से', '学生视图'],
  notifications: ['Уведомления', 'Notifications', 'सूचनाएँ', '通知'],
  app: ['Скачать приложение', 'Download app', 'ऐप डाउनलोड करें', '下载应用'],
  menu: ['Меню', 'Menu', 'मेन्यू', '菜单'],
  schedule: ['План занятий', 'Lesson schedule', 'कक्षा योजना', '课程安排'],
  past: ['Прошедшие', 'Past', 'पिछली', '过去'],
  upcoming: ['Ближайшие', 'Upcoming', 'आगामी', '即将开始'],
  days: ['3 дня', '3 days', '3 दिन', '3 天'],
  empty: ['На этот период занятий нет', 'No lessons in this period', 'इस अवधि में कोई कक्षा नहीं', '该时段没有课程'],
  free: ['Нет предстоящих занятий', 'No upcoming lessons', 'कोई आगामी कक्षा नहीं', '暂无待上课程'],
  start: ['Начать урок', 'Start lesson', 'कक्षा शुरू करें', '开始上课'],
  join: ['Войти на урок', 'Join lesson', 'कक्षा में जाएँ', '进入课堂'],
  joinName: ['Войти по названию', 'Join by name', 'नाम से जुड़ें', '输入名称加入'],
  video: ['Видеозвонки', 'Video calls', 'वीडियो कॉल', '视频通话'],
  call: ['Создать видеозвонок', 'Create video call', 'वीडियो कॉल बनाएँ', '创建视频通话'],
  code: [
    'Введите название комнаты из приглашения',
    'Enter the room name from your invitation',
    'आमंत्रण से रूम का नाम दर्ज करें',
    '输入邀请中的房间名称'
  ],
  joinHint: ['Вход по названию комнаты', 'Join with a room name', 'रूम के नाम से जुड़ें', '输入房间名称加入'],
  inviteHint: [
    'Пригласите ученика по ссылке',
    'Invite a student by link',
    'लिंक से छात्र को बुलाएँ',
    '通过链接邀请学生'
  ],
  history: ['История', 'History', 'इतिहास', '历史'],
  createCall: ['Создать звонок', 'Create call', 'कॉल बनाएँ', '创建通话'],
  createShort: ['Создать', 'Create', 'बनाएँ', '创建'],
  mediaTest: [
    'Проверить микрофон и камеру',
    'Check microphone and camera',
    'माइक और कैमरा जाँचें',
    '检查麦克风和摄像头'
  ],
  manage: ['Мои звонки', 'My calls', 'मेरी कॉल', '我的通话'],
  desc: [
    'Создайте комнату и отправьте ссылку ученику.',
    'Create a room and share the link with your student.',
    'रूम बनाएँ और छात्र को लिंक भेजें।',
    '创建房间并把链接发给学生。'
  ],
  read: ['Чтение', 'Reading', 'पढ़ना', '阅读'],
  lessons: ['Занятия', 'Lessons', 'कक्षाएँ', '上课'],
  books: ['Мои книги', 'My books', 'मेरी किताबें', '我的书'],
  readHint: [
    'Серия учитывает чтение в хранилище. Можно пропустить до двух дней.',
    'Reading in storage counts. You can skip up to two days.',
    'फ़ाइलों में पढ़ना गिना जाता है। दो दिन छोड़ सकते हैं।',
    '在文件库中阅读即可计入，最多可中断两天。'
  ],
  classHint: [
    'Засчитываются дни с проведённым уроком или подтверждённым участием в видеозвонке.',
    'Completed lessons and verified video attendance count once per day.',
    'पूरी कक्षा या सत्यापित वीडियो उपस्थिति का दिन गिना जाता है।',
    '已完成的课程或已确认的视频出席每天计一次。'
  ],
  retry: ['Попробовать снова', 'Try again', 'दोबारा कोशिश करें', '重试'],
  unavailable: ['Не удалось загрузить расписание', 'Schedule unavailable', 'समय सारणी लोड नहीं हुई', '无法加载课表'],
  noAccess: [
    'Обратитесь к репетитору за ссылкой на урок',
    'Ask your tutor for a lesson link',
    'शिक्षक से कक्षा का लिंक माँगें',
    '请向老师索取课程链接'
  ],
  find: ['Найти репетитора', 'Find a tutor', 'शिक्षक खोजें', '寻找老师'],
  close: ['Закрыть', 'Close', 'बंद करें', '关闭'],
  private: [
    'Ученики видят ваше имя и фото. Телефон и почта скрыты.',
    'Students see your name and photo. Phone and email stay private.',
    'छात्र आपका नाम और फ़ोटो देखेंगे। फ़ोन और ईमेल निजी हैं।',
    '学生可见姓名和照片，电话和邮箱不公开。'
  ],
  teacherPage: ['Профиль и предложения', 'Profile and offers', 'प्रोफ़ाइल और प्रस्ताव', '资料及课程'],
  next: ['Ближайший урок', 'Next lesson', 'अगली कक्षा', '下一节课'],
  more: ['Показать ещё', 'Show more', 'और दिखाएँ', '显示更多']
} as const
export function useCopy() {
  const locale = useLocale()
  const index = ({ru: 0, en: 1, hi: 2, zh: 3} as Record<string, number>)[locale] ?? 1
  return (key: keyof typeof labels) => labels[key][index]
}
