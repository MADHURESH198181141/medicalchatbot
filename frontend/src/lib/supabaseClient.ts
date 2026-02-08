import { createClient } from '@supabase/supabase-js'

const supabaseUrl = "https://vmixowtdfckobdumzzio.supabase.co"
const supabaseAnonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZtaXhvd3RkZmNrb2JkdW16emlvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY0Mjg2NzQsImV4cCI6MjA4MjAwNDY3NH0.iLhKlbIRlI9-8k91qQWFadBidCEuBIeDAJ5A-55t9iQ"

export const supabase = createClient(supabaseUrl, supabaseAnonKey)