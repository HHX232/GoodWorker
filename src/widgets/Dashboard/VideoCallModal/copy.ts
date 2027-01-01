import {useLocale} from 'next-intl'

const text = {
  close: ['Закрыть', 'Close', 'बंद करें', '关闭'],
  title: ['Видеозвонок', 'Video call', 'वीडियो कॉल', '视频通话'],
  hint: [
    'Введите название комнаты, чтобы войти или создать её.',
    'Enter a room name to join or create a room.',
    'शामिल होने या नया रूम बनाने के लिए नाम दर्ज करें।',
    '输入房间名称以加入或创建房间。'
  ],
  name: ['Название комнаты', 'Room name', 'रूम का नाम', '房间名称'],
  checking: ['Проверка…', 'Checking…', 'जाँच जारी है…', '检查中…'],
  continue: ['Продолжить', 'Continue', 'आगे बढ़ें', '继续'],
  new: ['Создать новую комнату', 'Create another room', 'नया रूम बनाएँ', '新建房间'],
  settings: ['Настройки комнаты', 'Room settings', 'रूम की सेटिंग', '房间设置'],
  ended: ['Завершённая комната', 'Previous room', 'पिछला रूम', '已结束的房间'],
  room: ['Новая комната', 'New room', 'नया रूम', '新房间'],
  back: ['Назад', 'Back', 'वापस', '返回'],
  topic: ['Тема встречи', 'Meeting topic', 'बैठक का विषय', '会议主题'],
  placeholder: ['О чём встреча?', 'What is the meeting about?', 'बैठक किस बारे में है?', '会议主题是什么？'],
  subject: ['Предмет', 'Subject', 'विषय', '科目'],
  access: ['Доступ', 'Access', 'पहुँच', '权限'],
  students: ['Мои ученики', 'My students', 'मेरे विद्यार्थी', '我的学生'],
  extra: [
    'Другие участники (почта через запятую)',
    'Other participants (emails separated by commas)',
    'अन्य प्रतिभागी (ईमेल कॉमा से अलग करें)',
    '其他参与者（用逗号分隔电子邮件地址）'
  ],
  count: ['Выбрано учеников', 'Students selected', 'चुने गए विद्यार्थी', '已选学生'],
  create: ['Создать и войти', 'Create and join', 'बनाएँ और शामिल हों', '创建并加入'],
  required: [
    'Выберите ученика или укажите почту.',
    'Choose a student or add an email.',
    'विद्यार्थी चुनें या ईमेल जोड़ें।',
    '选择学生或填写邮箱。'
  ],
  missing: [
    'Не все участники есть в списке. Проверьте доступ.',
    'Some participants are missing. Check access.',
    'कुछ प्रतिभागी सूची में नहीं हैं। पहुँच जाँचें।',
    '部分参与者不在列表中，请检查权限。'
  ]
}
export function useCallLabels() {
  const index = ['ru', 'en', 'hi', 'zh'].indexOf(useLocale())
  return (key: keyof typeof text) => text[key][index] ?? text[key][0]
}
