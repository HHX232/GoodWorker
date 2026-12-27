import type {CatalogPrice} from '@/shared/lib/catalogPrices'
import instance from '@/shared/api'

export interface ITeacherCategory {
  category: {
    id: string
    slug: string
    translations: {langCode: string; name: string}[]
  }
}

export interface ITeacherListItem {
  id: string
  name: string
  nameTransliterated: string | null
  avatarUrl: string | null
  isVip: boolean
  lastSeenAt: string | null
  bio: string | null
  languages: string[]
  categories: ITeacherCategory[]
  _count: {posts: number; students: number}
  avgRating: number | null
  reviewsCount: number
  prices?: CatalogPrice[]
  minPrice: number | null
  minPriceCurrency: string | null
}

export interface ITeachersQuery {
  page?: number
  limit?: number
  search?: string
  categoryId?: string
  categoryIds?: string[]
  subject?: string
  languages?: string[]
  maxPrice?: number
}

export interface ITeachersResponse {
  teachers: ITeacherListItem[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

const TeacherService = {
  async getList(query: ITeachersQuery = {}): Promise<ITeachersResponse> {
    const params = new URLSearchParams()
    if (query.page) params.set('page', String(query.page))
    if (query.limit) params.set('limit', String(query.limit))
    if (query.search) params.set('search', query.search)
    if (query.subject) params.set('subject', query.subject)
    if (query.categoryId) params.set('categoryId', query.categoryId)
    for (const id of query.categoryIds ?? []) params.append('categoryId', id)
    if (query.languages) {
      for (const lang of query.languages) params.append('languages', lang)
    }
    if (query.maxPrice) params.set('maxPrice', String(query.maxPrice))
    const response = await instance.get<ITeachersResponse>(`/teachers?${params.toString()}`)
    return response.data
  }
}

export default TeacherService
