import { createClient } from '@supabase/supabase-js'

export type Product = {
  id: string
  name: string
  category: string
  price: number
  description: string
  image: string
  available: boolean
  stock: number
  isSample: boolean
}

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = url && anonKey ? createClient(url, anonKey) : null
