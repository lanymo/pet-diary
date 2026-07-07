// DB 테이블과 1:1 대응하는 타입 (supabase_schema_v1.sql 참고)

export interface Profile {
  id: string
  nickname: string
  friend_code: string
  created_at: string
}

export interface Pet {
  id: string
  owner_id: string
  name: string
  species: string
  birth_date: string | null
  profile_photo_url: string | null
  created_at: string
}

export interface Entry {
  id: string
  pet_id: string
  status: string
  content: string
  photo_url: string | null
  entry_date: string
  created_at: string
}

export interface Photocard {
  id: string
  entry_id: string
  pet_id: string
  caption: string | null
  frame: string
  position: number
  created_at: string
}
