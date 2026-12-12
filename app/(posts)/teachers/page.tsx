import Catalog from './Catalog'

export const metadata = {
  title: 'Найти репетитора онлайн — каталог преподавателей',
  description: 'Подберите репетитора по предмету и стоимости занятия. Изучите анкеты преподавателей и занимайтесь онлайн на GoodWorker.',
  alternates: {canonical: '/teachers'},
}

export default function TeachersServerPage() {
  return <Catalog />
}
