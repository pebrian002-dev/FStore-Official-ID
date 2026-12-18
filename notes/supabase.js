import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

// Project Supabase fstore-notes (region Singapore)
const supabaseUrl = 'https://lhzcwjrofiptipnanpji.supabase.co';
const supabaseKey = 'sb_publishable_FAo-tLPsSr-m90j9cSSMcQ_iKId_J4Q';

export const supabase = createClient(supabaseUrl, supabaseKey);
