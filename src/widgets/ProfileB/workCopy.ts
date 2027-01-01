import {useLocale} from 'next-intl'

const labels = {
  files: ['Хранилище', 'Storage', 'फ़ाइलें', '文件库'],
  answers: ['Папка ответов', 'Answer folder', 'उत्तर फ़ोल्डर', '答案文件夹'],
  upload: ['Загрузить ответ', 'Upload answer', 'उत्तर अपलोड करें', '上传答案'],
  homework: ['Домашнее задание', 'Homework', 'गृहकार्य', '作业'],
  templates: ['Заготовки домашних заданий', 'Homework templates', 'गृहकार्य के टेम्पलेट', '作业模板'],
  newTemplate: ['Создать заготовку', 'Create template', 'टेम्पलेट बनाएँ', '创建模板'],
  saveTemplate: ['Сохранить как заготовку', 'Save as template', 'टेम्पलेट के रूप में सहेजें', '另存为模板'],
  saved: ['Заготовка сохранена', 'Template saved', 'टेम्पलेट सहेजा गया', '已保存模板'],
  reuse: ['Использовать', 'Use template', 'इस्तेमाल करें', '使用模板'],
  help: [
    'Сохраните задание без получателей или выберите одно из ранее выданных.',
    'Save homework without recipients or reuse a previous assignment.',
    'प्राप्तकर्ताओं के बिना सहेजें या कोई पुराना गृहकार्य चुनें।',
    '无需选择收件人即可保存作业，也可使用之前的作业。'
  ],
  assigned: ['Ранее выданные', 'Previously assigned', 'पहले दिए गए', '已布置'],
  assign: ['Задать ДЗ', 'Assign homework', 'गृहकार्य दें', '布置作业'],
  check: ['Проверить ДЗ', 'Review work', 'गृहकार्य जाँचें', '批改作业'],
  do: ['Сделать ДЗ', 'Do homework', 'गृहकार्य करें', '做作业'],
  pair: ['Работа в паре', 'Pair work', 'जोड़ी में काम', '双人作业'],
  group: ['Для нескольких учеников', 'Shared assignment', 'समूह का गृहकार्य', '多人作业'],
  submitted: ['На проверке', 'Awaiting review', 'जाँच के लिए', '待批改'],
  revision: ['На доработке', 'Needs revision', 'सुधार ज़रूरी', '需要修改'],
  error: ['Не удалось загрузить задания', 'Could not load homework', 'गृहकार्य लोड नहीं हुआ', '作业加载失败'],
  retry: ['Повторить', 'Retry', 'फिर प्रयास करें', '重试'],
  search: ['Поиск по имени', 'Search by name', 'नाम से खोजें', '按姓名搜索'],
  lesson: ['К какому уроку', 'Lesson', 'किस पाठ के लिए', '选择课程'],
  general: ['Без привязки к уроку', 'No specific lesson', 'किसी खास पाठ के बिना', '不关联课程'],
  auto: [
    'Для ответов в хранилище появится личная папка каждого ученика.',
    'Each student will get a private folder for uploads in Storage.',
    'फ़ाइलों में हर छात्र के लिए निजी उत्तर फ़ोल्डर बनेगा।',
    '文件库将为每位学生创建独立的答案文件夹。'
  ],
  pick: ['Выбрать заготовку', 'Choose template', 'टेम्पलेट चुनें', '选择模板'],
  confirm: [
    'Заменить текущий текст и блоки заготовкой?',
    'Replace your current title and blocks with the template?',
    'वर्तमान शीर्षक और ब्लॉक को टेम्पलेट से बदलें?',
    '用模板替换当前标题和内容？'
  ],
  noResults: ['Нет совпадений', 'No matches', 'कोई मिलान नहीं', '无匹配结果'],
  answerFile: ['Ответ в файлах', 'Uploaded answer', 'अपलोड किया गया उत्तर', '已上传的答案'],
  showMore: ['Показать ещё', 'Show more', 'अधिक दिखाएँ', '显示更多']
} as const

export function useWorkCopy() {
  const index = Math.max(0, ['ru', 'en', 'hi', 'zh'].indexOf(useLocale()))
  return (key: keyof typeof labels) => labels[key][index]
}
